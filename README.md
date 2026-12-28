# RX Firebase + Render API (starter)

This project serves the uploaded Nagad, bKash, Admin, and Game HTML pages from the same Render origin and uses Firebase Realtime Database through the Firebase Admin SDK.

## Included
- Browser UID: a random 8-digit PID is created once for a browser profile and stored at `users/{pid}`.
- An HttpOnly, signed browser-session cookie binds payment submissions to that browser PID. The submitted UID must match the cookie.
- Deposit submission for Nagad/bKash, duplicate transaction-ID blocking, admin pending list, and idempotent approval credit.
- Admin wallet-number settings, user lookup, manual admin balance adjustments, and admin-to-user messages.
- `user-ui.js` displays the browser UID and polls for admin messages on the payment and game pages.
- The old hard-coded API key and client-side game balance-write integration have been removed from `game.html`.

## Important limitation
The game page is served as a front-end/demo only. This starter intentionally does **not** expose a public endpoint that accepts arbitrary bet/win balance deltas from browser JavaScript. The server-side balance API supports deposits and admin ledger adjustments only. Do not use a client-controlled balance delta as real-money game settlement. For any real-money game, obtain appropriate legal/regulatory advice and implement game settlement through a separately audited, server-authoritative and legally permitted system.

## Firebase setup
1. Create a Firebase project and enable Realtime Database.
2. Create a service account in Firebase Console → Project settings → Service accounts → Generate new private key.
3. Keep the JSON private. Do not put it in any HTML file or commit it to GitHub.
4. Copy the database URL, e.g. `https://YOUR-PROJECT-default-rtdb.firebaseio.com`.

The server uses Firebase Admin credentials. It does not require public client-side Firebase config because the browser identity is established by the API's HttpOnly session cookie.

## Render deployment
1. Upload this folder to a private GitHub repository.
2. In Render, create **New → Web Service** and connect the repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Add these Environment Variables in Render:
   - `FIREBASE_DATABASE_URL` = your RTDB URL
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = the entire service-account JSON on one line (or use `FIREBASE_SERVICE_ACCOUNT_BASE64` instead)
   - `SESSION_SECRET` = a unique random secret of 32+ characters
   - `ADMIN_TOKEN` = a different unique random secret of 32+ characters
   - `NODE_ENV` = `production`
5. Deploy. Render supplies `PORT` automatically.
6. Open the Render service URL. `/` and `/admin.html` serve the admin page; `/nagad.html`, `/bkash.html`, and `/game.html` serve the other pages.

Generate strong secrets locally, for example with `openssl rand -hex 32`. Never send the service-account JSON or admin token in chat.

## Firebase RTDB structure
```json
{
  "users": {
    "12345678": {
      "balance": 0,
      "status": "ACTIVE",
      "createdAt": 1760000000000,
      "ledger": {},
      "messages": {}
    }
  },
  "depositRequests": {},
  "depositTrxIndex": {},
  "settings": { "payment": { "bkash": "", "nagad": "" } }
}
```

## Browser/session behavior
- Serve all four HTML files from this same Render origin. The HttpOnly cookie is origin-scoped; hosting the payment/game pages on a different domain will not share the same browser session.
- On first page load, `/api/user/register` creates the PID and cookie. Later pages in that same browser profile reuse it.
- Clearing site cookies/local storage or switching browser profiles can create a new PID. This is browser-profile identity, not an account recovery/login system.

## Payment verification
The uploaded deposit form collects a transaction ID and submits it for manual review. Admin approval credits the submitted amount once and records a ledger entry. This code does **not** verify the transaction with bKash/Nagad directly. Before accepting a request, an administrator must independently confirm the payment in the official merchant/wallet account. For automatic verification, use the payment provider's official merchant API/webhook and verify its signature server-side; never trust the browser-submitted amount or a screenshot alone.

## Existing HTML compatibility
- Payment pages use `POST /api/deposit/submit` and `GET /api/admin/wallets`.
- Admin page uses the existing `/api/admin/...` routes and Bearer token.
- The admin token is entered in the admin page at login and remains in session storage for that tab/session.

## Recommended Realtime Database rules
Import `database.rules.json` in the Firebase Realtime Database Rules tab. All reads/writes go through the trusted Render server using Firebase Admin; browser clients should not read or write wallet records directly.
