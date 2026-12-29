'use strict';

const express = require('express');
const admin = require('firebase-admin');
const crypto = require('crypto');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = Number(process.env.PORT || 10000);
const DB_URL = process.env.FIREBASE_DATABASE_URL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || ADMIN_TOKEN || '';
const upload = multer({ limits: { fields: 20, fieldSize: 16 * 1024 } });

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function cleanText(v, max = 300) {
  return String(v == null ? '' : v).trim().slice(0, max);
}
function safeUid(v) {
  const s = cleanText(v, 100);
  return /^[A-Za-z0-9_-]{3,100}$/.test(s) ? s : '';
}
function safeAmount(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 100000000 ? Math.round(n * 100) / 100 : 0;
}
function normalizeTrx(v) { return cleanText(v, 80).replace(/\s+/g, '').toUpperCase(); }
function db() {
  if (!admin.apps.length) throw new Error('Firebase Admin is not initialized');
  return admin.database();
}

function initFirebase() {
  if (!DB_URL) return;
  if (admin.apps.length) return;
  let service = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!service) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing');
  let credentials;
  try { credentials = JSON.parse(service); }
  catch (_) {
    try { credentials = JSON.parse(Buffer.from(service, 'base64').toString('utf8')); }
    catch (e) { throw new Error('Firebase service account JSON is invalid'); }
  }
  if (credentials.private_key) credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
  admin.initializeApp({ credential: admin.credential.cert(credentials), databaseURL: DB_URL });
}
try { initFirebase(); } catch (e) { console.error('[firebase-init]', e.message); }

function expectedAdminToken() {
  if (ADMIN_TOKEN) return ADMIN_TOKEN;
  if (!ADMIN_PASSWORD || !SESSION_SECRET) return '';
  return crypto.createHmac('sha256', SESSION_SECRET).update('FX.api-admin:' + ADMIN_PASSWORD).digest('hex');
}
function constantTimeEqual(a, b) {
  const aa = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return aa.length === bb.length && aa.length > 0 && crypto.timingSafeEqual(aa, bb);
}
function adminOnly(req, res, next) {
  const token = cleanText((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), 2048);
  if (!expectedAdminToken() || !constantTimeEqual(token, expectedAdminToken())) {
    return res.status(401).json({ ok: false, message: 'Admin login required' });
  }
  next();
}
function requireDb(req, res, next) {
  try { db(); next(); }
  catch (e) { res.status(503).json({ ok: false, message: 'Firebase database unavailable: ' + e.message }); }
}

async function createUserMessage(uid, title, message, type = 'custom', style = 'info') {
  const now = Date.now();
  const ref = db().ref('notifications/' + uid).push();
  const id = ref.key;
  const record = {
    id, uid, title: cleanText(title || 'নোটিশ', 120),
    text: cleanText(message, 1500), message: cleanText(message, 1500),
    type: cleanText(type, 40), style: cleanText(style, 30),
    active: true, popup: true, read: false, createdAt: now, updatedAt: now
  };
  const updates = {};
  updates['notifications/' + uid + '/' + id] = record;
  updates['messages/' + uid + '/' + id] = record;
  updates['adminMessages/' + uid + '/' + id] = record;
  await db().ref().update(updates);
  return record;
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'FX.api', databaseConfigured: !!DB_URL && admin.apps.length > 0 }));
app.get('/api/admin/wallets', requireDb, async (_req, res, next) => {
  try {
    const snap = await db().ref('settings/payment/wallets').get();
    const saved = snap.val() || {};
    res.json({ ok: true, wallets: {
      nagad: cleanText(saved.nagad || process.env.WALLET_NAGAD, 40),
      bkash: cleanText(saved.bkash || process.env.WALLET_BKASH, 40)
    } });
  } catch (e) { next(e); }
});

// The unified payment page is served at the existing root URL.
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/admin.html', (_req, res) => res.sendFile(path.join(__dirname, 'admin.html')));
app.get('/game.html', (_req, res) => res.sendFile(path.join(__dirname, 'game.html')));

app.post('/api/admin/login', (req, res) => {
  const password = cleanText(req.body && req.body.password, 512);
  if (!ADMIN_PASSWORD || !constantTimeEqual(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ ok: false, message: 'ভুল Admin Password' });
  }
  const token = expectedAdminToken();
  if (!token) return res.status(500).json({ ok: false, message: 'ADMIN_TOKEN অথবা ADMIN_SESSION_SECRET সেট করা নেই' });
  res.json({ ok: true, token });
});
app.post('/admin/login', (req, res) => {
  const password = cleanText(req.body && req.body.password, 512);
  if (!ADMIN_PASSWORD || !constantTimeEqual(password, ADMIN_PASSWORD)) return res.status(401).json({ ok: false, message: 'Invalid admin password' });
  res.json({ ok: true, token: expectedAdminToken() });
});

// Standalone payment-page fallback: accepts the multipart FormData used by N/B gateway HTML.
async function submitDeposit(req, res, next) {
  try {
    const uid = safeUid(req.body.uid || req.body.pid);
    const amount = safeAmount(req.body.amount);
    const trxId = normalizeTrx(req.body.trx_id || req.body.trxId || req.body.trxID);
    const methodRaw = cleanText(req.body.method || req.body.card, 40).toLowerCase();
    const method = methodRaw.includes('nagad') || methodRaw === 'ng' || methodRaw === 'nagad_send' ? 'nagad' :
      (methodRaw.includes('bkash') || methodRaw === 'bk' || methodRaw === 'bkash_send' ? 'bkash' : '');
    if (!uid || !amount || !trxId || trxId.length < 5 || !method) return res.status(400).json({ ok: false, message: 'UID, amount, payment method এবং সঠিক TrxID প্রয়োজন' });
    const indexKey = crypto.createHash('sha256').update(trxId).digest('hex');
    const indexRef = db().ref('depositTrxIndex/' + indexKey);
    const reservation = crypto.randomBytes(12).toString('hex');
    const reserved = await indexRef.transaction(cur => cur == null ? { reservation, status: 'reserved', createdAt: Date.now() } : undefined, undefined, false);
    if (!reserved.committed) return res.status(409).json({ ok: false, message: 'এই TrxID আগে জমা হয়েছে' });
    const ref = db().ref('depositRequests').push();
    const id = ref.key;
    const record = {
      requestId: id, uid, amount, trxId, method,
      gateway: method === 'nagad' ? 'ng' : 'bk',
      wallet: cleanText(req.body.wallet, 40), status: 'pending',
      source: 'FX.api-payment-page', createdAt: Date.now()
    };
    try {
      await ref.set(record);
      await indexRef.set({ requestId: id, uid, method, trxId, status: 'pending', createdAt: record.createdAt });
    } catch (e) {
      await indexRef.remove().catch(() => {});
      throw e;
    }
    res.json({ ok: true, requestId: id, message: 'ডিপোজিট রিকোয়েস্ট সফলভাবে জমা হয়েছে। Admin যাচাই করবেন।' });
  } catch (e) { next(e); }
}
app.post('/', requireDb, upload.none(), submitDeposit);
app.post('/api/deposits', requireDb, submitDeposit);

app.get('/api/admin/deposits', adminOnly, requireDb, async (req, res, next) => {
  try {
    const snap = await db().ref('depositRequests').get();
    const raw = snap.val() || {};
    const list = [];
    for (const [key, value] of Object.entries(raw)) {
      if (!value || typeof value !== 'object') continue;
      // Supports flat /depositRequests/{requestId} and older nested /{uid}/{requestId} data.
      if (value.uid || value.userId || value.pid) list.push({ id: key, requestId: value.requestId || key, ...value });
      else {
        for (const [childKey, child] of Object.entries(value)) {
          if (child && typeof child === 'object') list.push({ id: childKey, requestId: child.requestId || childKey, uid: child.uid || key, ...child });
        }
      }
    }
    const status = cleanText(req.query.status || 'pending', 20).toLowerCase();
    const filtered = status === 'all' ? list : list.filter(x => String(x.status || 'pending').toLowerCase() === status);
    filtered.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    res.json({ ok: true, deposits: filtered, count: filtered.length });
  } catch (e) { next(e); }
});
app.get('/admin/deposits', adminOnly, requireDb, (req, res) => res.redirect(307, '/api/admin/deposits?status=' + encodeURIComponent(req.query.status || 'pending')));

app.post('/api/admin/deposits/review', adminOnly, requireDb, async (req, res, next) => {
  try {
    const id = cleanText(req.body.requestId || req.body.id, 150);
    const decisionRaw = cleanText(req.body.decision || req.body.action, 20).toLowerCase();
    const decision = ['approve', 'accept'].includes(decisionRaw) ? 'approve' : decisionRaw;
    if (!id || !['approve', 'reject'].includes(decision)) return res.status(400).json({ ok: false, message: 'Request ID এবং approve/reject decision প্রয়োজন' });
    let ref = db().ref('depositRequests/' + id);
    let snap = await ref.get();
    if (!snap.exists()) {
      const uidGuess = safeUid(req.body.uid);
      if (uidGuess) { ref = db().ref('depositRequests/' + uidGuess + '/' + id); snap = await ref.get(); }
    }
    if (!snap.exists()) return res.status(404).json({ ok: false, message: 'Deposit request পাওয়া যায়নি' });
    const dep = snap.val() || {};
    const uid = safeUid(dep.uid || dep.userId || dep.pid || req.body.uid);
    const amount = safeAmount(dep.amount || dep.depositAmount);
    if (!uid || !amount) return res.status(400).json({ ok: false, message: 'Deposit record-এ UID বা Amount ভুল' });
    const status = String(dep.status || 'pending').toLowerCase();
    if (status === 'approved' || status === 'rejected') return res.status(409).json({ ok: false, message: 'এই Deposit আগেই review করা হয়েছে' });
    if (status !== 'pending') return res.status(409).json({ ok: false, message: 'এই Deposit অন্য Admin review করছেন' });
    const now = Date.now();
    const claim = await ref.transaction(cur => cur && String(cur.status || 'pending').toLowerCase() === 'pending' ? { ...cur, status: 'reviewing', reviewDecision: decision, reviewStartedAt: now } : undefined, undefined, false);
    if (!claim.committed) return res.status(409).json({ ok: false, message: 'Deposit ইতিমধ্যে review হচ্ছে বা status বদলেছে' });

    if (decision === 'reject') {
      await ref.update({ status: 'rejected', reviewedAt: now, reviewedBy: 'admin' });
      const message = cleanText(req.body.message || 'আপনার ডিপোজিট রিকোয়েস্ট বাতিল করা হয়েছে।', 1500);
      await createUserMessage(uid, 'Deposit Rejected', message, 'deposit', 'danger');
      return res.json({ ok: true, status: 'rejected', uid, amount, message: 'Deposit rejected; balance was not changed.' });
    }

    const userRef = db().ref('users/' + uid);
    let balanceAfter = 0;
    const credit = await userRef.transaction(user => {
      user = user && typeof user === 'object' ? user : {};
      const credited = user.creditedDeposits && typeof user.creditedDeposits === 'object' ? user.creditedDeposits : {};
      if (credited[id]) { balanceAfter = Number(user.balance || 0); return user; }
      const before = Number(user.balance || 0);
      if (!Number.isFinite(before)) return;
      balanceAfter = Math.round((before + amount) * 100) / 100;
      user.balance = balanceAfter;
      user.total_deposit = Math.round((Number(user.total_deposit || 0) + amount) * 100) / 100;
      user.lastDepositAt = now;
      user.creditedDeposits = { ...credited, [id]: { amount, creditedAt: now, trxId: dep.trxId || dep.trxID || '' } };
      return user;
    }, undefined, false);
    if (!credit.committed) {
      await ref.update({ status: 'pending', reviewDecision: null, reviewStartedAt: null });
      return res.status(500).json({ ok: false, message: 'Balance credit failed; request returned to pending' });
    }
    const latestUser = credit.snapshot.val() || {};
    balanceAfter = Number(latestUser.balance || balanceAfter || 0);
    await ref.update({ status: 'approved', reviewedAt: now, reviewedBy: 'admin', balanceAfter });
    const txn = db().ref('transactions/' + uid).push();
    await txn.set({ id: txn.key, type: 'deposit', amount, requestId: id, trxId: dep.trxId || dep.trxID || '', status: 'approved', balanceAfter, createdAt: now });
    const message = cleanText(req.body.message || ('আপনার ডিপোজিট সফল হয়েছে। ৳' + amount + ' ব্যালেন্স যোগ হয়েছে।'), 1500);
    await createUserMessage(uid, 'Deposit Complete', message, 'deposit', 'success');
    res.json({ ok: true, status: 'approved', uid, amount, balance: balanceAfter, message: 'Deposit approved and balance credited.' });
  } catch (e) { next(e); }
});
app.post('/admin/deposits/review', adminOnly, requireDb, (req, res) => res.status(400).json({ ok: false, message: 'Use POST /api/admin/deposits/review' }));

app.get('/api/admin/users/:uid', adminOnly, requireDb, async (req, res, next) => {
  try {
    const uid = safeUid(req.params.uid);
    if (!uid) return res.status(400).json({ ok: false, message: 'Invalid UID' });
    const snap = await db().ref('users/' + uid).get();
    if (!snap.exists()) return res.status(404).json({ ok: false, message: 'User পাওয়া যায়নি', uid });
    const user = snap.val() || {};
    res.json({ ok: true, uid, balance: Number(user.balance || 0), user });
  } catch (e) { next(e); }
});

app.post('/api/admin/users/:uid/balance', adminOnly, requireDb, async (req, res, next) => {
  try {
    const uid = safeUid(req.params.uid);
    const amount = safeAmount(req.body.amount);
    const action = cleanText(req.body.action || req.body.operation, 20).toLowerCase();
    if (!uid || !amount || !['add', 'deduct'].includes(action)) return res.status(400).json({ ok: false, message: 'UID, positive amount এবং add/deduct action প্রয়োজন' });
    const now = Date.now();
    let balanceAfter = 0;
    const userRef = db().ref('users/' + uid);
    const result = await userRef.transaction(user => {
      user = user && typeof user === 'object' ? user : {};
      const before = Number(user.balance || 0);
      if (!Number.isFinite(before) || (action === 'deduct' && before < amount)) return;
      balanceAfter = Math.round((before + (action === 'add' ? amount : -amount)) * 100) / 100;
      user.balance = balanceAfter;
      user.updatedAt = now;
      return user;
    }, undefined, false);
    if (!result.committed) return res.status(409).json({ ok: false, message: action === 'deduct' ? 'Insufficient balance or update conflict' : 'Balance update failed' });
    const adjustment = db().ref('balanceAdjustments/' + uid).push();
    await adjustment.set({ id: adjustment.key, uid, action, amount, balanceAfter, reason: cleanText(req.body.reason || req.body.message, 500), createdAt: now, by: 'admin' });
    const msg = cleanText(req.body.message || (action === 'add' ? 'আপনার অ্যাকাউন্টে ৳' + amount + ' ব্যালেন্স যোগ করা হয়েছে।' : 'আপনার অ্যাকাউন্ট থেকে ৳' + amount + ' ব্যালেন্স সমন্বয় করা হয়েছে।'), 1500);
    await createUserMessage(uid, action === 'add' ? 'Balance Added' : 'Balance Deducted', msg, 'balance', action === 'add' ? 'success' : 'warning');
    res.json({ ok: true, uid, action, amount, balance: balanceAfter, message: 'Balance updated successfully' });
  } catch (e) { next(e); }
});

app.post('/api/admin/messages', adminOnly, requireDb, async (req, res, next) => {
  try {
    const uid = safeUid(req.body.uid);
    const title = cleanText(req.body.title || 'নোটিশ', 120);
    const message = cleanText(req.body.message || req.body.text, 1500);
    if (!uid || !message) return res.status(400).json({ ok: false, message: 'UID এবং message প্রয়োজন' });
    const record = await createUserMessage(uid, title, message, cleanText(req.body.type || 'custom', 40), 'info');
    res.json({ ok: true, uid, messageId: record.id, message: 'User popup message sent' });
  } catch (e) { next(e); }
});

app.use((err, _req, res, _next) => {
  console.error('[FX.api]', err && (err.stack || err.message || err));
  if (res.headersSent) return;
  res.status(500).json({ ok: false, message: 'Server error: ' + cleanText(err && err.message, 300) });
});
app.listen(PORT, () => console.log('FX.api listening on ' + PORT));
