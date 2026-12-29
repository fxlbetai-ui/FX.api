'use strict';

const express = require('express');
const admin = require('firebase-admin');
const crypto = require('crypto');
const path = require('path');
const multer = require('multer');

const app = express();
app.use(express.json({ limit: '256kb' }));

const PORT = process.env.PORT || 10000;
const DB_URL = process.env.FIREBASE_DATABASE_URL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const sessions = new Map();
const upload = multer({ limits: { fields: 12, fieldSize: 4096 } });
const BKASH_WALLET = process.env.BKASH_WALLET_NUMBER || '01302830191';
const NAGAD_WALLET = process.env.NAGAD_WALLET_NUMBER || '01874204123';
const depositRate = new Map();

if (!DB_URL) throw new Error('Missing FIREBASE_DATABASE_URL');
if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_JSON');
if (!ADMIN_PASSWORD) throw new Error('Missing ADMIN_PASSWORD');

let serviceAccount;
try {
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
} catch {
  throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON');
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: DB_URL
});
const db = admin.database();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.ADMIN_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function safeUid(uid) {
  return typeof uid === 'string' && uid.length > 0 && uid.length <= 128 &&
    !/[.#$[\]/]/.test(uid);
}
function safeText(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const expiry = sessions.get(token);
  if (!token || !expiry || expiry < Date.now()) {
    sessions.delete(token);
    return res.status(401).json({ ok: false, error: 'Session expired. Please login again.' });
  }
  next();
}
function makeId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
}
async function notify(uid, id, payload) {
  const title = safeText(payload.title, 100) || 'Account update';
  const message = safeText(payload.message, 1000);
  const type = safeText(payload.type, 40) || 'admin';
  const createdAt = Date.now();

  // Account history/notification node.
  await db.ref(`notifications/${uid}/${id}`).set({
    title, message, type,
    amount: Number(payload.amount) || 0,
    requestId: safeText(payload.requestId, 150),
    read: false,
    createdAt
  });

  // Exact schema consumed by all_okay_aviator_click_fixed_v7.js.
  await db.ref(`messages/${id}`).set({
    text: `${title}: ${message}`,
    targets: [String(uid)],
    active: true,
    style: /reject|deduct/i.test(type) ? 'danger' : 'success',
    duration: 8000,
    type,
    createdAt,
    updatedAt: createdAt
  });
}
function requestEntries(snapshot) {
  const root = snapshot.val() || {};
  const rows = [];
  for (const [topKey, value] of Object.entries(root)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    // Flat format: depositRequests/{requestId}
    if (value.uid || value.amount !== undefined || value.status) {
      rows.push({ path: `depositRequests/${topKey}`, requestId: value.requestId || value.id || topKey,
        uid: String(value.uid || value.pid || ''), request: value });
      continue;
    }
    // Nested format: depositRequests/{uid}/{requestId}
    for (const [childKey, child] of Object.entries(value)) {
      if (!child || typeof child !== 'object' || Array.isArray(child)) continue;
      rows.push({ path: `depositRequests/${topKey}/${childKey}`,
        requestId: child.requestId || child.id || childKey,
        uid: String(child.uid || child.pid || topKey), request: child });
    }
  }
  return rows;
}
function normalizedStatus(status) {
  return String(status || '').trim().toLowerCase();
}
async function processApprovedRequest(path, requestId, request) {
  const uid = String(request.uid || request.pid || '');
  const amount = Number(request.amount);
  if (!safeUid(uid) || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('Deposit request has invalid UID or amount');
  }

  const userRef = db.ref(`users/${uid}`);
  let newlyCredited = false;
  const tx = await userRef.transaction(user => {
    user = user || {};
    user.processedDeposits = user.processedDeposits || {};
    if (user.processedDeposits[requestId]) return user;
    const current = Number(user.balance || 0);
    user.balance = current + amount;
    user.total_deposit = Number(user.total_deposit || 0) + amount;
    user.processedDeposits[requestId] = true;
    newlyCredited = true;
    return user;
  });

  if (!tx.committed) throw new Error('Could not update user balance');
  const record = {
    id: requestId, requestId, uid, amount,
    method: safeText(request.method, 40),
    phone: safeText(request.phone, 50),
    trxId: safeText(request.trxId, 100),
    status: 'approved',
    type: 'deposit',
    createdAt: Number(request.createdAt) || Date.now(),
    reviewedAt: Date.now()
  };
  await db.ref(`transactions/${uid}/deposits/${requestId}`).set(record);
  await db.ref(`transactions/${uid}/${requestId}`).set(record);
  await db.ref(path).update({ status: 'approved', creditStatus: 'credited', reviewedAt: Date.now() });
  if (newlyCredited) {
    await notify(uid, `deposit_approved_${requestId}`, {
      title: 'Deposit Approved',
      message: `আপনার ${amount} টাকা ডিপোজিট সফলভাবে Approved হয়েছে।`,
      type: 'deposit_approved', amount, requestId
    });
  }
  return { credited: newlyCredited, amount, uid };
}
async function processRejectedRequest(path, requestId, request) {
  const uid = String(request.uid || request.pid || '');
  if (!safeUid(uid)) throw new Error('Deposit request has invalid UID');
  await db.ref(path).update({ status: 'rejected', creditStatus: 'not_credited', reviewedAt: Date.now() });
  await notify(uid, `deposit_rejected_${requestId}`, {
    title: 'Deposit Rejected',
    message: `আপনার ${Number(request.amount) || 0} টাকা ডিপোজিট রিকোয়েস্টটি Reject করা হয়েছে।`,
    type: 'deposit_rejected', amount: Number(request.amount) || 0, requestId
  });
  return { rejected: true, uid };
}

// Health check (Render and browser monitoring).
app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'Firebase deposit approval worker + admin API',
  database: 'connected',
  version: '3.1.0'
}));

// One fixed gateway URL used by the existing Aviator BK/NG Call System.
// ?uid=...&bk=...&m=bkash_send serves B.html; ?uid=...&ng=...&m=nagad_send serves N.html.
app.get('/', (req, res) => {
  const isNagad = Object.prototype.hasOwnProperty.call(req.query, 'ng') ||
    String(req.query.m || '').toLowerCase() === 'nagad_send';
  const page = isNagad ? 'N.html' : 'B.html';
  res.sendFile(path.join(__dirname, page), err => {
    if (err && !res.headersSent) res.status(err.statusCode || 404).send(`${page} not found on server`);
  });
});

// Wallet numbers used by the payment pages. Override through Render environment variables.
app.get('/api/admin/wallets', (_req, res) => res.json({
  ok: true,
  wallets: { bkash: BKASH_WALLET, nagad: NAGAD_WALLET }
}));

// Direct gateway fallback: create a pending request only. This endpoint NEVER credits balance.
// The admin must verify the actual mobile-money transaction before approving it.
app.post(['/', '/B.html', '/N.html'], upload.none(), async (req, res) => {
  try {
    if (safeText(req.body.deposit_action, 40) !== 'submit_deposit') {
      return res.status(400).json({ ok: false, error: 'Invalid deposit action' });
    }
    const uid = safeText(req.body.uid, 128);
    const method = safeText(req.body.method, 20).toLowerCase();
    const amount = Number(req.body.amount);
    const trxId = safeText(req.body.trx_id, 100).replace(/\s+/g, '').toUpperCase();
    if (!safeUid(uid)) return res.status(400).json({ ok: false, error: 'Invalid user ID' });
    if (!['bkash', 'nagad'].includes(method)) return res.status(400).json({ ok: false, error: 'Invalid payment method' });
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) return res.status(400).json({ ok: false, error: 'Invalid amount' });
    if (!/^[A-Z0-9]{6,40}$/.test(trxId)) return res.status(400).json({ ok: false, error: 'Invalid TrxID' });

    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const now = Date.now();
    const rate = depositRate.get(ip) || { start: now, count: 0 };
    if (now - rate.start > 10 * 60 * 1000) { rate.start = now; rate.count = 0; }
    rate.count += 1; depositRate.set(ip, rate);
    if (rate.count > 20) return res.status(429).json({ ok: false, error: 'Too many requests. Try again later.' });

    const requestId = makeId('dp');
    const dedupeKey = crypto.createHash('sha256').update(method + ':' + trxId).digest('hex');
    const indexRef = db.ref(`depositTrxIndex/${dedupeKey}`);
    const reservation = await indexRef.transaction(current => current || requestId);
    if (!reservation.committed || reservation.snapshot.val() !== requestId) {
      return res.status(409).json({ ok: false, error: 'এই TrxID আগেই জমা হয়েছে' });
    }
    const request = {
      requestId, id: requestId, uid, pid: uid, amount, method, trxId,
      status: 'pending', creditStatus: 'not_credited', createdAt: now,
      source: 'direct-payment-page'
    };
    try {
      await db.ref(`depositRequests/${requestId}`).set(request);
    } catch (writeError) {
      await indexRef.transaction(current => current === requestId ? null : current);
      throw writeError;
    }
    return res.json({ ok: true, message: 'Deposit request submitted for admin review', requestId });
  } catch (e) {
    console.error('Direct deposit submit failed:', e.message);
    return res.status(500).json({ ok: false, error: 'Could not submit deposit request' });
  }
});

// Serve the matching userscript for installation in Tampermonkey/Violentmonkey.
app.get('/all_okay_aviator_click_fixed_v7.js', (_req, res) => {
  res.type('application/javascript').sendFile(path.join(__dirname, 'all_okay_aviator_click_fixed_v7.js'));
});

// Direct links are retained for testing/backward compatibility.
app.get('/B.html', (_req, res) => res.sendFile(path.join(__dirname, 'B.html')));
app.get('/N.html', (_req, res) => res.sendFile(path.join(__dirname, 'N.html')));

// Admin Panel.
app.get('/admin.html', (_req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// Game page.
app.get('/game.html', (_req, res) => {
  res.sendFile(path.join(__dirname, 'game.html'), err => {
    if (err && !res.headersSent) {
      res.status(err.statusCode || 404).send('game.html not found on server');
    }
  });
});

// Admin login
app.post('/admin/login', (req, res) => {
  const supplied = typeof req.body.password === 'string' ? req.body.password : '';
  const a = Buffer.from(supplied);
  const b = Buffer.from(ADMIN_PASSWORD);
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!valid) return res.status(401).json({ ok: false, error: 'ভুল Admin Password' });
  const token = crypto.createHmac('sha256', SESSION_SECRET)
    .update(crypto.randomBytes(32).toString('hex') + Date.now()).digest('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  res.json({ ok: true, token, expiresIn: SESSION_TTL_MS });
});
app.post('/admin/logout', auth, (req, res) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  sessions.delete(token);
  res.json({ ok: true });
});

app.get('/admin/deposits', auth, async (_req, res) => {
  try {
    const snap = await db.ref('depositRequests').once('value');
    const rows = requestEntries(snap).map(x => ({
      path: x.path, requestId: x.requestId, uid: x.uid,
      amount: Number(x.request.amount) || 0,
      method: x.request.method || '', phone: x.request.phone || '',
      trxId: x.request.trxId || '', status: x.request.status || 'pending',
      createdAt: Number(x.request.createdAt) || 0
    })).sort((a,b) => b.createdAt - a.createdAt);
    res.json({ ok: true, deposits: rows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/admin/deposits/review', auth, async (req, res) => {
  try {
    const path = safeText(req.body.path, 400);
    const decision = safeText(req.body.decision, 20).toLowerCase();
    if (!path.startsWith('depositRequests/') || path.split('/').length < 2 ||
        path.split('/').length > 3 || path.split('/').some(p => !p || /[.#$[\]]/.test(p))) {
      return res.status(400).json({ ok: false, error: 'Invalid deposit path' });
    }
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ ok: false, error: 'Invalid decision' });
    }
    const ref = db.ref(path);
    const snap = await ref.once('value');
    if (!snap.exists()) return res.status(404).json({ ok: false, error: 'Deposit not found' });
    const request = snap.val();
    const requestId = request.requestId || request.id || path.split('/').pop();
    const uid = String(request.uid || request.pid || (path.split('/').length === 3 ? path.split('/')[1] : ''));
    request.uid = uid;
    const status = normalizedStatus(request.status);
    if (['approved', 'approve', 'approver', 'rejected', 'reject'].includes(status) &&
        request.creditStatus) {
      return res.status(409).json({ ok: false, error: 'এই Deposit আগেই Review করা হয়েছে' });
    }
    if (decision === 'approve') {
      const result = await processApprovedRequest(path, requestId, request);
      return res.json({ ok: true, message: 'Deposit approved', result });
    }
    const result = await processRejectedRequest(path, requestId, request);
    return res.json({ ok: true, message: 'Deposit rejected', result });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.get('/admin/users/:uid', auth, async (req, res) => {
  try {
    const uid = req.params.uid;
    if (!safeUid(uid)) return res.status(400).json({ ok: false, error: 'Invalid UID' });
    const snap = await db.ref(`users/${uid}`).once('value');
    if (!snap.exists()) return res.status(404).json({ ok: false, error: 'User not found' });
    const user = snap.val() || {};
    res.json({ ok: true, uid, balance: Number(user.balance) || 0, name: user.name || user.username || '', status: user.status || 'ACTIVE' });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/admin/users/:uid/balance', auth, async (req, res) => {
  try {
    const uid = req.params.uid;
    const amount = Number(req.body.amount);
    const mode = safeText(req.body.mode, 10).toLowerCase();
    const note = safeText(req.body.note, 200);
    if (!safeUid(uid)) return res.status(400).json({ ok: false, error: 'Invalid UID' });
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000 || !['add','deduct'].includes(mode)) {
      return res.status(400).json({ ok: false, error: 'সঠিক Amount এবং Action দিন' });
    }
    let newBalance = 0;
    const tx = await db.ref(`users/${uid}`).transaction(user => {
      if (!user) return;
      const old = Number(user.balance || 0);
      newBalance = mode === 'add' ? old + amount : old - amount;
      if (newBalance < 0) return;
      user.balance = newBalance;
      return user;
    });
    if (!tx.committed) return res.status(400).json({ ok: false, error: 'User নেই অথবা পর্যাপ্ত Balance নেই' });
    const id = makeId('adjust');
    await db.ref(`balanceAdjustments/${uid}/${id}`).set({
      id, uid, mode, amount, balanceAfter: newBalance, note, createdAt: Date.now(), source: 'admin'
    });
    await notify(uid, id, {
      title: mode === 'add' ? 'Balance Added' : 'Balance Deducted',
      message: mode === 'add' ? `${amount} টাকা আপনার Balance-এ যোগ করা হয়েছে।` : `${amount} টাকা আপনার Balance থেকে কাটা হয়েছে।`,
      type: `balance_${mode}`, amount
    });
    res.json({ ok: true, uid, balance: newBalance });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/admin/messages', auth, async (req, res) => {
  try {
    const uid = safeText(req.body.uid, 128);
    const title = safeText(req.body.title, 100) || 'Admin Message';
    const message = safeText(req.body.message, 1000);
    if (!safeUid(uid) || !message) return res.status(400).json({ ok: false, error: 'সঠিক UID এবং Message দিন' });
    const userSnap = await db.ref(`users/${uid}`).once('value');
    if (!userSnap.exists()) return res.status(404).json({ ok: false, error: 'User not found' });
    const id = makeId('admin');
    await notify(uid, id, { title, message, type: 'admin_message' });
    await db.ref(`adminMessages/${uid}/${id}`).set({ id, uid, title, message, status: 'sent', createdAt: Date.now() });
    res.json({ ok: true, message: 'Message sent', id });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// Worker: supports both flat and nested depositRequests structures.
async function scanDeposits() {
  try {
    const snap = await db.ref('depositRequests').once('value');
    for (const item of requestEntries(snap)) {
      const status = normalizedStatus(item.request.status);
      const request = { ...item.request, uid: String(item.request.uid || item.request.pid || item.uid || '') };
      if (['approved', 'approve', 'approver', 'success'].includes(status) && request.creditStatus !== 'credited') {
        try { await processApprovedRequest(item.path, item.requestId, request); }
        catch (e) { console.error('Approve processing failed:', item.path, e.message); }
      } else if (['rejected', 'reject'].includes(status) && request.creditStatus !== 'not_credited') {
        try { await processRejectedRequest(item.path, item.requestId, request); }
        catch (e) { console.error('Reject processing failed:', item.path, e.message); }
      }
    }
  } catch (e) { console.error('Deposit scan failed:', e.message); }
}
const interval = Math.max(5000, Number(process.env.POLL_INTERVAL_MS) || 15000);
setInterval(scanDeposits, interval);
scanDeposits();

app.listen(PORT, () => console.log(`Admin worker listening on ${PORT}`));
