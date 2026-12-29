'use strict';

// Render injects environment variables directly; dotenv is optional for local development.
try { require('dotenv').config(); } catch (_) {}

const express = require('express');
const admin = require('firebase-admin');
const path = require('path');
const crypto = require('crypto');

const app = express();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-API-Key');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.static(__dirname, { extensions: ['html'] }));

const PORT = process.env.PORT || 3000;
const DB_URL = process.env.FIREBASE_DATABASE_URL;

const USERS_PATH = (process.env.USERS_PATH || 'users').replace(/^\/+|\/+$/g, '');
const BALANCE_FIELD = process.env.BALANCE_FIELD || 'balance';
const DEPOSITS_PATH = (process.env.DEPOSIT_REQUESTS_PATH || 'depositRequests').replace(/^\/+|\/+$/g, '');
const MESSAGES_PATH = (process.env.MESSAGES_PATH || 'messages').replace(/^\/+|\/+$/g, '');
const SETTINGS_PATH = (process.env.SETTINGS_PATH || 'settings/global').replace(/^\/+|\/+$/g, '');

const RX_API_KEY = process.env.RX_API_KEY || '';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || process.env.ADMIN_PASSWORD || '';

if (!DB_URL) throw new Error('FIREBASE_DATABASE_URL is required');

let serviceAccount;

const serviceAccountBase64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

if (serviceAccountBase64 || serviceAccountJson) {
  const rawServiceAccount = serviceAccountBase64
    ? Buffer.from(serviceAccountBase64.trim(), 'base64').toString('utf8')
    : serviceAccountJson.trim();

  try {
    serviceAccount = JSON.parse(rawServiceAccount);
  } catch (err) {
    throw new Error('Invalid Firebase service-account JSON. Original error: ' + err.message);
  }

  if (typeof serviceAccount.private_key === 'string') {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: DB_URL
  });
} else {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: DB_URL
  });
}

const db = admin.database();

const cleanUid = v =>
  String(v || '').trim().replace(/[.#$\[\]\/]/g, '').slice(0, 160);

const num = v => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 10000000 ? n : 0;
};

const apiAuth = (req, res, next) => {
  const key = req.query.api_key || req.body.api_key || req.get('x-api-key');

  if (!key || key !== RX_API_KEY) {
    return res.status(403).json({
      status: 'error',
      error: true,
      message: 'Unauthorized'
    });
  }

  next();
};

const adminAuth = (req, res, next) => {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');

  if (
    !ADMIN_TOKEN ||
    !token ||
    Buffer.byteLength(token) !== Buffer.byteLength(ADMIN_TOKEN) ||
    !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(ADMIN_TOKEN))
  ) {
    return res.status(401).json({
      ok: false,
      message: 'Admin authentication required'
    });
  }

  next();
};

async function readBalance(uid) {
  const snap = await db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`).get();
  return Number(snap.val() || 0);
}

async function changeBalance(uid, amount, direction) {
  const ref = db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`);

  const result = await ref.transaction(current => {
    const old = Number(current || 0);

    if (!Number.isFinite(old)) return;
    if (direction === 'sub' && old < amount) return;

    return direction === 'add' ? old + amount : old - amount;
  });

  if (!result.committed) {
    throw new Error('Insufficient balance or balance update failed');
  }

  return Number(result.snapshot.val() || 0);
}

// Legacy-compatible balance API
app.all('/axpi.php', apiAuth, async (req, res) => {
  try {
    const action = String(req.query.action || req.body.action || '').toLowerCase();
    const uid = cleanUid(req.query.id || req.body.id);

    if (!uid) {
      return res.status(400).json({
        status: 'error',
        error: true,
        message: 'Missing id'
      });
    }

    if (action === 'check') {
      return res.json({
        status: 'success',
        balance: await readBalance(uid)
      });
    }

    if (action === 'add_exp_bal' || action === 'sub') {
      const amount = num(req.query.amount || req.body.amount);

      if (!amount) {
        return res.status(400).json({
          status: 'error',
          error: true,
          message: 'Invalid amount'
        });
      }

      const balance = await changeBalance(
        uid,
        amount,
        action === 'add_exp_bal' ? 'add' : 'sub'
      );

      return res.json({ status: 'success', balance });
    }

    return res.status(400).json({
      status: 'error',
      error: true,
      message: 'Unknown action'
    });

  } catch (e) {
    return res.status(400).json({
      status: 'error',
      error: true,
      message: e.message
    });
  }
});

// Legacy-compatible message feed
app.get('/massage.php', async (req, res) => {
  try {
    if (req.query.api !== 'get') {
      return res.status(400).json({ status: false, data: [] });
    }

    const uid = cleanUid(req.query.uid);

    if (!uid) {
      return res.json({ status: false, data: [] });
    }

    const snap = await db.ref(`${MESSAGES_PATH}/${uid}`).get();
    const value = snap.val();

    const data = Array.isArray(value)
      ? value
      : (value && typeof value === 'object' ? Object.values(value) : []);

    return res.json({ status: true, data });

  } catch (e) {
    return res.status(500).json({ status: false, data: [] });
  }
});

// Current userscript compatibility
app.get('/api/user/balance', apiAuth, async (req, res) => {
  try {
    const uid = String(req.query.uid || '').trim();

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({
        ok: false,
        message: 'UID must be exactly 8 digits'
      });
    }

    const balance = await readBalance(uid);

    return res.json({ ok: true, uid, balance });

  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message });
  }
});

app.get('/api/user/messages', async (req, res) => {
  try {
    const uid = String(req.query.uid || '').trim();

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({ status: false, data: [] });
    }

    const snap = await db.ref(`${MESSAGES_PATH}/${uid}`).get();
    const v = snap.val();

    const data = Array.isArray(v)
      ? v
      : (v && typeof v === 'object' ? Object.values(v) : []);

    return res.json({ status: true, data });

  } catch (e) {
    return res.status(500).json({ status: false, data: [] });
  }
});

app.post('/api/game/balance', apiAuth, async (req, res) => {
  try {
    const uid = String((req.body || {}).uid || '').trim();
    const delta = Number((req.body || {}).delta);

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({
        ok: false,
        message: 'UID must be exactly 8 digits'
      });
    }

    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000000) {
      return res.status(400).json({
        ok: false,
        message: 'Invalid balance delta'
      });
    }

    const ref = db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`);

    const tx = await ref.transaction(current => {
      const old = Number(current || 0);

      if (!Number.isFinite(old) || old + delta < 0) return;

      return old + delta;
    });

    if (!tx.committed) {
      return res.status(409).json({
        ok: false,
        message: 'Balance update rejected'
      });
    }

    return res.json({
      ok: true,
      uid,
      balance: Number(tx.snapshot.val() || 0)
    });

  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message });
  }
});

// Wallet numbers
app.get('/api/admin/wallets', async (req, res) => {
  try {
    const s = (await db.ref(SETTINGS_PATH).get()).val() || {};

    return res.json({
      wallets: {
        bkash: String(s.bkash_number || s.bkash || ''),
        nagad: String(s.nagad_number || s.nagad || '')
      }
    });

  } catch (e) {
    return res.status(500).json({
      wallets: { bkash: '', nagad: '' }
    });
  }
});

// Deposit submission
async function createDeposit(body) {
  const uid = cleanUid(body.uid);
  const amount = num(body.amount);
  const trxId = String(body.trxId || body.trx_id || '').trim().slice(0, 120);
  const method = String(body.m || body.method || '').toLowerCase().slice(0, 40);

  const gateway = String(
    body.gateway ||
    (body.bk ? 'bk' : body.ng ? 'ng' : (method.startsWith('nagad') ? 'ng' : 'bk'))
  ).toLowerCase();

  const wallet = String(body.wallet || '').trim().slice(0, 80);

  if (
    !uid ||
    !amount ||
    !trxId ||
    !['bk', 'ng', 'bkash', 'nagad'].includes(gateway)
  ) {
    throw new Error('Missing or invalid deposit information');
  }

  const dup = await db.ref(DEPOSITS_PATH)
    .orderByChild('trxId')
    .equalTo(trxId)
    .limitToFirst(1)
    .get();

  if (dup.exists()) {
    throw new Error('এই Transaction ID আগে জমা হয়েছে');
  }

  const record = {
    uid,
    amount,
    gateway: gateway === 'bkash' ? 'bk' : gateway === 'nagad' ? 'ng' : gateway,
    method: method || (gateway === 'ng' ? 'nagad_send' : 'bkash_send'),
    trxId,
    wallet,
    status: 'pending',
    createdAt: admin.database.ServerValue.TIMESTAMP
  };

  const ref = db.ref(DEPOSITS_PATH).push();
  await ref.set(record);

  return { id: ref.key, record };
}

app.post('/api/deposit/submit', async (req, res) => {
  try {
    const result = await createDeposit(req.body || {});

    res.json({
      ok: true,
      id: result.id,
      message: 'Deposit request submitted for review'
    });

  } catch (e) {
    res.status(400).json({ ok: false, message: e.message });
  }
});

app.post('/', async (req, res) => {
  try {
    if (req.body.deposit_action !== 'submit_deposit') {
      return res.status(404).json({ ok: false, message: 'Not found' });
    }

    const result = await createDeposit({
      uid: req.body.uid,
      amount: req.body.amount,
      method: req.body.method,
      m: req.body.method,
      trx_id: req.body.trx_id,
      wallet: req.body.wallet,
      gateway: String(req.body.method || '').startsWith('nagad') ? 'ng' : 'bk'
    });

    res.json({ ok: true, id: result.id });

  } catch (e) {
    res.status(400).json({ ok: false, message: e.message });
  }
});

// Admin deposit list
app.get('/api/admin/deposits', adminAuth, async (req, res) => {
  try {
    const snap = await db.ref(DEPOSITS_PATH)
      .orderByChild('createdAt')
      .limitToLast(200)
      .get();

    const data = snap.val() || {};

    res.json({
      ok: true,
      requests: Object.entries(data)
        .map(([id, v]) => ({ id, ...v }))
        .reverse()
    });

  } catch (e) {
    res.status(500).json({ ok: false, message: e.message });
  }
});

// Approve deposit and credit balance exactly once
app.post('/api/admin/deposits/:id/approve', adminAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '');

    if (!id || /[.#$\[\]\/]/.test(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid request ID' });
    }

    const requestPath = `${DEPOSITS_PATH}/${id}`;
    const initial = (await db.ref(requestPath).get()).val();

    if (!initial) {
      return res.status(404).json({ ok: false, message: 'Request not found' });
    }

    if (initial.status === 'approved' || initial.credited === true) {
      return res.status(409).json({ ok: false, message: 'Request already approved' });
    }

    if (initial.status !== 'pending') {
      return res.status(409).json({
        ok: false,
        message: 'Request already reviewed: ' + String(initial.status)
      });
    }

    const uid = String(initial.uid || '').trim();
    const amount = num(initial.amount);

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({
        ok: false,
        message: 'Deposit UID must be exactly 8 digits'
      });
    }

    if (!amount) {
      return res.status(400).json({ ok: false, message: 'Invalid deposit amount' });
    }

    const userPath = `${USERS_PATH}/${uid}`;
    const noticeId = db.ref(MESSAGES_PATH).push().key;
    const userNoticeId = db.ref(`${MESSAGES_PATH}/${uid}`).push().key;
    const noticeTime = Date.now();

    const tx = await db.ref('/').transaction(root => {
      if (!root || typeof root !== 'object') return;

      const next = JSON.parse(JSON.stringify(root));

      const get = pathValue =>
        pathValue.split('/').filter(Boolean).reduce(
          (o, k) => o == null ? undefined : o[k],
          next
        );

      const put = (pathValue, val) => {
        const parts = pathValue.split('/').filter(Boolean);
        let o = next;

        for (let i = 0; i < parts.length - 1; i++) {
          if (!o[parts[i]] || typeof o[parts[i]] !== 'object') {
            o[parts[i]] = {};
          }
          o = o[parts[i]];
        }

        o[parts[parts.length - 1]] = val;
      };

      const req = get(requestPath);

      if (!req || req.status !== 'pending' || req.credited === true) {
        return;
      }

      const user = get(userPath) || {};
      const old = Number(user[BALANCE_FIELD] || 0);

      if (!Number.isFinite(old) || old < 0) return;

      const after = old + amount;

      put(`${userPath}/${BALANCE_FIELD}`, after);

      put(requestPath, {
        ...req,
        status: 'approved',
        credited: true,
        balanceAfter: after,
        reviewedAt: noticeTime
      });

      const noticeText = `Deposit Successful — ৳${amount} আপনার ব্যালেন্সে যোগ হয়েছে।`;

      const notice = {
        message: noticeText,
        text: noticeText,
        active: true,
        targets: uid,
        style: 'success',
        duration: 10000,
        type: 'deposit',
        createdAt: noticeTime,
        updatedAt: noticeTime
      };

      put(`${MESSAGES_PATH}/${noticeId}`, notice);

      put(`${MESSAGES_PATH}/${uid}/${userNoticeId}`, {
        message: noticeText,
        text: noticeText,
        createdAt: noticeTime,
        read: false,
        type: 'deposit'
      });

      return next;
    }, undefined, false);

    if (!tx.committed) {
      const latest = (await db.ref(requestPath).get()).val();

      return res.status(409).json({
        ok: false,
        message: latest?.status === 'approved'
          ? 'Request already approved'
          : 'Request changed; refresh and retry'
      });
    }

    const saved = tx.snapshot.val();

    const balance = String(userPath)
      .split('/')
      .filter(Boolean)
      .reduce((o, k) => o?.[k], saved)?.[BALANCE_FIELD];

    return res.json({
      ok: true,
      uid,
      balance: Number(balance || 0),
      message: 'Approved and credited once'
    });

  } catch (e) {
    console.error('Deposit approval failed:', e);
    return res.status(500).json({ ok: false, message: e.message });
  }
});

// Reject deposit
app.post('/api/admin/deposits/:id/reject', adminAuth, async (req, res) => {
  try {
    const ref = db.ref(`${DEPOSITS_PATH}/${req.params.id}`);

    const result = await ref.transaction(current =>
      current && current.status === 'pending'
        ? {
            ...current,
            status: 'rejected',
            reviewedAt: admin.database.ServerValue.TIMESTAMP,
            reason: String((req.body || {}).reason || '').slice(0, 300)
          }
        : undefined
    );

    if (!result.committed) {
      return res.status(409).json({
        ok: false,
        message: 'Request not found or already reviewed'
      });
    }

    return res.json({ ok: true });

  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message });
  }
});

// Admin manual balance actions
app.post('/api/admin/balance/:direction', adminAuth, async (req, res) => {
  try {
    const uid = String((req.body || {}).uid || '').trim();
    const amount = num((req.body || {}).amount);
    const direction = String(req.params.direction || '').toLowerCase();

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({
        ok: false,
        message: 'UID must be exactly 8 digits'
      });
    }

    if (!amount) {
      return res.status(400).json({
        ok: false,
        message: 'Enter a valid amount'
      });
    }

    if (!['add', 'sub'].includes(direction)) {
      return res.status(400).json({
        ok: false,
        message: 'Invalid balance action'
      });
    }

    const balance = await changeBalance(uid, amount, direction);

    return res.json({ ok: true, uid, balance });

  } catch (e) {
    return res.status(400).json({ ok: false, message: e.message });
  }
});

// Admin messages
app.post('/api/admin/messages/send', adminAuth, async (req, res) => {
  try {
    const uid = String((req.body || {}).uid || '').trim();
    const message = String((req.body || {}).message || '').trim().slice(0, 1000);

    if (!/^\d{8}$/.test(uid)) {
      return res.status(400).json({
        ok: false,
        message: 'UID must be exactly 8 digits'
      });
    }

    if (!message) {
      return res.status(400).json({
        ok: false,
        message: 'Message cannot be empty'
      });
    }

    const ref = db.ref(`${MESSAGES_PATH}/${uid}`).push();
    const noticeRef = db.ref(MESSAGES_PATH).push();
    const createdAt = Date.now();

    await Promise.all([
      ref.set({
        message,
        text: message,
        createdAt,
        read: false
      }),
      noticeRef.set({
        message,
        text: message,
        active: true,
        targets: uid,
        style: 'info',
        duration: 8000,
        type: 'message',
        createdAt,
        updatedAt: createdAt
      })
    ]);

    return res.json({ ok: true, uid, id: ref.key });

  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message });
  }
});

// Existing game page URL
app.get('/aviator.php', (req, res) => {
  res.sendFile(path.join(__dirname, 'aviator.html'));
});

// NEW: Keep the existing game.html URL working
app.get('/game.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'aviator.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'legacy-firebase-api' });
});

// Existing payment page routing
app.get('/', (req, res, next) => {
  if (
    req.query.bk !== undefined ||
    req.query.ng !== undefined ||
    req.query.amount !== undefined
  ) {
    const page = req.query.ng !== undefined ? 'N.html' : 'B.html';
    return res.sendFile(path.join(__dirname, page));
  }

  return res.sendFile(path.join(__dirname, 'B.html'));
});

app.listen(PORT, () => {
  console.log(`Legacy Firebase API listening on ${PORT}`);
});
