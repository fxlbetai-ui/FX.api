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
// Serve only the intended public files. Keep server.js and environment files private.
app.use(express.static(path.join(__dirname, 'public')));

const serviceJson = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceJson || !process.env.FIREBASE_DATABASE_URL) {
  console.error('Missing FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL'); process.exit(1);
}
let serviceAccount;
try { serviceAccount = JSON.parse(serviceJson); }
catch (_) { console.error('FIREBASE_SERVICE_ACCOUNT must be valid JSON'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: process.env.FIREBASE_DATABASE_URL });
const db = admin.database();
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const RX_API_KEY = process.env.RX_API_KEY || '';
if (ADMIN_TOKEN.length < 24 || RX_API_KEY.length < 24) {
  console.error('Set ADMIN_TOKEN and RX_API_KEY to random values of at least 24 characters.'); process.exit(1);
}
const now = () => Date.now();
const validUid = v => /^\d{8}$/.test(String(v || ''));
const money = v => Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 10000000;
const safeEqual = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const fail = (res, status, message) => res.status(status).json({ ok: false, message });
function requireAdmin(req, res, next) {
  const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(token, ADMIN_TOKEN)) return fail(res, 401, 'Invalid admin token');
  next();
}
function requireClient(req, res, next) {
  if (!safeEqual(req.get('x-api-key'), RX_API_KEY)) return fail(res, 401, 'Invalid API key');
  next();
}
async function ensureUser(uid) {
  const ref = db.ref(`users/${uid}`);
  await ref.transaction(u => u || ({ balance: 0, total_deposit: 0, totalBet: 0, totalWin: 0, createdAt: now(), lastSeen: now(), lastAdjusted: now(), status: 'active', blockedReason: '' }));
  return (await ref.once('value')).val() || {};
}
const normalizeDeposit = (id, x) => ({ id, ...x });

app.get('/health', (req, res) => res.json({ ok: true, service: 'rx-unified', time: now() }));
app.get('/api/admin/wallets', async (req, res) => {
  try { const s = (await db.ref('settings/payment').once('value')).val() || {}; res.json({ ok: true, wallets: { bkash: s.bkash || '', nagad: s.nagad || '' } }); }
  catch (_) { fail(res, 500, 'Wallet settings unavailable'); }
});
app.post('/api/deposit/submit', async (req, res) => {
  try {
    const { uid, amount, method, gateway, trxId, wallet } = req.body || {};
    const amt = Number(amount), m = String(method || '').toLowerCase(), tx = String(trxId || '').trim();
    if (!validUid(uid)) return fail(res, 400, 'Invalid 8-digit UID');
    if (!money(amt)) return fail(res, 400, 'Invalid deposit amount');
    if (!['bkash', 'nagad'].includes(m)) return fail(res, 400, 'Invalid payment method');
    if (tx.length < 5 || tx.length > 80) return fail(res, 400, 'Invalid transaction ID');
    const wallets = (await db.ref('settings/payment').once('value')).val() || {};
    if (!wallets[m]) return fail(res, 400, 'This payment method is not configured');
    const expected = String(wallets[m]).replace(/\s/g, '');
    if (String(wallet || '').replace(/\s/g, '') !== expected) return fail(res, 400, 'Payment wallet changed. Reload the payment page.');
    const all = (await db.ref('depositRequests').once('value')).val() || {};
    const duplicate = Object.values(all).some(d => d && String(d.trxId || '').toLowerCase() === tx.toLowerCase() && ['pending', 'approved'].includes(String(d.status || '').toLowerCase()));
    if (duplicate) return fail(res, 409, 'This transaction ID has already been submitted');
    const id = db.ref('depositRequests').push().key;
    const record = { uid: String(uid), pid: String(uid), amount: amt, method: m, gateway: gateway || (m === 'nagad' ? 'ng' : 'bk'), trxId: tx, wallet: expected, status: 'pending', createdAt: now(), source: 'payment-page' };
    await ensureUser(String(uid));
    await db.ref(`depositRequests/${id}`).set(record);
    res.json({ ok: true, id, message: 'Deposit request submitted' });
  } catch (e) { console.error('deposit submit', e); fail(res, 500, 'Could not submit deposit request'); }
});
app.get('/api/admin/deposits', requireAdmin, async (req, res) => {
  try { const all = (await db.ref('depositRequests').once('value')).val() || {}; const requests = Object.entries(all).map(([id, x]) => normalizeDeposit(id, x)).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)); res.json({ ok: true, requests }); }
  catch (_) { fail(res, 500, 'Could not load deposits'); }
});
app.post('/api/admin/deposits/:id/:action', requireAdmin, async (req, res) => {
  const { id, action } = req.params;
  if (!/^[A-Za-z0-9_-]{5,100}$/.test(id) || !['approve', 'reject'].includes(action)) return fail(res, 400, 'Invalid request');
  try {
    let outcome = '';
    const result = await db.ref('/').transaction(root => {
      if (!root) return root;
      const d = root.depositRequests && root.depositRequests[id];
      if (!d) { outcome = 'missing'; return; }
      if (String(d.status).toLowerCase() !== 'pending') { outcome = 'processed'; return; }
      if (action === 'reject') { d.status = 'rejected'; d.reviewedAt = now(); root.depositRequests[id] = d; outcome = 'rejected'; return root; }
      const uid = String(d.uid || d.pid || ''), amount = Number(d.amount);
      if (!validUid(uid) || !money(amount)) { outcome = 'invalid'; return; }
      root.users = root.users || {};
      const u = root.users[uid] || { balance: 0, total_deposit: 0, totalBet: 0, totalWin: 0, createdAt: now(), status: 'active' };
      u.balance = (Number(u.balance) || 0) + amount; u.total_deposit = (Number(u.total_deposit) || 0) + amount; u.lastDepositAt = now(); u.lastAdjusted = now();
      root.users[uid] = u;
      root.transactions = root.transactions || {}; root.transactions[uid] = root.transactions[uid] || {};
      root.transactions[uid][`deposit_${id}`] = { type: 'deposit', amount, balance: u.balance, method: d.method || d.gateway || null, ts: now(), source: 'admin-approved', depositId: id };
      d.status = 'approved'; d.reviewedAt = now(); d.approvedBy = 'admin'; d.balanceAfter = u.balance; root.depositRequests[id] = d; outcome = 'approved'; return root;
    }, undefined, false);
    if (!result.committed && outcome === '') return fail(res, 409, 'Could not update request');
    if (outcome === 'missing') return fail(res, 404, 'Deposit request not found');
    if (outcome === 'processed') return fail(res, 409, 'Deposit request already processed');
    if (outcome === 'invalid') return fail(res, 400, 'Invalid deposit record');
    res.json({ ok: true, message: outcome === 'approved' ? 'Deposit approved and balance credited' : 'Deposit rejected' });
  } catch (e) { console.error('deposit review', e); fail(res, 500, 'Could not review deposit'); }
});
app.get('/api/user/ensure', async (req, res) => {
  const uid = String(req.query.uid || ''); if (!validUid(uid)) return fail(res, 400, 'Invalid UID');
  try { const u = await ensureUser(uid); res.json({ ok: true, uid, balance: Number(u.balance) || 0 }); } catch (_) { fail(res, 500, 'Could not create user'); }
});
app.get('/api/user/balance', requireClient, async (req, res) => {
  const uid = String(req.query.uid || ''); if (!validUid(uid)) return fail(res, 400, 'Invalid UID');
  try { const u = await ensureUser(uid); res.json({ ok: true, uid, balance: Number(u.balance) || 0 }); } catch (_) { fail(res, 500, 'Balance unavailable'); }
});
// Browser-visible API keys are not strong player authentication or anti-cheat.
app.post('/api/game/balance', requireClient, async (req, res) => {
  const uid = String(req.body?.uid || ''), delta = Number(req.body?.delta);
  if (!validUid(uid) || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000000) return fail(res, 400, 'Invalid balance change');
  try {
    let balance = 0, reason = '';
    const r = await db.ref(`users/${uid}`).transaction(u => {
      if (!u) { reason = 'User not found'; return; }
      const next = (Number(u.balance) || 0) + delta; if (next < 0) { reason = 'Insufficient balance'; return; }
      u.balance = next; u.lastSeen = now(); if (delta < 0) u.totalBet = (Number(u.totalBet) || 0) + Math.abs(delta); else u.totalWin = (Number(u.totalWin) || 0) + delta; balance = next; return u;
    }, undefined, false);
    if (!r.committed) return fail(res, 409, reason || 'Balance update conflict');
    await db.ref(`transactions/${uid}`).push({ type: delta < 0 ? 'bet' : 'game-credit', amount: Math.abs(delta), balance, ts: now(), source: 'game-api' });
    res.json({ ok: true, balance });
  } catch (e) { console.error('game balance', e); fail(res, 500, 'Balance update failed'); }
});
app.get('/api/admin/user/:uid', requireAdmin, async (req, res) => {
  const uid = String(req.params.uid); if (!validUid(uid)) return fail(res, 400, 'Invalid UID');
  try { const u = await ensureUser(uid); res.json({ ok: true, uid, balance: Number(u.balance) || 0, status: u.status || 'active', user: u }); } catch (_) { fail(res, 500, 'User unavailable'); }
});
async function adminAdjust(uid, fn) {
  let balance = 0;
  const r = await db.ref(`users/${uid}`).transaction(u => { if (!u) return; const next = fn(Number(u.balance) || 0, u); if (!Number.isFinite(next) || next < 0) return; u.balance = next; u.lastAdjusted = now(); balance = next; return u; }, undefined, false);
  return r.committed ? balance : null;
}
app.post('/api/admin/balance/:op', requireAdmin, async (req, res) => {
  const uid = String(req.body?.uid || ''), amount = Number(req.body?.amount), op = req.params.op;
  if (!validUid(uid) || !Number.isFinite(amount) || amount < 0 || amount > 100000000 || !['set', 'add', 'sub'].includes(op) || (op !== 'set' && amount === 0)) return fail(res, 400, 'Invalid UID or amount');
  try { await ensureUser(uid); const balance = await adminAdjust(uid, b => op === 'set' ? amount : op === 'add' ? b + amount : b - amount); if (balance === null) return fail(res, 409, 'Balance update rejected (insufficient balance or conflict)'); await db.ref(`transactions/${uid}`).push({ type: `admin-${op}`, amount, balance, ts: now(), source: 'admin' }); res.json({ ok: true, uid, balance }); }
  catch (_) { fail(res, 500, 'Balance update failed'); }
});
app.post('/api/admin/settings/payment', requireAdmin, async (req, res) => {
  const bkash = String(req.body?.bkash || '').trim(), nagad = String(req.body?.nagad || '').trim();
  if (bkash.length > 40 || nagad.length > 40) return fail(res, 400, 'Payment number is too long');
  try { await db.ref('settings/payment').set({ bkash, nagad, updatedAt: now() }); res.json({ ok: true }); } catch (_) { fail(res, 500, 'Could not save payment settings'); }
});
app.post('/api/admin/messages/send', requireAdmin, async (req, res) => {
  const uid = String(req.body?.uid || ''), message = String(req.body?.message || '').trim();
  if (!validUid(uid) || !message || message.length > 1500) return fail(res, 400, 'Invalid UID or message');
  try { const ref = db.ref('messages').push(); await ref.set({ targets: [uid], text: message, style: 'info', type: 'message', duration: 8000, active: true, createdAt: now(), updatedAt: now() }); res.json({ ok: true, id: ref.key }); } catch (_) { fail(res, 500, 'Could not send message'); }
});
app.use((err, req, res, next) => { console.error(err); fail(res, 400, 'Invalid request body'); });
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`RX unified backend listening on ${port}`));
