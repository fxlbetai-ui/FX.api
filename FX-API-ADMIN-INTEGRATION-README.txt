FX.api — Admin Panel + Firebase API integration

Keep the existing Render service and domain:
https://fx-api-z4ht.onrender.com
Payment page: https://fx-api-z4ht.onrender.com/
Game page: https://fx-api-z4ht.onrender.com/game.html
Admin panel: https://fx-api-z4ht.onrender.com/admin.html

UPLOAD / REPLACE THESE FILES IN THE ROOT OF THE EXISTING GitHub repository:
- index.js (replace existing)
- package.json (replace existing)
- admin.html (add/replace)

KEEP your existing index.html and game.html. This package intentionally does not replace them.
Do not delete N.html or B.html unless you have confirmed nothing else uses them.

RENDER SETTINGS:
Build Command: npm install
Start Command: npm start
Root Directory: blank (repository root)

REQUIRED Render Environment Variables:
- FIREBASE_DATABASE_URL
- FIREBASE_SERVICE_ACCOUNT_JSON (full service-account JSON string)
- ADMIN_PASSWORD
- ADMIN_TOKEN (recommended; use a long random secret token)

Keep any existing environment variables. Do not paste secrets into GitHub or chat.
The Firebase service account must belong to the same Firebase project as FIREBASE_DATABASE_URL.

API CONTRACT implemented for admin.html:
POST /api/admin/login {password} -> {ok, token}
GET  /api/admin/deposits?status=pending|all -> {ok, deposits:[]}
POST /api/admin/deposits/review {requestId,id,uid,decision,action,message}
GET  /api/admin/users/:uid -> {ok,uid,balance,user}
POST /api/admin/users/:uid/balance {amount,action,operation,message,reason}
POST /api/admin/messages {uid,title,message,text,active,type}
GET  /api/admin/wallets -> {ok,wallets:{nagad,bkash}}
GET  /api/health

Payment fallback:
POST / (multipart FormData from the existing payment HTML) and POST /api/deposits
Fields: uid, amount, method/card, trx_id, wallet.
Deposit requests are saved under /depositRequests/{requestId}; duplicate TrxIDs are indexed at /depositTrxIndex/{sha256}.

Firebase paths used:
users/{uid}/balance
users/{uid}/creditedDeposits/{requestId}
depositRequests/{requestId}
transactions/{uid}/{transactionId}
balanceAdjustments/{uid}/{adjustmentId}
notifications/{uid}/{messageId}
messages/{uid}/{messageId}
adminMessages/{uid}/{messageId}

SECURITY:
Keep Realtime Database rules .read=false and .write=false. Firebase Admin SDK on Render uses the service account to write securely. Never put the service account or ADMIN_TOKEN in HTML/JavaScript.

ACCEPT adds balance once using users/{uid}/creditedDeposits/{requestId}; REJECT does not add balance. Both create user messages. Balance deductions cannot take a balance below zero.

IMPORTANT LIMITATION:
This backend provides the Admin API and writes notification/message records with popup:true. The user's game/client UI must read one of notifications/{uid}, messages/{uid}, or adminMessages/{uid} and render active unread messages as popups. If the current user client does not read these paths, the database message is stored but no on-screen popup can appear until that client listener is connected.

Before real-money use, deploy and test with a low-value controlled test request. Confirm the user app displays the message and that the admin sees the matching UID/amount/TrxID. Manual review is not automatic proof of payment; verify the payment in the provider account before Accept.
