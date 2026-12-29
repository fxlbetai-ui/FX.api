# RX Render API — legacy PID and balance preservation

This project is a backend starter for the uploaded RX/Aviator JavaScript. It uses the **same Firebase project** and the existing Realtime Database paths:

- `users/{8-digit-PID}` — existing balance and user stats
- `transactions/{PID}/{transactionId}` — transaction history
- `depositRequests/{requestId}` — deposit requests
- `depositTrxIndex/{sha256}` — global duplicate-TrxID lock

It does not generate a new PID and does not reset or migrate existing balances. The API reads and updates the existing `users/{PID}` record.

## Important before going live

The uploaded browser script currently creates a random 8-digit PID in local storage and calls Firebase Realtime Database directly from the browser. That PID is **not authentication**. A user can edit browser storage or call public database endpoints if the current Firebase rules allow it. This API therefore requires Firebase Authentication ID tokens and a custom claim named `pid` that maps the authenticated account to the old PID.

Do not make this API public for real-money play until:
1. Firebase Authentication sign-in is added to the client.
2. Each existing PID is linked to the correct Firebase Auth UID using `/api/admin/link-legacy`.
3. The client uses this API for balance reads/writes instead of direct browser writes.
4. Firebase Realtime Database rules deny untrusted client writes to `users`, `transactions`, `depositRequests`, and `depositTrxIndex`.
5. Game outcome/payout calculations are moved to trusted server logic. This starter validates the request and applies atomic balance updates, but it cannot prove a client-reported cashout amount is a fair game result.
6. Admin checks each bKash/Nagad TrxID in the merchant/payment provider account before approving. A submitted TrxID is not proof of payment.

## 1. Firebase service account

In Firebase Console → Project settings → Service accounts, create a private key for the **existing project** `asraful-c4af7`. Keep it secret. Base64-encode the complete JSON locally and set it as `FIREBASE_SERVICE_ACCOUNT_BASE64` in Render. Never upload the key to GitHub or put it in browser JavaScript.

## 2. Deploy to Render

1. Upload this folder to a private GitHub repository.
2. In Render, create **New → Web Service** and connect the repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Add the environment variables from `.env.example`. Set `ALLOWED_ORIGINS` to the exact website origins that host the game/payment UI. Set `ADMIN_UIDS` to the Firebase Auth UID(s) of trusted administrators.
5. Deploy. Check `https://YOUR-SERVICE.onrender.com/health` and expect `{"ok":true,"service":"rx-render-api"}`.

## 3. Link old PID to a Firebase Auth account

Create/sign in the player account with Firebase Authentication first. As an admin, obtain a Firebase ID token and call:

```http
POST /api/admin/link-legacy
Authorization: Bearer ADMIN_FIREBASE_ID_TOKEN
Content-Type: application/json

{"uid":"PLAYER_FIREBASE_AUTH_UID","pid":"12345678"}
```

The PID must already exist under `users/12345678`. The endpoint only adds the `pid` custom claim to the Auth account; it does not replace the user record. The player must sign in again to obtain a token containing the new claim.

## 4. API endpoints

All endpoints except `/health` require `Authorization: Bearer FIREBASE_ID_TOKEN`.

- `GET /api/me` — return the linked legacy PID and current balance.
- `POST /api/game/commit` — atomic bet/cashout/refund balance change. Send a unique `Idempotency-Key` header (12–100 safe characters) and JSON `{ "type":"bet", "delta":-10 }` (cashout/refund deltas must be positive).
- `POST /api/deposits/request` — JSON `{ "amount":500, "method":"bkash", "trxId":"ABC12345" }`.
- `GET /api/deposits/mine` — current user's recent deposit requests.
- `GET /api/admin/deposits` — admin-only deposit inbox for the admin panel.
- `POST /api/admin/deposits/:requestId/approve` — admin-only; verify payment manually first. This endpoint must be called to credit the balance; merely changing `status` to `approved` in Firebase does not credit it.
- `POST /api/admin/deposits/:requestId/reject` — admin-only; optional `{ "reason":"..." }`.
- `POST /api/admin/messages` — admin-only; JSON `{ "text":"Hello", "targets":"all" }` or `{ "text":"Hello", "targets":["12345678"] }`. Writes the `messages/{id}` structure consumed by the existing game script.
- `POST /api/admin/balance-adjust` — admin-only; JSON `{ "pid":"12345678", "amount":100, "reason":"manual correction" }`.
- `POST /api/admin/link-legacy` — admin-only PID linking described above.

## 5. Client integration contract

The current userscript is **not automatically patched** by deploying this server. Before switching the live client, add Firebase Auth sign-in and retrieve the current ID token with `getIdToken()`. Use that token as the Bearer token for `/api/me`, `/api/game/commit`, and `/api/deposits/*`. Replace the existing browser-side `__rxCommitBalance` Firebase ETag/PUT implementation with a call to `/api/game/commit`, then call `applyBalance(response.balance)` after success. Replace the browser-side deposit request `rtdbPut("depositRequests/...", request)` with `/api/deposits/request`.

Do not simply add an API URL while leaving direct client writes enabled; that would leave the old insecure path open. Test first with a staging Firebase project or test users, then update database rules and deploy the client patch in a coordinated release.

## 6. Database rules

Do not paste a blanket deny rule into production until the client has been migrated: the current script still reads/writes settings, live rounds, messages, and other paths directly. Once all required client features have been migrated to authenticated server endpoints, deny client writes to balance-critical paths and allow only authenticated reads that are genuinely needed. Firebase Admin SDK bypasses database rules.

## Notes

- No real balance or PID data is included in this repository.
- This is a secure-server foundation, not a complete payment gateway verification integration. bKash/Nagad merchant API credentials and callback specifications are required for automatic verification.
- The approval route is intended for a controlled admin panel; do not expose admin ID tokens in browser code or share them with players.
