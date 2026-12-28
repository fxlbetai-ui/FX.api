# পুরোনো JavaScript-এর সঙ্গে সামঞ্জস্যপূর্ণ Firebase API

## কী কী একই রাখা হয়েছে
- পুরোনো `axpi.php?action=check&api_key=RX_API&id=UID` রুট এবং `status`, `balance` response।
- পুরোনো `add_exp_bal` এবং `sub` action।
- `massage.php?api=get&uid=UID` response `{status:true,data:[...]}`।
- ডিপোজিট URL-এর `uid`, `bk`, `ng`, `m` convention।
- `/api/admin/wallets` response `{wallets:{bkash,nagad}}`।

## Render সেটআপ
1. এই ZIP-এর সব ফাইল GitHub repository-তে upload করুন।
2. Render-এ Node Web Service তৈরি/আপডেট করে Build Command `npm install`, Start Command `npm start` দিন।
3. Environment Variables-এ `.env.example`-এর মান বসান। Firebase service account JSON পুরোটা `FIREBASE_SERVICE_ACCOUNT_JSON`-এ এক লাইনের valid JSON হিসেবে দিন; `private_key`-এর newline `\n` আকারে থাকবে। বিকল্পভাবে সম্পূর্ণ JSON Base64 করে `FIREBASE_SERVICE_ACCOUNT_BASE64`-এ দিতে পারেন। দুইটি একসঙ্গে দেবেন না। এটি কখনো browser/JavaScript বা GitHub-এ দেবেন না।
4. `ADMIN_TOKEN`-এ দীর্ঘ random secret দিন।
5. Deploy শেষে `/health` খুলে `{"ok":true,...}` দেখুন।

## Firebase ডেটা কাঠামো (ডিফল্ট)
- `users/{uid}/balance` — ব্যালেন্স। অন্য field হলে `BALANCE_FIELD` বদলান।
- `depositRequests/{pushId}` — pending deposit requests।
- `messages/{uid}/{messageId}` — message array/object; প্রতিটি item-এ `time`, `subject`, `message` রাখা যায়।
- `settings/global/bkash_number` এবং `settings/global/nagad_number` — wallet number। চাইলে `bkash`/`nagad` field-ও পড়বে।

## Admin review API
- `GET /api/admin/deposits`
- `POST /api/admin/deposits/:id/approve`
- `POST /api/admin/deposits/:id/reject` body `{ "reason": "..." }`

প্রতিটি admin request-এ `Authorization: Bearer ADMIN_TOKEN` দিতে হবে। Approve করলেই request-এর UID-এর balance-এ amount যোগ হবে; reject করলে যোগ হবে না।

## গুরুত্বপূর্ণ নিরাপত্তা সীমাবদ্ধতা
পুরোনো userscript-এ `RX_API` key browser-এর ভেতরেই আছে, তাই এটি গোপন credential নয়। পুরোনো balance `add_exp_bal/sub` call অক্ষুণ্ণ রাখতে API-তে compatibility রাখা হয়েছে, কিন্তু public client key দিয়ে balance mutation নিরাপদভাবে authenticate করা যায় না। Production-এ এই legacy mutation route-কে authenticated server session/JWT-তে নেওয়া উচিত। Deposit approval endpoint আলাদা admin token দিয়ে সুরক্ষিত।

## পুরোনো balance schema যাচাই
এই API ডিফল্টে `users/{uid}/balance` ধরে। যদি Firebase-এ balance অন্য path/field-এ থাকে, `USERS_PATH`/`BALANCE_FIELD` সঠিক করে সেট করতে হবে।


## Render deploy error: Bad control character in JSON
এই error সাধারণত private_key-এর newline JSON parse করার আগে বদলে যাওয়ার কারণে হয়। আপডেট করা `server.js` আগে JSON parse করে, তারপর private_key-এর `\\n`-কে আসল newline করে। নতুন ZIP থেকে `server.js` ও `.env.example` রিপোজিটরিতে আপডেট করুন।


## Firebase Database Index
Realtime Database Rules-এ `/depositRequests`-এর জন্য `.indexOn` এ `createdAt`, `uid`, `trxId`, `status` দিন। Index যোগ করতে গিয়ে বিদ্যমান permission rules মুছবেন না বা database public করবেন না।

## Updated UID and safe deposit credit
Admin form/API supports numeric UID with 6 to 10 digits (including legacy 6/8-digit IDs). Deposit approval credits balance and records `creditedDeposits/{requestId}` atomically under the user node, preventing duplicate credit on retry. Approval/rejection also appends a user notice under `messages/{uid}`.
