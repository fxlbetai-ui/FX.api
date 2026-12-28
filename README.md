# RX Unified Firebase Backend

This package connects the game, bKash/Nagad payment pages, userscript and admin panel to the same Firebase Realtime Database user record:

- `users/{8-digit-PID}/balance`
- `depositRequests/{requestId}`
- `messages/{8-digit-PID}/{messageId}`
- `settings/global/bkash_number` and `settings/global/nagad_number`

## Render deployment

1. Upload all files in this folder to the GitHub repository connected to the Render Web Service. Do **not** upload any Firebase service-account JSON file.
2. Render Build Command: `npm install`; Start Command: `npm start`.
3. Add these Environment Variables in Render:
   - `FIREBASE_DATABASE_URL` = `https://asraful-c4af7-default-rtdb.firebaseio.com`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = complete contents of the **new** Firebase Admin SDK JSON key, pasted as one line. Keep this only in Render Environment, never in GitHub or client files.
   - `ADMIN_TOKEN` = a long, private admin password.
   - `RX_API_KEY` = `RX_API` to match the current userscript and game files. For production, replace `RX_API` in both `userscript.js` and `game.html` with a strong random key, and set that same value here.
4. Deploy. Test `https://rx-api-backend.onrender.com/health`.
5. Admin panel: `https://rx-api-backend.onrender.com/admin`.

## Firebase rules

The included `database.rules.json` denies direct client reads/writes. The backend uses Firebase Admin SDK and bypasses these rules. Do not enable public writes to the database.

## Features

- 8-digit PID generated once and saved in browser localStorage; the same PID is passed to payment and game pages.
- Deposit request stores PID, amount, method, receiving wallet and TrxID.
- Admin approval credits the user's balance once; rejection does not credit.
- Admin can add/deduct balance, look up a user's balance, send a message and update bKash/Nagad receiving numbers.
- Game balance uses the same backend balance path.

## Important limitations and security

- PID is browser-local. Clearing browser/site data or moving to another device will not automatically restore the old PID. An account login/recovery system is needed for cross-device continuity.
- `RX_API_KEY` is present in browser-side code for compatibility with the current userscript/game. It is therefore visible to users and is not a strong authentication boundary. Do not rely on it to protect funds from a determined attacker. A production wallet should use Firebase Authentication or another user session/token system and server-side authorization for every user balance mutation.
- Admin actions are protected by `ADMIN_TOKEN`. Keep it private.
- Deposit TrxIDs are checked for duplicates, but an admin must manually verify the payment before approval.
- The old six-digit browser UID will be replaced by a new eight-digit PID after this update. Existing balances under old IDs are not automatically migrated; manually transfer any verified old balance in the admin panel.
