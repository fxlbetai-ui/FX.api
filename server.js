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
const RX_API_KEY = process.env.RX_API_KEY || 'RX_API';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || process.env.ADMIN_PASSWORD || '';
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

// Game balance mutations use the same users/<uid>/balance record as deposits/admin.
app.post('/api/game/balance', apiAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.body && req.body.uid);
    const delta=Number(req.body && req.body.delta);
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    if(!Number.isFinite(delta) || delta===0 || Math.abs(delta)>10000000) return res.status(400).json({ok:false,message:'Invalid balance change'});
    const ref=db.ref(`${USERS_PATH}/${uid}/${BALANCE_FIELD}`);
    const result=await ref.transaction(current=>{
      const old=Number(current||0);
      if(!Number.isFinite(old) || old+delta < 0) return;
      return Math.round((old+delta)*100)/100;
    });
    if(!result.committed) return res.status(409).json({ok:false,message:'Balance update rejected or insufficient balance'});
    return res.json({ok:true,uid,balance:Number(result.snapshot.val()||0)});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

// Ensure a browser UID has a user record without overwriting an existing balance.

async function writeDepositMessage(uid, requestId, amount, status) {
  const approved = status === 'approved';
  const message = approved
    ? `আপনার ${amount} টাকা ডিপোজিট Accepted হয়েছে।`
    : `আপনার ${amount} টাকা ডিপোজিট Rejected হয়েছে।`;
  // Stable key: retries update the same notice instead of creating duplicate messages.
  await db.ref(`${MESSAGES_PATH}/${uid}/deposit_${requestId}`).set({
    message, text:message, createdAt:admin.database.ServerValue.TIMESTAMP,
    read:false, type:approved?'deposit_approved':'deposit_rejected', requestId
  });
}

app.get('/api/user/balance', apiAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.query.uid);
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    const snap=await db.ref(`${USERS_PATH}/${uid}`).get();
    const user=snap.val() || {};
    return res.json({ok:true,uid,balance:Number(user[BALANCE_FIELD]||0)});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

app.get('/api/user/ensure', async (req,res)=>{
  try {
    const uid=cleanUid(req.query.uid);
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    const ref=db.ref(`${USERS_PATH}/${uid}`);
    const result=await ref.transaction(current=>current || {
      [BALANCE_FIELD]:0, total_deposit:0, totalBet:0, totalWin:0,
      status:'active', createdAt:admin.database.ServerValue.TIMESTAMP
    });
    return res.json({ok:true,uid,created:!result.committed ? false : !!result.snapshot.val()});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

// User-facing deposit status feed. It returns only requests belonging to this UID.
app.get('/api/user/deposit-status', apiAuth, async (req,res)=>{
  try {
    const uid=cleanUid(req.query.uid);
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,requests:[]});
    const snap=await db.ref(DEPOSITS_PATH).orderByChild('uid').equalTo(uid).limitToLast(30).get();
    const value=snap.val() || {};
    const requests=Object.entries(value).map(([id,v])=>({id,...v}))
      .sort((a,b)=>Number(a.createdAt||0)-Number(b.createdAt||0));
    return res.json({ok:true,requests});
  } catch(e) { return res.status(500).json({ok:false,requests:[]}); }
});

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

async function createDeposit(body) {
  const uid=cleanUid(body.uid); const amount=num(body.amount);
  const trxId=String(body.trxId || body.trx_id || '').trim().slice(0,120);
  const method=String(body.m || body.method || '').toLowerCase().slice(0,40);
  const gateway=String(body.gateway || (body.bk?'bk':body.ng?'ng':(method.startsWith('nagad')?'ng':'bk'))).toLowerCase();
  const wallet=String(body.wallet || '').trim().slice(0,80);
  if(!/^\d{8}$/.test(uid) || !amount || !trxId || !['bk','ng','bkash','nagad'].includes(gateway)) throw new Error('Missing or invalid deposit information');
  const dup=await db.ref(DEPOSITS_PATH).orderByChild('trxId').equalTo(trxId).limitToFirst(1).get();
  if(dup.exists()) throw new Error('এই Transaction ID আগে জমা হয়েছে');
  // Ensure the exact same UID has a Firebase user balance record before deposit review.
  // Existing balance/profile fields are preserved.
  await db.ref(`${USERS_PATH}/${uid}`).transaction(current => current && typeof current === 'object' ? current : {
    [BALANCE_FIELD]:0, total_deposit:0, totalBet:0, totalWin:0,
    status:'active', uid, createdAt:admin.database.ServerValue.TIMESTAMP
  });
  const record={uid,amount,gateway:gateway==='bkash'?'bk':gateway==='nagad'?'ng':gateway,method:method || (gateway==='ng'?'nagad_send':'bkash_send'),trxId,wallet,status:'pending',createdAt:admin.database.ServerValue.TIMESTAMP};
  const ref=db.ref(DEPOSITS_PATH).push(); await ref.set(record);
  return {id:ref.key,record};
}
app.post('/api/deposit/submit', async (req,res)=>{
  try { const result=await createDeposit(req.body || {}); res.json({ok:true,id:result.id,message:'Deposit request submitted for review'}); }
  catch(e) { res.status(400).json({ok:false,message:e.message}); }
});
app.post('/', async (req,res)=>{
  try {
    if(req.body.deposit_action!=='submit_deposit') return res.status(404).json({ok:false,message:'Not found'});
    const result=await createDeposit({uid:req.body.uid,amount:req.body.amount,method:req.body.method,m:req.body.method,trx_id:req.body.trx_id,wallet:req.body.wallet,gateway:String(req.body.method||'').startsWith('nagad')?'ng':'bk'});
    res.json({ok:true,id:result.id});
  } catch(e) { res.status(400).json({ok:false,message:e.message}); }
});

app.get('/api/admin/user/:uid', adminAuth, async (req,res)=>{
  try {
    const uid=String(req.params.uid||'').trim();
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    const snap=await db.ref(`${USERS_PATH}/${uid}`).get();
    if(!snap.exists()) return res.status(404).json({ok:false,message:'User not found'});
    const user=snap.val()||{};
    return res.json({ok:true,uid,balance:Number(user[BALANCE_FIELD]||0),status:user.status||'active'});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

app.get('/api/admin/user/:uid', adminAuth, async (req,res)=>{
  try {
    const uid=String(req.params.uid||'').trim();
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    const snap=await db.ref(`${USERS_PATH}/${uid}`).get();
    if(!snap.exists()) return res.status(404).json({ok:false,message:'User not found'});
    const user=snap.val()||{};
    return res.json({ok:true,uid,balance:Number(user[BALANCE_FIELD]||0),status:user.status||'active'});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

// Admin-editable bKash/Nagad receiving numbers.
app.post('/api/admin/wallets', adminAuth, async (req,res)=>{
  try {
    const body=req.body||{};
    const bkash=String(body.bkash||'').trim().replace(/\s+/g,'').slice(0,30);
    const nagad=String(body.nagad||'').trim().replace(/\s+/g,'').slice(0,30);
    await db.ref(SETTINGS_PATH).update({bkash_number:bkash,nagad_number:nagad,updatedAt:admin.database.ServerValue.TIMESTAMP});
    return res.json({ok:true,wallets:{bkash,nagad}});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

// Admin review endpoints. Approving a request is the only deposit-credit path.
app.get('/api/admin/deposits', adminAuth, async (req,res)=>{
  const snap=await db.ref(DEPOSITS_PATH).orderByChild('createdAt').limitToLast(200).get();
  const data=snap.val() || {}; res.json({ok:true,requests:Object.entries(data).map(([id,v])=>({id,...v})).reverse()});
});
app.post('/api/admin/deposits/:id/approve', adminAuth, async (req,res)=>{
  try {
    const requestId=String(req.params.id||'');
    if(!/^[A-Za-z0-9_-]+$/.test(requestId)) return res.status(400).json({ok:false,message:'Invalid request ID'});
    const ref=db.ref(`${DEPOSITS_PATH}/${requestId}`);
    const snap=await ref.get();
    if(!snap.exists()) return res.status(404).json({ok:false,message:'Request not found'});
    const d=snap.val(), uid=cleanUid(d.uid), amount=num(d.amount);
    if(!/^\d{8}$/.test(uid) || !amount) return res.status(400).json({ok:false,message:'Invalid request UID or amount'});
    if(d.status==='approved' && d.credited===true) {
      const balance=Number(d.balanceAfter||await readBalance(uid));
      await writeDepositMessage(uid,requestId,amount,'approved');
      return res.json({ok:true,alreadyApproved:true,balance,message:'Deposit already approved; balance and notice verified'});
    }
    const lock=await ref.transaction(current=>current && current.status==='pending' ? {...current,status:'processing',reviewedAt:admin.database.ServerValue.TIMESTAMP} : undefined);
    if(!lock.committed) return res.status(409).json({ok:false,message:'Request already being reviewed'});
    try {
      // Atomically add balance and record this deposit ID under the same user node.
      // Retrying after a network error cannot credit the same deposit twice.
      const userRef=db.ref(`${USERS_PATH}/${uid}`);
      const result=await userRef.transaction(current=>{
        current=current && typeof current==='object' ? current : {};
        const credited=current.creditedDeposits && typeof current.creditedDeposits==='object' ? current.creditedDeposits : {};
        if(credited[requestId]) return current;
        const old=Number(current[BALANCE_FIELD]||0);
        if(!Number.isFinite(old)) return;
        return {...current,[BALANCE_FIELD]:old+amount,creditedDeposits:{...credited,[requestId]:true},total_deposit:Number(current.total_deposit||0)+amount,lastDepositAt:admin.database.ServerValue.TIMESTAMP};
      });
      if(!result.committed || !result.snapshot.exists()) throw new Error('Balance credit transaction failed');
      const user=result.snapshot.val();
      if(!(user.creditedDeposits||{})[requestId]) throw new Error('Deposit credit marker missing');
      const balance=Number(user[BALANCE_FIELD]||0);
      await ref.update({status:'approved',credited:true,balanceAfter:balance,reviewedAt:admin.database.ServerValue.TIMESTAMP});
      // Persist a deterministic user notice; safe to retry after partial failures.
      await writeDepositMessage(uid,requestId,amount,'approved');
      return res.json({ok:true,balance,message:'Deposit approved, balance credited and notice saved'});
    } catch(err) {
      // Keep "processing" if credit may have committed; a retry checks creditedDeposits.
      const userSnap=await db.ref(`${USERS_PATH}/${uid}`).get();
      if((userSnap.val()||{}).creditedDeposits && (userSnap.val()||{}).creditedDeposits[requestId]) {
        const balance=Number((userSnap.val()||{})[BALANCE_FIELD]||0);
        await ref.update({status:'approved',credited:true,balanceAfter:balance,reviewedAt:admin.database.ServerValue.TIMESTAMP});
        await writeDepositMessage(uid,requestId,amount,'approved');
        return res.json({ok:true,balance,recovered:true,message:'Credit recovered, approved and notice saved'});
      }
      await ref.update({status:'pending'});
      throw err;
    }
  } catch(e) { res.status(400).json({ok:false,message:e.message}); }
});
app.post('/api/admin/deposits/:id/reject', adminAuth, async (req,res)=>{
  try {
    const ref=db.ref(`${DEPOSITS_PATH}/${req.params.id}`);
    const result=await ref.transaction(current=>current && current.status==='pending' ? {...current,status:'rejected',reviewedAt:admin.database.ServerValue.TIMESTAMP,reason:String((req.body||{}).reason||'').slice(0,300)} : undefined);
    if(!result.committed) return res.status(409).json({ok:false,message:'Request not found or already reviewed'});
    const d=result.snapshot.val(), uid=cleanUid(d.uid), amount=num(d.amount);
    if(uid) await writeDepositMessage(uid,req.params.id,amount,'rejected');
    return res.json({ok:true,message:'Deposit rejected; no balance was credited and notice saved'});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});

// Admin manual balance actions used by admin.html.
app.post('/api/admin/balance/:direction', adminAuth, async (req,res)=>{
  try {
    const uid=String((req.body||{}).uid||'').trim();
    const amount=num((req.body||{}).amount);
    const direction=String(req.params.direction||'').toLowerCase();
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    if(!amount) return res.status(400).json({ok:false,message:'Enter a valid amount'});
    if(!['add','sub'].includes(direction)) return res.status(400).json({ok:false,message:'Invalid balance action'});
    const balance=await changeBalance(uid,amount,direction);
    return res.json({ok:true,uid,balance});
  } catch(e) { return res.status(400).json({ok:false,message:e.message}); }
});

// Admin messages are stored at messages/<uid>, read by /massage.php?api=get&uid=...
app.post('/api/admin/messages/send', adminAuth, async (req,res)=>{
  try {
    const uid=String((req.body||{}).uid||'').trim();
    const message=String((req.body||{}).message||'').trim().slice(0,1000);
    if(!/^\d{8}$/.test(uid)) return res.status(400).json({ok:false,message:'UID must be exactly 8 digits'});
    if(!message) return res.status(400).json({ok:false,message:'Message cannot be empty'});
    const ref=db.ref(`${MESSAGES_PATH}/${uid}`).push();
    await ref.set({message,text:message,createdAt:admin.database.ServerValue.TIMESTAMP,read:false});
    return res.json({ok:true,uid,id:ref.key});
  } catch(e) { return res.status(500).json({ok:false,message:e.message}); }
});


// Serve the Admin Panel page at /admin and /admin.html
app.get(['/admin','/admin.html'], (req,res)=>res.sendFile(path.join(__dirname,'admin (1).html')));
app.get(['/B.html','/deposit/bkash'], (req,res)=>res.sendFile(path.join(__dirname,'bkash.html')));
app.get(['/N.html','/deposit/nagad'], (req,res)=>res.sendFile(path.join(__dirname,'nagad.html')));
app.get('/aviator.php',(req,res)=>res.sendFile(path.join(__dirname,'game.html')));
app.get('/health',(req,res)=>res.json({ok:true,service:'legacy-firebase-api'}));
app.get('/',(req,res,next)=>{
  if(req.query.bk!==undefined || req.query.ng!==undefined || req.query.amount!==undefined) {
    const page=req.query.ng!==undefined?'N.html':'B.html'; return res.sendFile(path.join(__dirname,page));
  }
  return res.sendFile(path.join(__dirname,'bkash.html'));
});
app.listen(PORT,()=>console.log(`Legacy Firebase API listening on ${PORT}`));
