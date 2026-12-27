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
const MESSAGES_PATH = (process.env.MESSAGES_PATH || 'messages').replace(/^\/+|\/+$/g,'');
const SETTINGS_PATH = (process.env.SETTINGS_PATH || 'settings/global').replace(/^\/+|\/+$/g,'');
const UID_MAP_PATH = (process.env.UID_MAP_PATH || 'browserUidMap').replace(/^\/+|\/+$/g,'');
const UID_REGISTRY_PATH = (process.env.UID_REGISTRY_PATH || 'uidRegistry').replace(/^\/+|\/+$/g,'');
const NOTIFICATIONS_PATH = (process.env.NOTIFICATIONS_PATH || 'notifications').replace(/^\/+|\/+$/g,'');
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


// Stable six-digit UID per browser installation. The browser stores only a random
// installation key; Firebase maps that key to a server-allocated unique UID.
async function getOrCreateBrowserUid(installKey) {
  const key = String(installKey || '').trim();
  if (!/^[a-f0-9-]{32,64}$/i.test(key)) throw new Error('Invalid browser installation key');
  const installHash = crypto.createHash('sha256').update(key).digest('hex');
  const mapRef = db.ref(`${UID_MAP_PATH}/${installHash}`);
  const existing = await mapRef.get();
  if (existing.exists() && /^\d{6}$/.test(String(existing.val().uid || ''))) {
    const uid = String(existing.val().uid);
    await ensureUserRecord(uid);
    return uid;
  }

  for (let attempt=0; attempt<30; attempt++) {
    const uid = String(crypto.randomInt(100000, 1000000));
    const registryRef = db.ref(`${UID_REGISTRY_PATH}/${uid}`);
    const reservation = await registryRef.transaction(current => current ? undefined : {
      installHash, createdAt: admin.database.ServerValue.TIMESTAMP
    });
    if (!reservation.committed) continue;

    const mapResult = await mapRef.transaction(current => current || {
      uid, createdAt: admin.database.ServerValue.TIMESTAMP
    });
    const finalUid = String((mapResult.snapshot.val() || {}).uid || uid);
    if (finalUid !== uid) {
      // A concurrent request for this browser won; release our unused UID.
      await registryRef.remove();
      await ensureUserRecord(finalUid);
      return finalUid;
    }
    await ensureUserRecord(uid);
    return uid;
  }
  throw new Error('Could not allocate a unique six-digit UID. Please retry.');
}

app.post('/api/uid/claim', async (req,res) => {
  try {
    const uid = await getOrCreateBrowserUid(req.body && req.body.installKey);
    return res.json({ok:true,uid});
  } catch(e) {
    return res.status(400).json({ok:false,message:e.message});
  }
});

async function createDeposit(body) {
  let uid = cleanUid(body.uid || body.id || body.pid);
  if (!uid && body.installKey) uid = await getOrCreateBrowserUid(body.installKey);
  const method=String(body.m || body.method || '').toLowerCase().slice(0,40);
  const gateway=String(body.gateway || (body.ng!==undefined || method.startsWith('nagad') ? 'ng' : 'bk')).toLowerCase();
  const amount=num(body.amount || (gateway==='ng' ? body.ng : body.bk));
  const trxId=String(body.trxId || body.trx_id || body.transactionId || '').trim().slice(0,120);
  const wallet=String(body.wallet || body.walletNumber || '').trim().slice(0,80);
  if(!uid || !/^\d{6}$/.test(uid) || !amount || !trxId || !['bk','ng','bkash','nagad'].includes(gateway))
    throw new Error('৬ ডিজিটের UID, পরিমাণ, পেমেন্ট পদ্ধতি ও TrxID সঠিকভাবে পাওয়া যায়নি।');
  await ensureUserRecord(uid);
  const allRequests=(await db.ref(DEPOSITS_PATH).get()).val() || {};
  const rows=Array.isArray(allRequests)?allRequests:Object.values(allRequests);
  const duplicate=rows.some(row=>row && String(row.trxId||row.trx_id||'').trim().toLowerCase()===trxId.toLowerCase());
  if(duplicate) throw new Error('এই Transaction ID আগে জমা হয়েছে');
  const record={uid,amount,gateway:gateway==='bkash'?'bk':gateway==='nagad'?'ng':gateway,method:method || (gateway==='ng'?'nagad_send':'bkash_send'),trxId,wallet,status:'pending',credited:false,createdAt:admin.database.ServerValue.TIMESTAMP};
  const ref=db.ref(DEPOSITS_PATH).push(); await ref.set(record);
  return {id:ref.key,record};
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
    const snap=await db.ref(DEPOSITS_PATH).get();
    const data=snap.val() || {};
    const requests=Object.entries(data).map(([id,v])=>({id,...(v||{})}))
      .sort((x,y)=>Number(y.createdAt||0)-Number(x.createdAt||0)).slice(0,300);
    return res.json({ok:true,requests});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

app.post('/api/admin/deposits/:id/approve', adminAuth, async (req,res)=>{
  try {
    const id=String(req.params.id||'').replace(/[.#$\/\[\]]/g,'');
    const ref=db.ref(`${DEPOSITS_PATH}/${id}`);
    const snap=await ref.get();
    if(!snap.exists()) return res.status(404).json({ok:false,message:'Request not found'});
    const d=snap.val()||{};
    const uid=cleanUid(d.uid), amount=num(d.amount);
    if(!/^\\d{6}$/.test(uid)||!amount) return res.status(400).json({ok:false,message:'Invalid six-digit UID or amount'});
    if(d.status==='approved' && d.credited) return res.json({ok:true,alreadyApproved:true,balance:Number(d.balanceAfter||await readBalance(uid))});
    if(d.status!=='pending' && d.status!=='processing') return res.status(409).json({ok:false,message:'Request already reviewed'});
    if(d.status==='pending') {
      const lock=await ref.transaction(cur=>cur&&cur.status==='pending'?{...cur,status:'processing'}:undefined);
      if(!lock.committed) return res.status(409).json({ok:false,message:'Request already being reviewed'});
    }

    const userRef=db.ref(`${USERS_PATH}/${uid}`);
    const userTxn=await userRef.transaction(cur=>{
      const user=cur&&typeof cur==='object'?cur:{};
      const processed=user.processedDeposits&&typeof user.processedDeposits==='object'?{...user.processedDeposits}:{};
      if(processed[id]) return user;
      const old=Number(user[BALANCE_FIELD]||0);
      if(!Number.isFinite(old)) return;
      const next=old+amount;
      processed[id]={amount,balanceAfter:next,processedAt:Date.now()};
      return {...user,uid,[BALANCE_FIELD]:next,total_deposit:Number(user.total_deposit||0)+amount,processedDeposits:processed};
    });
    if(!userTxn.committed) throw new Error('Balance transaction failed');
    const user=userTxn.snapshot.val()||{};
    const balance=Number(user.processedDeposits?.[id]?.balanceAfter ?? user[BALANCE_FIELD] ?? 0);
    await ref.update({status:'approved',credited:true,balanceAfter:balance,reviewedAt:admin.database.ServerValue.TIMESTAMP});
    const msgId='deposit_approved_'+id;
    const message=`আপনার ${amount} BDT ডিপোজিট সফলভাবে Approved হয়েছে। বর্তমান ব্যালেন্স: ${balance} BDT।`;
    const payload={type:'deposit_approved',title:'Deposit Approved',message,text:message,amount,balanceAfter:balance,requestId:id,createdAt:admin.database.ServerValue.TIMESTAMP,read:false};
    const updates={};
    updates[`${MESSAGES_PATH}/${uid}/${msgId}`]=payload;
    updates[`${NOTIFICATIONS_PATH}/${uid}/${msgId}`]=payload;
    await db.ref().update(updates);
    return res.json({ok:true,uid,balance,credited:true});
  } catch(e) {
    console.error('approve error',e);
    return res.status(500).json({ok:false,message:e.message});
  }
});

app.post('/api/admin/deposits/:id/reject', adminAuth, async (req,res)=>{
  try {
    const id=String(req.params.id||'').replace(/[.#$\/\[\]]/g,'');
    const ref=db.ref(`${DEPOSITS_PATH}/${id}`);
    const snap=await ref.get();
    if(!snap.exists()) return res.status(404).json({ok:false,message:'Request not found'});
    const d=snap.val()||{};
    if(d.status!=='pending') return res.status(409).json({ok:false,message:'Request already reviewed'});
    const result=await ref.transaction(cur=>cur&&cur.status==='pending'?{...cur,status:'rejected',reviewedAt:admin.database.ServerValue.TIMESTAMP,reason:String(req.body.reason||'').slice(0,300)}:undefined);
    if(!result.committed) return res.status(409).json({ok:false,message:'Request already reviewed'});
    const uid=cleanUid(d.uid);
    if(/^\\d{6}$/.test(uid)) {
      const msgId='deposit_rejected_'+id;
      const message=`আপনার ${Number(d.amount||0)} BDT ডিপোজিট রিকোয়েস্ট Reject করা হয়েছে।`;
      const payload={type:'deposit_rejected',title:'Deposit Rejected',message,text:message,amount:Number(d.amount||0),requestId:id,createdAt:admin.database.ServerValue.TIMESTAMP,read:false};
      const updates={};
      updates[`${MESSAGES_PATH}/${uid}/${msgId}`]=payload;
      updates[`${NOTIFICATIONS_PATH}/${uid}/${msgId}`]=payload;
      await db.ref().update(updates);
    }
    return res.json({ok:true});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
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

app.post('/api/admin/balance/sub', adminAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.body.uid||req.body.id), amount=num(req.body.amount);
    if(!uid||!amount) return res.status(400).json({ok:false,message:'Valid UID and amount required'});
    const balance=await changeBalance(uid,amount,'sub');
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

app.get('/admin',(req,res)=>res.sendFile(path.join(__dirname,'admin.html')));
app.get('/health',(req,res)=>res.json({ok:true,service:'legacy-firebase-api',uidLength:6}));
app.get('/',(req,res,next)=>{
  if(req.query.bk!==undefined || req.query.ng!==undefined || req.query.amount!==undefined) {
    const page=req.query.ng!==undefined?'N.html':'B.html'; return res.sendFile(path.join(__dirname,page));
  }
  return res.sendFile(path.join(__dirname,'B.html'));
});
app.listen(PORT,()=>console.log(`Legacy Firebase API listening on ${PORT}`));
