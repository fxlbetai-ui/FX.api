'use strict';

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const admin = require('firebase-admin');
const crypto = require('crypto');

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '32kb' }));

// Serve payment pages, admin panel, and browser scripts from /public.
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir, { index: false }));

const serviceJson = process.env.FIREBASE_SERVICE_ACCOUNT;
const databaseURL = process.env.FIREBASE_DATABASE_URL;

if (!serviceJson || !databaseURL) {
  console.error('Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(serviceJson);
} catch (_) {
  console.error('FIREBASE_SERVICE_ACCOUNT must be valid JSON');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL
});

const db = admin.database();
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const RX_API_KEY = process.env.RX_API_KEY || '';

if (ADMIN_TOKEN.length < 24 || RX_API_KEY.length < 24) {
  console.error('Set ADMIN_TOKEN and RX_API_KEY to random values of at least 24 characters.');
  process.exit(1);
}

const now = () => Date.now();
const validUid = value => /^\d{8}$/.test(String(value || ''));
const money = value =>
  Number.isFinite(Number(value)) &&
  Number(value) > 0 &&
  Number(value) <= 10000000;

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const fail = (res, status, message) =>
  res.status(status).json({ ok: false, message });

function requireAdmin(req, res, next) {
  const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(token, ADMIN_TOKEN)) {
    return fail(res, 401, 'Invalid admin token');
  }
  next();
}

function requireClient(req, res, next) {
  if (!safeEqual(req.get('x-api-key'), RX_API_KEY)) {
    return fail(res, 401, 'Invalid API key');
  }
  next();
}

async function ensureUser(uid) {
  const ref = db.ref(`users/${uid}`);
  await ref.transaction(user =>
    user || {
      balance: 0,
      total_deposit: 0,
      totalBet: 0,
      totalWin: 0,
      createdAt: now(),
      lastSeen: now(),
      lastAdjusted: now(),
      status: 'active',
      blockedReason: ''
    }
  );
  return (await ref.once('value')).val() || {};
}

const normalizeDeposit = (id, value) => ({ id, ...value });

// Root URL and short gateway aliases.
// /?m=bk or /?method=bkash -> /bkash.html
// /?m=ng or /?method=nagad -> /nagad.html
// A plain / opens bKash by default.
function paymentRedirect(req, res, forcedMethod) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(req.query || {})) {
    if (typeof value === 'string') query.set(key, value);
  }

  const rawMethod = String(
    forcedMethod ||
    req.query.method ||
    req.query.gateway ||
    req.query.m ||
    (Object.prototype.hasOwnProperty.call(req.query, 'ng') ? 'ng' : '') ||
    (Object.prototype.hasOwnProperty.call(req.query, 'bk') ? 'bk' : '') ||
    'bk'
  ).toLowerCase();

  const isNagad = ['ng', 'nagad'].includes(rawMethod);
  const method = isNagad ? 'nagad' : 'bkash';
  const page = isNagad ? '/nagad.html' : '/bkash.html';

  query.set('method', method);
  query.set('m', isNagad ? 'ng' : 'bk');

  return res.redirect(302, `${page}?${query.toString()}`);
}

app.get('/', (req, res) => paymentRedirect(req, res));
app.get('/bk', (req, res) => paymentRedirect(req, res, 'bk'));
app.get('/ng', (req, res) => paymentRedirect(req, res, 'ng'));
app.get('/bkash', (req, res) => paymentRedirect(req, res, 'bk'));
app.get('/nagad', (req, res) => paymentRedirect(req, res, 'ng'));

app.get('/health', (req, res) =>
  res.json({ ok: true, service: 'rx-unified', time: now() })
);

app.get('/api/admin/wallets', async (req, res) => {
  try {
    const settings = (await db.ref('settings/payment').once('value')).val() || {};
    res.json({
      ok: true,
      wallets: {
        bkash: settings.bkash || '',
        nagad: settings.nagad || ''
      }
    });
  } catch (_) {
    fail(res, 500, 'Wallet settings unavailable');
  }
});

app.post('/api/deposit/submit', async (req, res) => {
  try {
    const { uid, amount, method, gateway, trxId, wallet } = req.body || {};
    const amt = Number(amount);
    const paymentMethod = String(method || '').toLowerCase();
    const tx = String(trxId || '').trim();

    if (!validUid(uid)) return fail(res, 400, 'Invalid 8-digit UID');
    if (!money(amt)) return fail(res, 400, 'Invalid deposit amount');
    if (!['bkash', 'nagad'].includes(paymentMethod)) {
      return fail(res, 400, 'Invalid payment method');
    }
    if (tx.length < 5 || tx.length > 80) {
      return fail(res, 400, 'Invalid transaction ID');
    }

    const wallets = (await db.ref('settings/payment').once('value')).val() || {};
    if (!wallets[paymentMethod]) {
      return fail(res, 400, 'This payment method is not configured');
    }

    const expected = String(wallets[paymentMethod]).replace(/\s/g, '');
    if (String(wallet || '').replace(/\s/g, '') !== expected) {
      return fail(res, 400, 'Payment wallet changed. Reload the payment page.');
    }

    const all = (await db.ref('depositRequests').once('value')).val() || {};
    const duplicate = Object.values(all).some(item =>
      item &&
      String(item.trxId || '').toLowerCase() === tx.toLowerCase() &&
      ['pending', 'approved'].includes(String(item.status || '').toLowerCase())
    );

    if (duplicate) {
      return fail(res, 409, 'This transaction ID has already been submitted');
    }

    const id = db.ref('depositRequests').push().key;
    const record = {
      uid: String(uid),
      pid: String(uid),
      amount: amt,
      method: paymentMethod,
      gateway: gateway || (paymentMethod === 'nagad' ? 'ng' : 'bk'),
      trxId: tx,
      wallet: expected,
      status: 'pending',
      createdAt: now(),
      source: 'payment-page'
    };

    await ensureUser(String(uid));
    await db.ref(`depositRequests/${id}`).set(record);

    res.json({ ok: true, id, message: 'Deposit request submitted' });
  } catch (error) {
    console.error('deposit submit', error);
    fail(res, 500, 'Could not submit deposit request');
  }
});

app.get('/api/admin/deposits', requireAdmin, async (req, res) => {
  try {
    const all = (await db.ref('depositRequests').once('value')).val() || {};
    const requests = Object.entries(all)
      .map(([id, value]) => normalizeDeposit(id, value))
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    res.json({ ok: true, requests });
  } catch (_) {
    fail(res, 500, 'Could not load deposits');
  }
});

app.post('/api/admin/deposits/:id/:action', requireAdmin, async (req, res) => {
  const { id, action } = req.params;
  if (!/^[A-Za-z0-9_-]{5,100}$/.test(id) || !['approve', 'reject'].includes(action)) {
    return fail(res, 400, 'Invalid request');
  }

  try {
    let outcome = '';
    const result = await db.ref('/').transaction(root => {
      if (!root) return root;

      const deposit = root.depositRequests && root.depositRequests[id];
      if (!deposit) {
        outcome = 'missing';
        return;
      }
      if (String(deposit.status).toLowerCase() !== 'pending') {
        outcome = 'processed';
        return;
      }

      if (action === 'reject') {
        deposit.status = 'rejected';
        deposit.reviewedAt = now();
        root.depositRequests[id] = deposit;
        outcome = 'rejected';
        return root;
      }

      const uid = String(deposit.uid || deposit.pid || '');
      const amount = Number(deposit.amount);
      if (!validUid(uid) || !money(amount)) {
        outcome = 'invalid';
        return;
      }

      root.users = root.users || {};
      const user = root.users[uid] || {
        balance: 0,
        total_deposit: 0,
        totalBet: 0,
        totalWin: 0,
        createdAt: now(),
        status: 'active'
      };

      user.balance = (Number(user.balance) || 0) + amount;
      user.total_deposit = (Number(user.total_deposit) || 0) + amount;
      user.lastDepositAt = now();
      user.lastAdjusted = now();
      root.users[uid] = user;

      root.transactions = root.transactions || {};
      root.transactions[uid] = root.transactions[uid] || {};
      root.transactions[uid][`deposit_${id}`] = {
        type: 'deposit',
        amount,
        balance: user.balance,
        method: deposit.method || deposit.gateway || null,
        ts: now(),
        source: 'admin-approved',
        depositId: id
      };

      deposit.status = 'approved';
      deposit.reviewedAt = now();
      deposit.approvedBy = 'admin';
      deposit.balanceAfter = user.balance;
      root.depositRequests[id] = deposit;
      outcome = 'approved';
      return root;
    }, undefined, false);

    if (!result.committed && outcome === '') {
      return fail(res, 409, 'Could not update request');
    }
    if (outcome === 'missing') return fail(res, 404, 'Deposit request not found');
    if (outcome === 'processed') return fail(res, 409, 'Deposit request already processed');
    if (outcome === 'invalid') return fail(res, 400, 'Invalid deposit record');

    res.json({
      ok: true,
      message: outcome === 'approved'
        ? 'Deposit approved and balance credited'
        : 'Deposit rejected'
    });
  } catch (error) {
    console.error('deposit review', error);
    fail(res, 500, 'Could not review deposit');
  }
});

app.get('/api/user/ensure', async (req, res) => {
  const uid = String(req.query.uid || '');
  if (!validUid(uid)) return fail(res, 400, 'Invalid UID');

  try {
    const user = await ensureUser(uid);
    res.json({ ok: true, uid, balance: Number(user.balance) || 0 });
  } catch (_) {
    fail(res, 500, 'Could not create user');
  }
});

app.get('/api/user/balance', requireClient, async (req, res) => {
  const uid = String(req.query.uid || '');
  if (!validUid(uid)) return fail(res, 400, 'Invalid UID');

  try {
    const user = await ensureUser(uid);
    res.json({ ok: true, uid, balance: Number(user.balance) || 0 });
  } catch (_) {
    fail(res, 500, 'Balance unavailable');
  }
});

// Browser-visible API keys are not strong player authentication or anti-cheat.
app.post('/api/game/balance', requireClient, async (req, res) => {
  const uid = String(req.body?.uid || '');
  const delta = Number(req.body?.delta);

  if (!validUid(uid) || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000000) {
    return fail(res, 400, 'Invalid balance change');
  }

  try {
    let balance = 0;
    let reason = '';

    const result = await db.ref(`users/${uid}`).transaction(user => {
      if (!user) {
        reason = 'User not found';
        return;
      }

      const next = (Number(user.balance) || 0) + delta;
      if (next < 0) {
        reason = 'Insufficient balance';
        return;
      }

      user.balance = next;
      user.lastSeen = now();
      if (delta < 0) {
        user.totalBet = (Number(user.totalBet) || 0) + Math.abs(delta);
      } else {
        user.totalWin = (Number(user.totalWin) || 0) + delta;
      }
      balance = next;
      return user;
    }, undefined, false);

    if (!result.committed) {
      return fail(res, 409, reason || 'Balance update conflict');
    }

    await db.ref(`transactions/${uid}`).push({
      type: delta < 0 ? 'bet' : 'game-credit',
      amount: Math.abs(delta),
      balance,
      ts: now(),
      source: 'game-api'
    });

    res.json({ ok: true, balance });
  } catch (error) {
    console.error('game balance', error);
    fail(res, 500, 'Balance update failed');
  }
});

app.get('/api/admin/user/:uid', requireAdmin, async (req, res) => {
  const uid = String(req.params.uid);
  if (!validUid(uid)) return fail(res, 400, 'Invalid UID');

  try {
    const user = await ensureUser(uid);
    res.json({
      ok: true,
      uid,
      balance: Number(user.balance) || 0,
      status: user.status || 'active',
      user
    });
  } catch (_) {
    fail(res, 500, 'User unavailable');
  }
});

async function adminAdjust(uid, fn) {
  let balance = 0;
  const result = await db.ref(`users/${uid}`).transaction(user => {
    if (!user) return;
    const next = fn(Number(user.balance) || 0, user);
    if (!Number.isFinite(next) || next < 0) return;
    user.balance = next;
    user.lastAdjusted = now();
    balance = next;
    return user;
  }, undefined, false);

  return result.committed ? balance : null;
}

app.post('/api/admin/balance/:op', requireAdmin, async (req, res) => {
  const uid = String(req.body?.uid || '');
  const amount = Number(req.body?.amount);
  const op = req.params.op;

  if (
    !validUid(uid) ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 100000000 ||
    !['set', 'add', 'sub'].includes(op) ||
    (op !== 'set' && amount === 0)
  ) {
    return fail(res, 400, 'Invalid UID or amount');
  }

  try {
    await ensureUser(uid);
    const balance = await adminAdjust(
      uid,
      current => op === 'set'
        ? amount
        : op === 'add'
          ? current + amount
          : current - amount
    );

    if (balance === null) {
      return fail(res, 409, 'Balance update rejected (insufficient balance or conflict)');
    }

    await db.ref(`transactions/${uid}`).push({
      type: `admin-${op}`,
      amount,
      balance,
      ts: now(),
      source: 'admin'
    });

    res.json({ ok: true, uid, balance });
  } catch (_) {
    fail(res, 500, 'Balance update failed');
  }
});

app.post('/api/admin/settings/payment', requireAdmin, async (req, res) => {
  const bkash = String(req.body?.bkash || '').trim();
  const nagad = String(req.body?.nagad || '').trim();

  if (bkash.length > 40 || nagad.length > 40) {
    return fail(res, 400, 'Payment number is too long');
  }

  try {
    await db.ref('settings/payment').set({
      bkash,
      nagad,
      updatedAt: now()
    });
    res.json({ ok: true });
  } catch (_) {
    fail(res, 500, 'Could not save payment settings');
  }
});

app.post('/api/admin/messages/send', requireAdmin, async (req, res) => {
  const uid = String(req.body?.uid || '');
  const message = String(req.body?.message || '').trim();

  if (!validUid(uid) || !message || message.length > 1500) {
    return fail(res, 400, 'Invalid UID or message');
  }

  try {
    const ref = db.ref('messages').push();
    await ref.set({
      targets: [uid],
      text: message,
      style: 'info',
      type: 'message',
      duration: 8000,
      active: true,
      createdAt: now(),
      updatedAt: now()
    });
    res.json({ ok: true, id: ref.key });
  } catch (_) {
    fail(res, 500, 'Could not send message');
  }
});

app.get('/api/user/messages', requireClient, async (req, res) => {
  const uid = String(req.query.uid || '');
  if (!validUid(uid)) return fail(res, 400, 'Invalid UID');
  try {
    const all = (await db.ref('messages').once('value')).val() || {};
    const data = Object.values(all)
      .filter(item => item && item.active !== false && Array.isArray(item.targets) && item.targets.map(String).includes(uid))
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
      .map(item => ({ subject: item.subject || item.type || 'Message', message: item.text || item.message || '', time: item.createdAt ? new Date(Number(item.createdAt)).toISOString() : '' }))
      .filter(item => item.message || item.subject);
    res.json({ ok: true, data });
  } catch (_) {
    fail(res, 500, 'Messages unavailable');
  }
});

// Unknown API paths return JSON; unknown page paths return a simple 404.
app.use('/api', (req, res) => fail(res, 404, 'API endpoint not found'));
app.use((req, res) => res.status(404).send('Page not found'));

app.use((error, req, res, next) => {
  console.error('Unhandled request error:', error);
  fail(res, 400, 'Invalid request body');
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`RX unified backend listening on ${port}`);
});
