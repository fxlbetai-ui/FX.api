'use strict';
require('dotenv').config();
const express = require('express');
const admin = require('firebase-admin');
const path = require('path');
const crypto = require('crypto');
const app = express();
app.use((req,res,next)=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization,X-API-Key');if(req.method==='OPTIONS')return res.sendStatus(204);next();});
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({extended:true,limit:'1mb'}));
app.use(express.static(__dirname, { extensions:['html'] }));

const PORT = process.env.PORT || 3000;
const DB_URL = process.env.FIREBASE_DATABASE_URL;
const USERS_PATH = (process.env.USERS_PATH || 'users').replace(/^\/+|\/+$/g,'');
const BALANCE_FIELD = process.env.BALANCE_FIELD || 'balance';
const DEPOSITS_PATH = (process.env.DEPOSIT_REQUESTS_PATH || 'depositRequests').replace(/^\/+|\/+$/g,'');
const TRX_INDEX_PATH = (process.env.TRX_INDEX_PATH || 'depositTrxIndex').replace(/^\/+|\/+$/g,'');
const NOTIFICATIONS_PATH = (process.env.NOTIFICATIONS_PATH || 'notifications').replace(/^\/+|\/+$/g,'');
const MESSAGES_PATH = (process.env.MESSAGES_PATH || 'messages').replace(/^\/+|\/+$/g,'');
const SETTINGS_PATH = (process.env.SETTINGS_PATH || 'settings/global').replace(/^\/+|\/+$/g,'');
const RX_API_KEY = process.env.RX_API_KEY || 'RX_API';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
if (!DB_URL) throw new Error('FIREBASE_DATABASE_URL is required');
let serviceAccount;
const serviceAccountBase64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (serviceAccountBase64 || serviceAccountJson) {
  // Parse JSON first. Never turn the escaped \\n inside private_key into a real newline before JSON.parse.
  const rawServiceAccount = serviceAccountBase64
    ? Buffer.from(serviceAccountBase64.trim(), 'base64').toString('utf8')
    : serviceAccountJson.trim();
  try {
    serviceAccount = JSON.parse(rawServiceAccount);
  } catch (err) {
    throw new Error('Invalid Firebase service-account JSON. Paste the complete one-line JSON, or set FIREBASE_SERVICE_ACCOUNT_BASE64. Original error: ' + err.message);
  }
  if (typeof serviceAccount.private_key === 'string') {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
  }
  admin.initializeApp({credential:admin.credential.cert(serviceAccount),databaseURL:DB_URL});
} else {
  admin.initializeApp({credential:admin.credential.applicationDefault(),databaseURL:DB_URL});
}
const db = admin.database();
const cleanUid = v => String(v || '').trim().replace(/[.#$\[\]\/]/g,'').slice(0,160);
const num = v => { const n=Number(v); return Number.isFinite(n) && n>0 && n<=10000000 ? n : 0; };
const apiAuth = (req,res,next) => {
  const key = req.query.api_key || req.body.api_key || req.get('x-api-key');
  if (!key || key !== RX_API_KEY) return res.status(403).json({status:'error',error:true,message:'Unauthorized'});
  next();
};
const adminAuth = (req,res,next) => {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i,'');
  if (!ADMIN_TOKEN || !token || Buffer.byteLength(token)!==Buffer.byteLength(ADMIN_TOKEN) || !crypto.timingSafeEqual(Buffer.from(token),Buffer.from(ADMIN_TOKEN)))
    return res.status(401).json({ok:false,message:'Admin authentication required'});
  next();
};
async function readBalance(uid) {
  const snap=await db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`).get();
  return Number(snap.val() || 0);
}
async function changeBalance(uid, amount, direction) {
  const ref=db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`);
  const result=await ref.transaction(current=>{
    const old=Number(current || 0);
    if (!Number.isFinite(old)) return;
    if (direction==='sub' && old < amount) return;
    return direction==='add' ? old+amount : old-amount;
  });
  if (!result.committed) throw new Error('Insufficient balance or balance update failed');
  return Number(result.snapshot.val() || 0);
}

// Legacy-compatible balance API: axpi.php?action=check|add_exp_bal|sub
app.all('/axpi.php', apiAuth, async (req,res)=>{
  try {
    const action=String(req.query.action || req.body.action || '').toLowerCase();
    const uid=cleanUid(req.query.id || req.body.id);
    if (!uid) return res.status(400).json({status:'error',error:true,message:'Missing id'});
    if (action==='check') return res.json({status:'success',balance:await readBalance(uid)});
    if (action==='add_exp_bal' || action==='sub') {
      const amount=num(req.query.amount || req.body.amount);
      if (!amount) return res.status(400).json({status:'error',error:true,message:'Invalid amount'});
      const balance=await changeBalance(uid,amount,action==='add_exp_bal'?'add':'sub');
      return res.json({status:'success',balance});
    }
    return res.status(400).json({status:'error',error:true,message:'Unknown action'});
  } catch(e) { return res.status(400).json({status:'error',error:true,message:e.message}); }
});

// Legacy-compatible message feed: massage.php?api=get&uid=...
app.get('/massage.php', async (req,res)=>{
  try {
    if (req.query.api!=='get') return res.status(400).json({status:false,data:[]});
    const uid=cleanUid(req.query.uid); if(!uid) return res.json({status:false,data:[]});
    const snap=await db.ref(`${MESSAGES_PATH}/${uid}`).get();
    const value=snap.val();
    const data=Array.isArray(value)?value:(value && typeof value==='object'?Object.values(value):[]);
    return res.json({status:true,data});
  } catch(e) { return res.status(500).json({status:false,data:[]}); }
});

// The old gateway pages call this URL to refresh wallet numbers.
app.get('/api/admin/wallets', async (req,res)=>{
  try {
    const s=(await db.ref(SETTINGS_PATH).get()).val() || {};
    return res.json({wallets:{bkash:String(s.bkash_number || s.bkash || ''),nagad:String(s.nagad_number || s.nagad || '')}});
  } catch(e) { return res.status(500).json({wallets:{bkash:'',nagad:''}}); }
});

// Persist the game/user ID in the user's Firebase record without overwriting balance.
async function ensureUserRecord(uid) {
  const ref = db.ref(`${USERS_PATH}/${uid}`);
  await ref.transaction(current => {
    const user = current && typeof current === 'object' ? current : {};
    return {
      ...user,
      uid,
      createdAt: user.createdAt || admin.database.ServerValue.TIMESTAMP,
      updatedAt: admin.database.ServerValue.TIMESTAMP
    };
  });
}

async function createDeposit(body) {
  const uid = cleanUid(body.uid || body.id || body.pid);
  const method = String(body.m || body.method || '').toLowerCase().slice(0,40);
  const gateway = String(body.gateway || (body.ng !== undefined || method.startsWith('nagad') ? 'ng' : 'bk')).toLowerCase();
  const amount = num(body.amount || (gateway === 'ng' ? body.ng : body.bk));
  const trxId = String(body.trxId || body.trx_id || body.transactionId || '').trim().slice(0,120);
  const wallet = String(body.wallet || body.walletNumber || '').trim().slice(0,80);

  if (!uid || !amount || !trxId || !['bk','ng','bkash','nagad'].includes(gateway)) {
    throw new Error('ইউজার আইডি, পরিমাণ, পেমেন্ট পদ্ধতি ও TrxID সঠিকভাবে পাওয়া যায়নি।');
  }

  // Create/refresh the user node without overwriting an existing balance.
  await ensureUserRecord(uid);

  // Atomically reserve this TrxID. This does not require Firebase .indexOn.
  const trxHash = crypto.createHash('sha256').update(trxId.toLowerCase()).digest('hex');
  const trxRef = db.ref(`${TRX_INDEX_PATH}/${trxHash}`);
  const reservationId = crypto.randomBytes(18).toString('hex');

  // Check older requests created before the index was introduced.
  const oldRequests = (await db.ref(DEPOSITS_PATH).get()).val() || {};
  const oldRows = Array.isArray(oldRequests) ? oldRequests : Object.values(oldRequests);
  const legacyDuplicate = oldRows.some(row =>
    row && String(row.trxId || row.trx_id || '').trim().toLowerCase() === trxId.toLowerCase()
  );
  if (legacyDuplicate) throw new Error('এই Transaction ID আগে জমা হয়েছে।');

  const reservation = await trxRef.transaction(current => {
    if (current) return;
    return {
      reservationId,
      uid,
      trxId,
      status: 'reserved',
      createdAt: Date.now()
    };
  });
  if (!reservation.committed) throw new Error('এই Transaction ID আগে জমা হয়েছে।');

  let requestRef = null;
  try {
    const record = {
      uid,
      amount,
      gateway: gateway === 'bkash' ? 'bk' : gateway === 'nagad' ? 'ng' : gateway,
      method: method || (gateway === 'ng' ? 'nagad_send' : 'bkash_send'),
      trxId,
      wallet,
      status: 'pending',
      credited: false,
      createdAt: admin.database.ServerValue.TIMESTAMP
    };
    requestRef = db.ref(DEPOSITS_PATH).push();
    await requestRef.set(record);
    await trxRef.update({ requestId: requestRef.key, status: 'submitted' });
    return { id: requestRef.key, record };
  } catch (err) {
    const current = await trxRef.get();
    if (current.exists() && current.val().reservationId === reservationId) {
      await trxRef.remove();
    }
    if (requestRef) {
      try { await requestRef.remove(); } catch (_) {}
    }
    throw err;
  }
}
app.post('/api/deposit/submit', async (req,res)=>{
  try { const result=await createDeposit(req.body || {}); res.json({ok:true,id:result.id,message:'Deposit request submitted for review'}); }
  catch(e) { res.status(400).json({ok:false,message:e.message}); }
});
// Legacy payment form compatibility: accepts the old bk/ng/m parameter names.
app.post('/', async (req,res)=>{
  try {
    const b=req.body || {};
    if (b.deposit_action && b.deposit_action!=='submit_deposit') return res.status(404).json({ok:false,message:'Not found'});
    const method=String(b.m || b.method || '').toLowerCase();
    const gateway=String(b.gateway || (b.ng!==undefined || method.startsWith('nagad') ? 'ng' : 'bk')).toLowerCase();
    const amount=b.amount || (gateway==='ng' ? b.ng : b.bk);
    const result=await createDeposit({
      uid:b.uid || b.id, amount, method:method || (gateway==='ng'?'nagad_send':'bkash_send'),
      m:method, trxId:b.trxId || b.trx_id || b.transactionId,
      wallet:b.wallet || b.walletNumber, gateway
    });
    res.json({ok:true,id:result.id,message:'Deposit request submitted for review'});
  } catch(e) { res.status(400).json({ok:false,message:e.message}); }
});

// Admin review endpoints. Approving a request is the only deposit-credit path.
app.get('/api/admin/deposits', adminAuth, async (req,res)=>{
  try {
    const snap = await db.ref(DEPOSITS_PATH).get();
    const data = snap.val() || {};
    const requests = Object.entries(data)
      .map(([id, value]) => ({id, ...(value || {})}))
      .sort((a,b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
      .slice(0, 200);
    return res.json({ok:true, requests});
  } catch (e) {
    return res.status(500).json({ok:false,message:e.message});
  }
});
app.post('/api/admin/deposits/:id/approve', adminAuth, async (req,res)=>{
  try {
    const requestId = String(req.params.id || '').replace(/[.#$\[\]\/]/g,'');
    if (!requestId) return res.status(400).json({ok:false,message:'Invalid request ID'});
    const ref = db.ref(`${DEPOSITS_PATH}/${requestId}`);
    const snap = await ref.get();
    if (!snap.exists()) return res.status(404).json({ok:false,message:'Request not found'});
    const d = snap.val() || {};
    const approvedUid = cleanUid(d.uid);
    const approvedAmount = num(d.amount);
    if (!approvedUid || !approvedAmount) {
      return res.status(400).json({ok:false,message:'Deposit request has invalid UID or amount'});
    }
    if (d.status === 'rejected') return res.status(409).json({ok:false,message:'Rejected request cannot be approved'});
    if (d.status === 'approved' && d.credited === true) {
      return res.json({ok:true,alreadyApproved:true,balance:Number(d.balanceAfter || await readBalance(approvedUid))});
    }
    if (d.status !== 'pending' && d.status !== 'processing') {
      return res.status(409).json({ok:false,message:'Request is not pending'});
    }

    // Lock pending requests. "processing" may be retried safely after an interrupted deployment.
    if (d.status === 'pending') {
      const lock = await ref.transaction(current =>
        current && current.status === 'pending'
          ? {...current, status:'processing', reviewedAt:Date.now()}
          : undefined
      );
      if (!lock.committed) {
        const latest = (await ref.get()).val() || {};
        if (latest.status === 'approved' && latest.credited) {
          return res.json({ok:true,alreadyApproved:true,balance:Number(latest.balanceAfter || await readBalance(approvedUid))});
        }
        if (latest.status !== 'processing') {
          return res.status(409).json({ok:false,message:'Request already being reviewed'});
        }
      }
    }

    // One atomic user-node transaction makes credit idempotent even if the HTTP call is retried.
    const processedKey = requestId;
    const userRef = db.ref(`${USERS_PATH}/${approvedUid}`);
    const userResult = await userRef.transaction(current => {
      const user = current && typeof current === 'object' ? current : {};
      const processed = user.processedDeposits && typeof user.processedDeposits === 'object'
        ? {...user.processedDeposits} : {};
      if (processed[processedKey]) return user;
      const oldBalance = Number(user[BALANCE_FIELD] || 0);
      if (!Number.isFinite(oldBalance)) return;
      const newBalance = oldBalance + approvedAmount;
      processed[processedKey] = {
        amount: approvedAmount,
        balanceAfter: newBalance,
        processedAt: Date.now()
      };
      return {
        ...user,
        uid: approvedUid,
        [BALANCE_FIELD]: newBalance,
        total_deposit: Number(user.total_deposit || 0) + approvedAmount,
        processedDeposits: processed,
        updatedAt: Date.now()
      };
    });
    if (!userResult.committed) throw new Error('Could not safely update user balance');

    const userAfter = userResult.snapshot.val() || {};
    const balanceAfter = Number(
      (userAfter.processedDeposits && userAfter.processedDeposits[processedKey] &&
       userAfter.processedDeposits[processedKey].balanceAfter) ||
      userAfter[BALANCE_FIELD] || 0
    );

    await ref.update({
      status:'approved',
      credited:true,
      balanceAfter,
      reviewedAt:admin.database.ServerValue.TIMESTAMP
    });

    // Deterministic message IDs prevent duplicate "approved" messages on retries.
    const messageId = `deposit_approved_${requestId}`;
    const messageText = `আপনার ${approvedAmount} BDT ডিপোজিট সফলভাবে Approved হয়েছে। বর্তমান ব্যালেন্স: ${balanceAfter} BDT।`;
    const messageData = {
      type:'deposit_approved',
      title:'Deposit Approved',
      message:messageText,
      text:messageText,
      amount:approvedAmount,
      balanceAfter,
      requestId,
      createdAt:admin.database.ServerValue.TIMESTAMP,
      read:false
    };
    const updates = {};
    updates[`${MESSAGES_PATH}/${approvedUid}/${messageId}`] = messageData;
    updates[`${NOTIFICATIONS_PATH}/${approvedUid}/${messageId}`] = messageData;
    await db.ref().update(updates);

    return res.json({ok:true,balance:balanceAfter,credited:true,message:'Deposit approved and balance credited'});
  } catch(e) {
    console.error('Deposit approval error:', e);
    return res.status(500).json({ok:false,message:e.message || 'Approval failed'});
  }
});

app.post('/api/admin/deposits/:id/reject', adminAuth, async (req,res)=>{
  try {
    const requestId = String(req.params.id || '').replace(/[.#$\[\]\/]/g,'');
    const ref = db.ref(`${DEPOSITS_PATH}/${requestId}`);
    const snap = await ref.get();
    if (!snap.exists()) return res.status(404).json({ok:false,message:'Request not found'});
    const d = snap.val() || {};
    if (d.status !== 'pending') return res.status(409).json({ok:false,message:'Request already reviewed'});
    const rejected = await ref.transaction(current =>
      current && current.status === 'pending'
        ? {...current,status:'rejected',reviewedAt:Date.now(),reason:String(req.body.reason||'').slice(0,300)}
        : undefined
    );
    if (!rejected.committed) return res.status(409).json({ok:false,message:'Request already reviewed'});
    const uid = cleanUid(d.uid);
    if (uid) {
      const messageId = `deposit_rejected_${requestId}`;
      const messageText = `আপনার ${Number(d.amount || 0)} BDT ডিপোজিট রিকোয়েস্ট Reject করা হয়েছে। প্রয়োজনে সাপোর্টে যোগাযোগ করুন।`;
      const messageData = {
        type:'deposit_rejected',
        title:'Deposit Rejected',
        message:messageText,
        text:messageText,
        amount:Number(d.amount || 0),
        requestId,
        createdAt:admin.database.ServerValue.TIMESTAMP,
        read:false
      };
      const updates = {};
      updates[`${MESSAGES_PATH}/${uid}/${messageId}`] = messageData;
      updates[`${NOTIFICATIONS_PATH}/${uid}/${messageId}`] = messageData;
      await db.ref().update(updates);
    }
    return res.json({ok:true,message:'Deposit rejected'});
  } catch(e) {
    console.error('Deposit rejection error:',e);
    return res.status(500).json({ok:false,message:e.message || 'Rejection failed'});
  }
});

// Admin balance adjustment: every write is protected by ADMIN_TOKEN.
app.post('/api/admin/balance/add', adminAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.body.uid || req.body.id);
    const amount=num(req.body.amount);
    if(!uid || !amount) return res.status(400).json({ok:false,message:'Valid uid and amount required'});
    const balance=await changeBalance(uid,amount,'add');
    return res.json({ok:true,balance});
  } catch(e) { return res.status(400).json({ok:false,message:e.message}); }
});

// Admin message delivery to a user's messages/{uid} node.
app.post('/api/admin/messages/send', adminAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.body.uid || req.body.id);
    const message=String(req.body.message || req.body.text || '').trim().slice(0,2000);
    if(!uid || !message) return res.status(400).json({ok:false,message:'Valid uid and message required'});
    const ref=db.ref(`${MESSAGES_PATH}/${uid}`).push();
    await ref.set({message, text:message, createdAt:admin.database.ServerValue.TIMESTAMP, read:false});
    return res.json({ok:true,id:ref.key});
  } catch(e) { return res.status(400).json({ok:false,message:e.message}); }
});

// Serve the uploaded Aviator HTML through the legacy PHP-style route.
app.get('/aviator.php',(req,res)=>{
  res.sendFile(path.join(__dirname,'aviator.html'));
});

app.get('/health',(req,res)=>res.json({
  ok:true,
  service:'legacy-firebase-api',
  paths:{
    users:USERS_PATH,
    deposits:DEPOSITS_PATH,
    messages:MESSAGES_PATH,
    notifications:NOTIFICATIONS_PATH,
    settings:SETTINGS_PATH,
    trxIndex:TRX_INDEX_PATH
  }
}));
app.get('/',(req,res,next)=>{
  if(req.query.bk!==undefined || req.query.ng!==undefined || req.query.amount!==undefined) {
    const page=req.query.ng!==undefined?'N.html':'B.html'; return res.sendFile(path.join(__dirname,page));
  }
  return res.sendFile(path.join(__dirname,'B.html'));
});
app.listen(PORT,()=>console.log(`Legacy Firebase API listening on ${PORT}`));
