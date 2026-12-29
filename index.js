'use strict';

const express = require('express');
const admin = require('firebase-admin');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 10000);
const DB_URL = process.env.FIREBASE_DATABASE_URL;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const upload = multer({ limits: { fieldSize: 32 * 1024, fields: 20 } });

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '256kb' }));

function initFirebase() {
  if (admin.apps.length) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw || !DB_URL) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_DATABASE_URL');
  let serviceAccount;
  try { serviceAccount = JSON.parse(raw); }
  catch (_) { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'); }
  if (serviceAccount.private_key) serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: DB_URL });
}
function db() { initFirebase(); return admin.database(); }
function cleanText(v, max = 160) { return String(v == null ? '' : v).trim().slice(0, max); }
function validAmount(v) { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= 10000000 ? n : null; }
function adminOnly(req, res, next) {
  const token = cleanText(req.get('x-admin-token') || (req.get('authorization') || '').replace(/^Bearer\s+/i, ''), 512);
  if (!ADMIN_TOKEN || !token || token !== ADMIN_TOKEN) return res.status(401).json({ ok: false, message: 'Unauthorized' });
  next();
}
function requestId() { return 'dp_' + Date.now().toString(36) + '_' + crypto.randomBytes(5).toString('hex'); }

app.get('/api/health', async (_req, res) => {
  try { await db().ref('.info/connected').once('value'); res.json({ ok: true, service: 'FX.api', databaseConfigured: true }); }
  catch (e) { res.status(503).json({ ok: false, message: e.message }); }
});

// Wallet values are managed in RTDB; hard-coded values are safe fallbacks for the supplied pages.
app.get('/api/admin/wallets', async (_req, res) => {
  try {
    const r = db().ref('settings/payment/wallets');
    const snap = await r.once('value');
    const w = snap.val() || {};
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, wallets: {
      nagad: cleanText(w.nagad || w.ng || '01874204123', 40),
      bkash: cleanText(w.bkash || w.bk || '01300755466', 40)
    }});
  } catch (e) { res.status(503).json({ ok: false, message: 'Wallet settings unavailable' }); }
});

async function createDeposit(fields, res) {
  const uid = cleanText(fields.uid || fields.pid, 20);
  const method = cleanText(fields.method, 12).toLowerCase();
  const amount = validAmount(fields.amount);
  const trxId = cleanText(fields.trx_id || fields.trxId || fields.transactionId, 100).replace(/\s+/g, '').toUpperCase();
  if (!/^\d{6}$/.test(uid)) return res.status(400).json({ ok: false, message: 'Invalid 6-digit UID' });
  if (!['nagad', 'bkash'].includes(method)) return res.status(400).json({ ok: false, message: 'Invalid payment method' });
  if (!amount) return res.status(400).json({ ok: false, message: 'Invalid amount' });
  if (!/^[A-Z0-9]{6,100}$/.test(trxId)) return res.status(400).json({ ok: false, message: 'Invalid TrxID' });
  const database = db();
  const trxKey = crypto.createHash('sha256').update(method + ':' + trxId).digest('hex');
  const indexRef = database.ref('depositTrxIndex/' + trxKey);
  const reservation = crypto.randomBytes(12).toString('hex');
  const reserve = await indexRef.transaction(current => current == null ? { status: 'reserved', reservation, createdAt: Date.now() } : undefined);
  if (!reserve.committed) {
    return res.status(409).json({ ok: false, message: 'এই TrxID আগে জমা হয়েছে' });
  }
  const id = requestId();
  const record = { requestId: id, uid, pid: uid, amount, method, trxId, status: 'pending', createdAt: Date.now(), source: 'gateway-page' };
  try {
    await database.ref('depositRequests/' + id).set(record);
    await indexRef.set({ requestId: id, uid, method, trxId, status: 'pending', createdAt: record.createdAt });
    await database.ref('users/' + uid).update({ uid, updatedAt: Date.now() });
    return res.json({ ok: true, requestId: id, message: 'ডিপোজিট রিকোয়েস্ট জমা হয়েছে' });
  } catch (e) {
    await indexRef.remove().catch(() => {});
    throw e;
  }
}

app.post('/', upload.none(), async (req, res, next) => {
  if (req.body && req.body.deposit_action === 'submit_deposit') {
    try { return await createDeposit(req.body, res); } catch (e) { return next(e); }
  }
  return res.status(404).send('Not found');
});
app.post('/api/deposits', upload.none(), async (req, res, next) => {
  try { return await createDeposit(req.body || {}, res); } catch (e) { return next(e); }
});

app.post('/api/admin/login', async (req, res) => {
  const password = cleanText(req.body && req.body.password, 512);
  if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD || !ADMIN_TOKEN) return res.status(401).json({ ok: false, message: 'Invalid admin credentials' });
  res.json({ ok: true, token: ADMIN_TOKEN });
});
app.post('/api/admin/wallets', adminOnly, async (req, res, next) => {
  try {
    const nagad = cleanText(req.body && req.body.nagad, 40);
    const bkash = cleanText(req.body && req.body.bkash, 40);
    if (!nagad || !bkash) return res.status(400).json({ ok: false, message: 'Both wallet numbers are required' });
    await db().ref('settings/payment/wallets').update({ nagad, bkash, updatedAt: Date.now() });
    res.json({ ok: true, wallets: { nagad, bkash } });
  } catch (e) { next(e); }
});

app.get('/api/admin/deposits', adminOnly, async (_req, res, next) => {
  try {
    const snap = await db().ref('depositRequests').once('value');
    const data = snap.val() || {};
    const list = Object.entries(data).flatMap(([key, value]) => {
      if (value && typeof value === 'object' && (value.status || value.trxId || value.amount)) return [{ ...value, requestId: value.requestId || key }];
      if (value && typeof value === 'object') return Object.entries(value).map(([subKey, v]) => ({ ...v, requestId: v.requestId || subKey }));
      return [];
    }).sort((a,b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    res.json({ ok: true, deposits: list });
  } catch (e) { next(e); }
});

app.post('/api/admin/deposits/review', adminOnly, async (req, res, next) => {
  try {
    const id = cleanText(req.body.requestId || req.body.id, 180).replace(/^depositRequests\//, '');
    const decision = cleanText(req.body.decision || req.body.action, 20).toLowerCase();
    if (!id || !['approve', 'accept', 'reject'].includes(decision)) return res.status(400).json({ ok: false, message: 'Invalid request' });
    const ref = db().ref('depositRequests/' + id);
    const snap = await ref.once('value');
    const dep = snap.val();
    if (!dep || typeof dep !== 'object') return res.status(404).json({ ok: false, message: 'Deposit not found' });
    const uid = cleanText(dep.uid || dep.pid, 20), amount = validAmount(dep.amount);
    if (!/^\d{6}$/.test(uid) || !amount) return res.status(400).json({ ok: false, message: 'Deposit data invalid' });
    if (String(dep.status).toLowerCase() !== 'pending') return res.status(409).json({ ok: false, message: 'Deposit already reviewed' });
    const now = Date.now();
    const claim = await ref.transaction(cur => cur && String(cur.status).toLowerCase() === 'pending' ? { ...cur, status: 'reviewing', reviewDecision: decision, reviewStartedAt: now } : undefined);
    if (!claim.committed) return res.status(409).json({ ok: false, message: 'Deposit already being reviewed' });
    const msgRef = db().ref('messages').push();
    if (decision === 'reject') {
      await ref.update({ status: 'rejected', reviewedAt: now, reviewedBy: 'admin' });
      const message = { uid, targets: [uid], active: true, type: 'deposit', style: 'danger', text: cleanText(req.body.message || 'আপনার ডিপোজিট রিকোয়েস্ট বাতিল করা হয়েছে।', 500), createdAt: now, updatedAt: now };
      await msgRef.set(message); await db().ref('notifications/' + uid + '/' + msgRef.key).set(message);
      await db().ref('depositTrxIndex').orderByChild('requestId').equalTo(id).once('value').then(s => s.forEach(c => c.ref.update({ status: 'rejected' })));
      return res.json({ ok: true, status: 'rejected', credited: false });
    }
    const userRef = db().ref('users/' + uid);
    let balanceAfter = null;
    const credit = await userRef.transaction(user => {
      user = user || { uid, balance: 0, total_deposit: 0 };
      user.creditedDeposits = user.creditedDeposits || {};
      if (user.creditedDeposits[id]) { balanceAfter = Number(user.balance || 0); return; }
      const before = Number(user.balance || 0);
      if (!Number.isFinite(before)) return;
      balanceAfter = before + amount;
      user.balance = balanceAfter;
      user.total_deposit = Number(user.total_deposit || 0) + amount;
      user.lastDepositAt = now;
      user.creditedDeposits[id] = { amount, at: now };
      return user;
    });
    if (!credit.committed && !(credit.snapshot.val() && credit.snapshot.val().creditedDeposits && credit.snapshot.val().creditedDeposits[id])) { await ref.update({ status: 'pending', reviewDecision: null, reviewStartedAt: null }); return res.status(500).json({ ok: false, message: 'Balance credit failed' }); }
    balanceAfter = Number((credit.snapshot.val() || {}).balance || balanceAfter || 0);
    await ref.update({ status: 'approved', reviewedAt: now, reviewedBy: 'admin', balanceAfter });
    const message = { uid, targets: [uid], active: true, type: 'deposit', style: 'success', text: cleanText(req.body.message || ('আপনার ডিপোজিট সফল হয়েছে। ব্যালেন্স যোগ হয়েছে: ' + amount), 500), createdAt: now, updatedAt: now };
    await msgRef.set(message); await db().ref('notifications/' + uid + '/' + msgRef.key).set(message);
    await db().ref('transactions/' + uid + '/dep_' + id).set({ type: 'deposit', amount, status: 'approved', requestId: id, createdAt: now, balanceAfter });
    await db().ref('depositTrxIndex').orderByChild('requestId').equalTo(id).once('value').then(s => s.forEach(c => c.ref.update({ status: 'approved' })));
    return res.json({ ok: true, status: 'approved', credited: true, balanceAfter });
  } catch (e) { next(e); }
});

// One unified gateway at the service root. Query parameters select Nagad or bKash.
// The same page handles both methods: ?uid=123456&ng=500&m=nagad_send or
// ?uid=123456&bk=500&m=bkash_send.
// Never expose index.js or package.json.
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/game.html', (_req, res) => res.sendFile(path.join(__dirname, 'game.html')));
app.use((err, _req, res, _next) => {
  console.error(err && err.stack || err);
  res.status(500).json({ ok: false, message: 'Server error' });
});

app.listen(PORT, () => console.log('FX.api listening on ' + PORT));
