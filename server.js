'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('node:crypto');
const admin = require('firebase-admin');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '32kb' }));

const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
app.use(cors({ origin(origin, cb) {
  if (!origin || origins.includes(origin)) return cb(null, true);
  return cb(new Error('Origin not allowed'));
}, methods: ['GET', 'POST'], allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'] }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

function initFirebase() {
  if (admin.apps.length) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is missing');
  const serviceAccount = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: process.env.FIREBASE_DATABASE_URL });
}
initFirebase();
const db = admin.database();
const auth = admin.auth();
const adminUids = new Set((process.env.ADMIN_UIDS || '').split(',').map(x => x.trim()).filter(Boolean));

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const cleanPid = value => /^\d{8}$/.test(String(value || '')) ? String(value) : null;
const cleanAmount = value => Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 10000000 ? Number(value) : null;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Firebase ID token required');
    req.user = await auth.verifyIdToken(header.slice(7), true);
    req.pid = cleanPid(req.user.pid);
    if (!req.pid) throw new HttpError(403, 'This Firebase account is not linked to a legacy PID');
    next();
  } catch (e) { next(e instanceof HttpError ? e : new HttpError(401, 'Invalid or expired Firebase ID token')); }
}
function requireAdmin(req, _res, next) {
  if (!adminUids.has(req.user.uid) && req.user.admin !== true) return next(new HttpError(403, 'Admin permission required'));
  next();
}
async function getUser(pid) {
  const snap = await db.ref(`users/${pid}`).get();
  if (!snap.exists()) throw new HttpError(404, 'Legacy user record not found');
  return snap.val();
}

app.get('/health', (_req, res) => res.json({ ok: true, service: 'rx-render-api' }));

app.get('/api/me', requireAuth, asyncRoute(async (req, res) => {
  const user = await getUser(req.pid);
  res.json({ pid: req.pid, balance: Number(user.balance) || 0, status: user.status || 'active', total_deposit: Number(user.total_deposit) || 0 });
}));

// Link an existing 8-digit PID to an already-created Firebase Auth account.
// Call only as an administrator. Existing users/{PID} data is never overwritten.
app.post('/api/admin/link-legacy', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const uid = String(req.body.uid || '').trim();
  const pid = cleanPid(req.body.pid);
  if (!uid || !pid) throw new HttpError(400, 'Valid uid and 8-digit pid are required');
  await getUser(pid);
  const target = await auth.getUser(uid);
  await auth.setCustomUserClaims(uid, { ...(target.customClaims || {}), pid });
  res.json({ ok: true, uid, pid, message: 'PID linked; user must sign in again to receive a fresh ID token.' });
}));

// Atomic balance update on the existing users/{PID} record.
app.post('/api/game/commit', requireAuth, asyncRoute(async (req, res) => {
  const delta = Number(req.body.delta);
  const type = String(req.body.type || '');
  const key = String(req.get('Idempotency-Key') || req.body.idempotencyKey || '').trim();
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000000) throw new HttpError(400, 'Invalid balance delta');
  if (!['bet', 'cashout', 'refund'].includes(type)) throw new HttpError(400, 'Unsupported game transaction type');
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(key)) throw new HttpError(400, 'A unique Idempotency-Key (12-100 chars) is required');
  if (type === 'bet' && delta >= 0) throw new HttpError(400, 'Bet delta must be negative');
  if (type !== 'bet' && delta <= 0) throw new HttpError(400, 'Cashout/refund delta must be positive');

  const logRef = db.ref(`transactions/${req.pid}/${key}`);
  const existing = await logRef.get();
  if (existing.exists() && existing.val().status === 'done') return res.json({ ok: true, replay: true, balance: existing.val().balance });
  if (!existing.exists()) {
    const reservation = await logRef.transaction(current => current ? undefined : { status: 'processing', type, amount: Math.abs(delta), createdAt: Date.now() });
    if (!reservation.committed) throw new HttpError(409, 'Transaction already exists');
  } else if (existing.val().type !== type || Number(existing.val().amount) !== Math.abs(delta)) {
    throw new HttpError(409, 'Idempotency key was used for a different transaction');
  }

  const userRef = db.ref(`users/${req.pid}`);
  const result = await userRef.transaction(user => {
    if (!user || user.status === 'blocked') return;
    const processed = user.processedGameTransactions || {};
    if (processed[key]) return user;
    const current = Number(user.balance) || 0;
    const next = current + delta;
    if (!Number.isFinite(next) || next < 0) return;
    const now = Date.now();
    const updated = { ...user, balance: next, lastSeen: now, processedGameTransactions: { ...processed, [key]: true } };
    if (type === 'bet') { updated.totalBet = (Number(user.totalBet) || 0) + Math.abs(delta); updated.lastBetAt = now; }
    if (type === 'cashout') { updated.totalWin = (Number(user.totalWin) || 0) + delta; updated.lastWinAt = now; }
    return updated;
  }, undefined, false);
  if (!result.committed) throw new HttpError(409, 'Balance update rejected (blocked user or insufficient balance)');
  const balance = Number(result.snapshot.val().balance) || 0;
  await logRef.update({ status: 'done', balance, ts: Date.now(), source: 'render-api' });
  res.json({ ok: true, balance });
}));

app.post('/api/deposits/request', requireAuth, asyncRoute(async (req, res) => {
  const amount = cleanAmount(req.body.amount);
  const method = String(req.body.method || '').toLowerCase();
  const trxId = String(req.body.trxId || '').trim().replace(/\s+/g, '').slice(0, 100);
  if (!amount || !['bkash', 'nagad'].includes(method) || trxId.length < 5) throw new HttpError(400, 'Valid amount, payment method and TrxID are required');
  const duplicateKey = hash(`${method}:${trxId.toUpperCase()}`);
  const duplicateRef = db.ref(`depositTrxIndex/${duplicateKey}`);
  const reserve = await duplicateRef.transaction(current => current || { pid: req.pid, createdAt: Date.now() });
  if (!reserve.committed) throw new HttpError(409, 'This payment TrxID has already been submitted');
  const requestId = `dp_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
  const record = { requestId, uid: req.pid, pid: req.pid, amount, method, trxId, status: 'pending', createdAt: Date.now(), source: 'render-api' };
  try {
    await db.ref(`depositRequests/${requestId}`).set(record);
    await duplicateRef.update({ requestId });
  } catch (e) { await duplicateRef.remove(); throw e; }
  res.status(201).json({ ok: true, requestId, status: 'pending' });
}));

app.get('/api/deposits/mine', requireAuth, asyncRoute(async (req, res) => {
  const snap = await db.ref('depositRequests').orderByChild('pid').equalTo(req.pid).limitToLast(50).get();
  const items = snap.exists() ? Object.values(snap.val()).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)) : [];
  res.json({ requests: items });
}));

// Admin must verify the payment in the provider's merchant account before approval.
// Admin inbox: list the latest deposit requests for the admin panel.
app.get('/api/admin/deposits', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const snap = await db.ref('depositRequests').limitToLast(200).get();
  const items = snap.exists() ? Object.entries(snap.val()).map(([id, value]) => ({ requestId: id, ...value })).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)) : [];
  res.json({ requests: items });
}));

// Send a notice using the exact `messages/{id}` shape read by the existing game client.
app.post('/api/admin/messages', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const message = String(req.body.text || '').trim().slice(0, 1000);
  if (!message) throw new HttpError(400, 'Message text is required');
  let targets = req.body.targets;
  if (targets === undefined || targets === 'all') targets = 'all';
  else {
    const list = Array.isArray(targets) ? targets : [targets];
    const clean = [...new Set(list.map(cleanPid).filter(Boolean))];
    if (!clean.length || clean.length > 500) throw new HttpError(400, 'Targets must be "all" or one/more valid 8-digit PIDs');
    targets = clean;
  }
  const styles = ['info', 'success', 'warn', 'danger', 'announce'];
  const style = styles.includes(req.body.style) ? req.body.style : 'info';
  const duration = Math.max(2000, Math.min(30000, Number(req.body.duration) || 6000));
  const id = `msg_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
  const now = Date.now();
  const record = { text: message, targets, active: true, style, duration, type: 'message', createdAt: now, updatedAt: now, createdBy: req.user.uid };
  await db.ref(`messages/${id}`).set(record);
  res.status(201).json({ ok: true, id, message: 'Message published' });
}));

app.post('/api/admin/deposits/:requestId/approve', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const id = String(req.params.requestId || '');
  if (!/^dp_[a-z0-9_]+$/i.test(id)) throw new HttpError(400, 'Invalid request ID');
  const ref = db.ref(`depositRequests/${id}`);
  const snap = await ref.get();
  if (!snap.exists()) throw new HttpError(404, 'Deposit request not found');
  const request = snap.val();
  if (!['pending', 'processing'].includes(request.status)) throw new HttpError(409, `Request is ${request.status}`);
  const pid = cleanPid(request.pid);
  const amount = cleanAmount(request.amount);
  if (!pid || !amount) throw new HttpError(400, 'Deposit record is invalid');
  const lock = await ref.transaction(current => current && ['pending', 'processing'].includes(current.status) ? { ...current, status: 'processing' } : undefined);
  if (!lock.committed) throw new HttpError(409, 'Request is already finalized');
  try {
    const userRef = db.ref(`users/${pid}`);
    const credit = await userRef.transaction(user => {
      if (!user || user.status === 'blocked') return;
      const processed = user.processedDeposits || {};
      if (processed[id]) return user;
      const balance = (Number(user.balance) || 0) + amount;
      if (!Number.isFinite(balance)) return;
      return { ...user, balance, total_deposit: (Number(user.total_deposit) || 0) + amount, lastAdjusted: Date.now(), lastDepositAt: Date.now(), processedDeposits: { ...processed, [id]: true } };
    }, undefined, false);
    if (!credit.committed) throw new HttpError(409, 'User balance could not be credited');
    const balance = Number(credit.snapshot.val().balance) || 0;
    await db.ref(`transactions/${pid}/dep_${id}`).set({ type: 'deposit', amount, balance, method: request.method, trxId: request.trxId, ts: Date.now(), source: 'admin-approved', adminUid: req.user.uid });
    await ref.update({ status: 'approved', approvedAt: Date.now(), approvedBy: req.user.uid, balanceAfter: balance });
    res.json({ ok: true, pid, amount, balance });
  } catch (e) {
    await ref.update({ status: 'pending', approvalError: String(e.message || e) });
    throw e;
  }
}));

app.post('/api/admin/deposits/:requestId/reject', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const ref = db.ref(`depositRequests/${req.params.requestId}`);
  const result = await ref.transaction(current => current && current.status === 'pending' ? { ...current, status: 'rejected', rejectedAt: Date.now(), rejectedBy: req.user.uid, rejectReason: String(req.body.reason || '').slice(0, 250) } : undefined);
  if (!result.committed) throw new HttpError(409, 'Request not found or no longer pending');
  res.json({ ok: true, status: 'rejected' });
}));

app.post('/api/admin/balance-adjust', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const pid = cleanPid(req.body.pid), amount = Number(req.body.amount), reason = String(req.body.reason || '').trim().slice(0, 250);
  if (!pid || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 10000000 || !reason) throw new HttpError(400, 'Valid pid, non-zero amount and reason are required');
  const ref = db.ref(`users/${pid}`);
  const result = await ref.transaction(user => {
    if (!user || (Number(user.balance) || 0) + amount < 0) return;
    return { ...user, balance: (Number(user.balance) || 0) + amount, lastAdjusted: Date.now() };
  }, undefined, false);
  if (!result.committed) throw new HttpError(409, 'Balance adjustment rejected');
  const balance = Number(result.snapshot.val().balance) || 0;
  await db.ref(`transactions/${pid}/admin_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).set({ type: 'admin_adjustment', amount: Math.abs(amount), delta: amount, balance, reason, ts: Date.now(), adminUid: req.user.uid });
  res.json({ ok: true, pid, balance });
}));

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});

const port = Number(process.env.PORT || 10000);
app.listen(port, () => console.log(`RX API listening on ${port}`));
