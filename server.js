import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || '';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DB_URL = process.env.FIREBASE_DATABASE_URL || '';
if (SESSION_SECRET.length < 32 || ADMIN_TOKEN.length < 32 || !DB_URL) {
  throw new Error('Set FIREBASE_DATABASE_URL, SESSION_SECRET (32+ chars), and ADMIN_TOKEN (32+ chars).');
}

let serviceAccount;
try {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
  const decoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64
    ? Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8') : raw;
  serviceAccount = JSON.parse(decoded);
} catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_BASE64 is missing/invalid.'); }
admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: DB_URL });
const db = admin.database();

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

const json = (res, status, body) => res.status(status).json(body);
const validPid = v => /^\d{8}$/.test(String(v || ''));
const money = v => Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 1000000;
const safeText = (v, max=1000) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const tokenSign = payload => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
};
const tokenVerify = token => {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [body, sig] = token.split('.'); if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest();
  let actual; try { actual = Buffer.from(sig, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
};
function userSession(req, res, next) {
  const p = tokenVerify(req.cookies.rx_session);
  if (!p || !validPid(p.pid)) return json(res, 401, { ok:false, message:'Browser session missing. Reload the page.' });
  req.pid = p.pid; next();
}
function adminOnly(req, res, next) {
  const auth = String(req.get('authorization') || '');
  const supplied = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const a = Buffer.from(supplied); const b = Buffer.from(ADMIN_TOKEN);
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return json(res, 401, {ok:false,message:'Admin authorization failed'});
  next();
}
function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin) {
    try { if (new URL(origin).host !== req.get('host')) return json(res,403,{ok:false,message:'Cross-origin request blocked'}); }
    catch { return json(res,403,{ok:false,message:'Invalid origin'}); }
  }
  next();
}
app.use('/api', sameOrigin);

app.get('/api/health', (_req,res) => res.json({ok:true,service:'rx-firebase-api'}));

// A PID is created once per browser profile; HttpOnly cookie proves the browser session.
app.post('/api/user/register', async (req,res) => {
  try {
    const existing = tokenVerify(req.cookies.rx_session);
    if (existing?.pid && validPid(existing.pid)) return res.json({ok:true,uid:existing.pid,existing:true});
    let pid = '';
    for (let i=0;i<12;i++) {
      const candidate = String(crypto.randomInt(10000000,100000000));
      const ref = db.ref(`users/${candidate}`);
      const tx = await ref.transaction(current => current === null ? {balance:0,status:'ACTIVE',createdAt:Date.now(),ledger:{}} : undefined, undefined, false);
      if (tx.committed) { pid = candidate; break; }
    }
    if (!pid) return json(res,503,{ok:false,message:'Could not allocate a user ID. Try again.'});
    const token = tokenSign({pid,exp:Date.now()+1000*60*60*24*365});
    res.cookie('rx_session',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:365*24*60*60*1000});
    return res.json({ok:true,uid:pid,existing:false});
  } catch(e) { console.error(e); return json(res,500,{ok:false,message:'User registration failed'}); }
});
app.get('/api/user/me',userSession,(req,res)=>res.json({ok:true,uid:req.pid}));
app.get('/api/user/balance',userSession,async(req,res)=>{
  try { const s=await db.ref(`users/${req.pid}`).get(); if(!s.exists()) return json(res,404,{ok:false,message:'User not found'}); return res.json({ok:true,uid:req.pid,balance:Number(s.child('balance').val()||0),status:s.child('status').val()||'ACTIVE'}); }
  catch(e){console.error(e);return json(res,500,{ok:false,message:'Balance lookup failed'});}
});
app.get('/api/user/messages',userSession,async(req,res)=>{
  try { const s=await db.ref(`users/${req.pid}/messages`).orderByChild('createdAt').limitToLast(30).get(); const messages=[]; s.forEach(x=>messages.push({id:x.key,...x.val()})); return res.json({ok:true,messages:messages.reverse()}); }
  catch(e){console.error(e);return json(res,500,{ok:false,message:'Messages unavailable'});}
});

app.get('/api/admin/wallets',async(_req,res)=>{
  try { const s=await db.ref('settings/payment').get(); return res.json({ok:true,wallets:s.val()||{bkash:'',nagad:''}}); }
  catch(e){console.error(e);return json(res,500,{ok:false,message:'Payment settings unavailable'});}
});
app.post('/api/deposit/submit',userSession,async(req,res)=>{
  try {
    const uid=safeText(req.body?.uid,8), amount=Number(req.body?.amount);
    const method=safeText(req.body?.method,10).toLowerCase();
    const gateway=safeText(req.body?.gateway,4).toLowerCase();
    const trxId=safeText(req.body?.trxId,40).toUpperCase().replace(/\s/g,'');
    if(uid!==req.pid) return json(res,403,{ok:false,message:'UID does not match this browser session'});
    if(!money(amount) || !['bkash','nagad'].includes(method) || !['bk','ng'].includes(gateway) || !trxId || !/^[A-Z0-9-]{6,40}$/.test(trxId)) return json(res,400,{ok:false,message:'Invalid deposit details'});
    if ((method==='bkash' && gateway!=='bk') || (method==='nagad' && gateway!=='ng')) return json(res,400,{ok:false,message:'Payment method mismatch'});
    const key=crypto.createHash('sha256').update(`${gateway}:${trxId}`).digest('hex');
    const indexRef=db.ref(`depositTrxIndex/${key}`);
    const indexTx=await indexRef.transaction(v=>v===null?{uid,createdAt:Date.now()}:undefined,undefined,false);
    if(!indexTx.committed) return json(res,409,{ok:false,message:'This transaction ID has already been submitted'});
    const id=db.ref('depositRequests').push().key;
    const walletSnap=await db.ref(`settings/payment/${method}`).get();
    const wallet=safeText(req.body?.wallet,32);
    await db.ref(`depositRequests/${id}`).set({uid,amount,method,gateway,trxId,wallet:walletSnap.val()||wallet,status:'pending',createdAt:Date.now()});
    return res.json({ok:true,id,message:'Deposit request submitted for admin review'});
  } catch(e){console.error(e);return json(res,500,{ok:false,message:'Could not submit deposit request'});}
});

app.get('/api/admin/deposits',adminOnly,async(_req,res)=>{
  try { const s=await db.ref('depositRequests').orderByChild('createdAt').limitToLast(300).get(); const requests=[]; s.forEach(x=>requests.push({id:x.key,...x.val()})); return res.json({ok:true,requests:requests.reverse()}); }
  catch(e){console.error(e);return json(res,500,{ok:false,message:'Deposit list unavailable'});}
});
app.post('/api/admin/deposits/:id/:action',adminOnly,async(req,res)=>{
  const {id,action}=req.params; if(!/^[A-Za-z0-9_-]{8,40}$/.test(id)||!['approve','reject'].includes(action)) return json(res,400,{ok:false,message:'Invalid request'});
  try {
    const depRef=db.ref(`depositRequests/${id}`); const snap=await depRef.get(); if(!snap.exists()) return json(res,404,{ok:false,message:'Deposit request not found'});
    const dep=snap.val(); if(dep.status!=='pending') return json(res,409,{ok:false,message:`Request is already ${dep.status}`});
    if(action==='reject') {
      const tx=await depRef.child('status').transaction(v=>v==='pending'?'rejected':undefined,undefined,false);
      if(!tx.committed) return json(res,409,{ok:false,message:'Request was already processed'});
      await depRef.child('processedAt').set(Date.now());
      return res.json({ok:true,message:'Deposit rejected'});
    }
    if(!validPid(dep.uid)||!money(dep.amount)) return json(res,400,{ok:false,message:'Invalid stored deposit record'});
    // Idempotent credit: deposit ID is recorded in the same user-node transaction as balance increment.
    const userRef=db.ref(`users/${dep.uid}`);
    const creditTx=await userRef.transaction(user=>{
      if(!user) return;
      user.ledger ||= {};
      if(user.ledger[`deposit_${id}`]) return user;
      user.balance=Number(user.balance||0)+Number(dep.amount);
      user.ledger[`deposit_${id}`]={type:'deposit',amount:Number(dep.amount),createdAt:Date.now(),requestId:id};
      return user;
    },undefined,false);
    if(!creditTx.committed) return json(res,409,{ok:false,message:'Could not safely credit this user'});
    await depRef.update({status:'approved',processedAt:Date.now(),credited:true});
    return res.json({ok:true,message:'Deposit accepted and balance credited'});
  } catch(e){console.error(e);return json(res,500,{ok:false,message:'Deposit processing failed; check ledger before retry'});}
});
app.post('/api/admin/settings/payment',adminOnly,async(req,res)=>{
  const bkash=safeText(req.body?.bkash,32),nagad=safeText(req.body?.nagad,32);
  if((bkash&&!/^01\d{9}$/.test(bkash))||(nagad&&!/^01\d{9}$/.test(nagad))) return json(res,400,{ok:false,message:'Use valid Bangladesh mobile numbers'});
  try{await db.ref('settings/payment').set({bkash,nagad,updatedAt:Date.now()});return res.json({ok:true});}catch(e){console.error(e);return json(res,500,{ok:false,message:'Could not save payment settings'});}
});
app.get('/api/admin/user/:uid',adminOnly,async(req,res)=>{
  if(!validPid(req.params.uid)) return json(res,400,{ok:false,message:'Invalid UID'});
  try{const s=await db.ref(`users/${req.params.uid}`).get();if(!s.exists())return json(res,404,{ok:false,message:'User not found'});const u=s.val();return res.json({ok:true,uid:req.params.uid,balance:Number(u.balance||0),status:u.status||'ACTIVE'});}catch(e){console.error(e);return json(res,500,{ok:false,message:'User lookup failed'});}
});
async function adminAdjust(uid,amount,kind,operationId){
  const ref=db.ref(`users/${uid}`);
  const tx=await ref.transaction(user=>{
    if(!user)return;
    user.ledger ||= {};
    if(user.ledger[operationId]) return user;
    const old=Number(user.balance||0); const next=kind==='set'?amount:kind==='add'?old+amount:old-amount;
    if(!Number.isFinite(next)||next<0)return;
    user.balance=next;user.ledger[operationId]={type:`admin_${kind}`,amount,createdAt:Date.now()};return user;
  },undefined,false);
  if(!tx.committed) throw new Error('Balance update rejected');
  return Number(tx.snapshot.child('balance').val()||0);
}
app.post('/api/admin/balance/set',adminOnly,async(req,res)=>{
  const uid=safeText(req.body?.uid,8),amount=Number(req.body?.amount);if(!validPid(uid)||!Number.isFinite(amount)||amount<0||amount>10000000)return json(res,400,{ok:false,message:'Invalid UID or amount'});
  try{const balance=await adminAdjust(uid,amount,'set',`admin_${crypto.randomUUID()}`);return res.json({ok:true,balance});}catch(e){console.error(e);return json(res,400,{ok:false,message:e.message});}
});
for(const kind of ['add','sub']) app.post(`/api/admin/balance/${kind}`,adminOnly,async(req,res)=>{
  const uid=safeText(req.body?.uid,8),amount=Number(req.body?.amount);if(!validPid(uid)||!money(amount))return json(res,400,{ok:false,message:'Invalid UID or amount'});
  try{const balance=await adminAdjust(uid,amount,kind,`admin_${crypto.randomUUID()}`);return res.json({ok:true,balance});}catch(e){console.error(e);return json(res,400,{ok:false,message:e.message});}
});
app.post('/api/admin/messages/send',adminOnly,async(req,res)=>{
  const uid=safeText(req.body?.uid,8),message=safeText(req.body?.message,1000);if(!validPid(uid)||!message)return json(res,400,{ok:false,message:'UID and message are required'});
  try{const ref=db.ref(`users/${uid}/messages`).push();await ref.set({message,createdAt:Date.now(),read:false});return res.json({ok:true,id:ref.key});}catch(e){console.error(e);return json(res,500,{ok:false,message:'Message could not be sent'});}
});
app.post('/api/user/messages/:id/read',userSession,async(req,res)=>{
  const id=req.params.id;if(!/^[A-Za-z0-9_-]{8,40}$/.test(id))return json(res,400,{ok:false,message:'Invalid message ID'});
  try{const ref=db.ref(`users/${req.pid}/messages/${id}`);const s=await ref.get();if(!s.exists())return json(res,404,{ok:false,message:'Message not found'});await ref.update({read:true});return res.json({ok:true});}catch(e){console.error(e);return json(res,500,{ok:false,message:'Could not update message'});}
});

app.get('*',(req,res,next)=>{ if(req.path.startsWith('/api/')) return next(); res.sendFile(path.join(__dirname,'public','admin.html')); });
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({ok:false,message:'Internal server error'});});
app.listen(PORT,()=>console.log(`RX Firebase API listening on ${PORT}`));
