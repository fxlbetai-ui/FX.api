# RX Unified Backend

এই প্যাকেজে আপনার আপলোড করা মূল ফাইলগুলো রাখা হয়েছে এবং একই Firebase Realtime Database-এ deposit, admin, game balance ও message flow চালানোর জন্য নতুন Node.js backend যোগ করা হয়েছে।

## ফোল্ডার

- `server.js` — নতুন Express + Firebase Admin backend
- `public/main.js` — আপনার আগের main userscript (মূল ফাইলের নাম `all okay (1) (1).js` ছিল)
- `public/game.html` — আপনার game page; backend origin ও API key placeholder আপডেট করা
- `public/nagad.html`, `public/bkash.html` — payment pages; API একই host-এ যায়
- `public/admin.html` — admin page
- `public/userscript.js` — আপনার অতিরিক্ত userscript, অপরিবর্তিত

## Backend deploy

1. Node.js 20+ দিয়ে Render-এ **Web Service** তৈরি করুন। এই ফোল্ডারের `package.json` deploy করুন; Build command `npm install`, Start command `npm start`।
2. Firebase Console-এ আপনার বিদ্যমান Realtime Database project `asraful-c4af7`-এর জন্য service account তৈরি করুন (Project settings → Service accounts)। JSON key গোপন রাখুন; কখনো public folder বা frontend-এ দেবেন না।
3. Render Environment-এ `.env.example`-এর মানগুলো দিন:
   - `FIREBASE_SERVICE_ACCOUNT`: service account JSON এক লাইনে
   - `FIREBASE_DATABASE_URL`: আপনার বর্তমান RTDB URL, যেমন `https://asraful-c4af7-default-rtdb.firebaseio.com`
   - `ADMIN_TOKEN`: অন্তত 24 অক্ষরের শক্তিশালী random secret
   - `RX_API_KEY`: অন্তত 24 অক্ষরের random client key
4. `public/game.html`-এর `REPLACE_WITH_RX_API_KEY`-কে Render-এর `RX_API_KEY`-এর একই মান দিয়ে বদলান। এই key browser-এ দৃশ্যমান; তাই এটি গোপন credential নয়, শুধু API compatibility key।
5. Render URL-এই `admin.html`, `game.html`, `nagad.html`, `bkash.html` host করুন। Admin login-এ `ADMIN_TOKEN` দিন। Payment page URL-এ `uid` ও `amount` query parameter থাকতে হবে, যেমন `nagad.html?uid=12345678&amount=100`।
6. Main site-এ `public/main.js`-এর কনটেন্ট আপনার আগের `all okay (1) (1).js` script-এর জায়গায় ব্যবহার করুন। এটি আগের PID/UID তৈরির logic ও Firebase project config অক্ষত রেখেছে।

## Data flow

- Deposit submit → `depositRequests/{id}` status `pending`.
- Admin approve → একই RTDB root transaction-এ request `approved`, `users/{uid}/balance` এবং `total_deposit` increment, transaction log লেখা। দ্বিতীয়বার approve করলে balance আবার যোগ হবে না।
- Game balance API এবং main page একই `users/{uid}/balance` ব্যবহার করে।
- Admin wallet settings → `settings/payment`; admin message → `messages/{id}` (আপনার main script-এর `targets`/`text`/`active` schema অনুযায়ী)।

## গুরুত্বপূর্ণ নিরাপত্তা ও যাচাই

- Deposit approve ও admin balance update backend-এ Firebase Admin SDK দিয়ে হয়; service-account private key কেবল Render environment-এ রাখবেন।
- Game page-এর বর্তমান integration-এ browser থেকে `delta` পাঠানো হয়। যেহেতু browser code পরিবর্তন/নকল করা সম্ভব, API key একা game bet/result নিরাপদভাবে প্রমাণ করে না। Real-money বা production use-এর আগে game round, wager ও payout server-side authoritative করতে হবে; client-কে arbitrary positive delta পাঠানোর অনুমতি দেওয়া যাবে না। বর্তমান endpointটি পুরোনো game integration সচল রাখার compatibility implementation।
- Nagad/bKash জমা স্বয়ংক্রিয়ভাবে যাচাই করে না; admin ট্রানজেকশন ID যাচাই করে Accept করবে। এখানে কোনো official payment gateway webhook/API credentials দেওয়া হয়নি।
- Firebase service account অবশ্যই main script-এ ব্যবহৃত একই Firebase project/database-এর হতে হবে, নইলে game ও deposit balance আলাদা হয়ে যাবে।
- Deploy করার পর প্রথমে test UID ও ছোট test amount দিয়ে submit → admin approve → game balance যাচাই করুন।
