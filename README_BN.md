# FX Browser UID — একীভূত ৮ ডিজিট UID সিস্টেম

## এই প্যাকেজে
- `server.js` — Firebase API ও নতুন UID user ensure route
- `package.json`, `env.example.txt`, `README_BN.md`
- `userscript.js`, `aviator.html`, `B (1).html`, `N (1).html`, `admin (1).html`

## UID নিয়ম
1. Browser-এ `localStorage.fx_browser_uid` বৈধ ৮ ডিজিট হলে সেটিই ব্যবহার হবে।
2. না থাকলে client একটি নতুন ৮ ডিজিট UID তৈরি করে একই browser origin-এর localStorage-এ রাখে।
3. Game/userscript এবং payment submit একই stored UID ব্যবহার করার জন্য client আপডেট করা হয়েছে।
4. Server `/api/user/ensure?uid=12345678`-এ শুধু ওই UID-র user record অনুপস্থিত থাকলে নতুন record তৈরি করে। আগে থেকে থাকা UID-র balance বা data overwrite করে না।
5. Server deposit submit, balance legacy API এবং admin balance/message endpoint-এ ৮ ডিজিট UID যাচাই করে।
6. নতুন UID-এর জন্য পুরোনো UID-র data copy/merge করা হয় না।

## Render deploy
1. এই ZIP-এর সব ফাইল একই repository/root directory-তে upload করুন।
2. Render Build Command: `npm install`
3. Render Start Command: `npm start`
4. Environment Variables `env.example.txt` থেকে সেট করুন।
5. Firebase service account-এর সম্পূর্ণ JSON বা Base64 value Render secret environment-এ দিন; browser বা GitHub-এ দেবেন না।
6. Deploy-এর পর `/health` এবং `/api/user/ensure?uid=12345678` পরীক্ষা করুন (দ্বিতীয় URL test করলে Firebase-এ test user তৈরি হবে)।

## Firebase data path
- `users/{uid}` — user record; `balance` default 0
- `depositRequests/{pushId}` — deposit requests
- `messages/{uid}/{messageId}` — user messages

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- LocalStorage origin-specific: game page ও payment page আলাদা origin/domain-এ থাকলে তারা স্বয়ংক্রিয়ভাবে একই LocalStorage share করে না। উভয় পেজ একই origin-এ host করুন, অথবা trusted parent থেকে secure `postMessage` UID handoff implement করুন।
- ৮ ডিজিট UID হলো browser identifier, authentication নয়। কেউ request body/query পরিবর্তন করে অন্য UID পাঠাতে পারে। Production-grade identity protection-এর জন্য Firebase Authentication/session token দরকার।
- Browser storage clear করলে নতুন UID হবে; server পুরোনো UID মুছে ফেলবে না। নতুন UID আলাদা `users/{uid}` record তৈরি করবে, তবে ৮ ডিজিট random UID collision একেবারে অসম্ভব নয়।
- Existing ৬ ডিজিট user records স্বয়ংক্রিয়ভাবে migrate/merge করা হয়নি। নতুন ৮ ডিজিট নিয়মে সেগুলো admin interface দিয়ে সরাসরি পরিচালনা করা যাবে না; migration দরকার হলে আলাদা পরিকল্পনা করতে হবে।
- Public `RX_API` key গোপন credential নয়। Legacy `add_exp_bal/sub` endpoint-এ client-side key থাকার কারণে তা production-এ নিরাপদ authorization নয়। Balance mutation-কে authenticated server session/JWT-তে নেওয়া উচিত.

