# FX.api — Unified Game & Payment Bundle

## Included files
- `index.js` — Express + Firebase Admin API, admin endpoints, payment gateway routes.
- `package.json` — Node.js dependencies and Render start command.
- `admin.html` — existing admin panel.
- `B.html` / `N.html` — bKash and Nagad payment pages.
- `game.html` — Aviator game page.
- `all_okay_aviator_click_fixed_v7.js` — matching userscript that owns the PID and opens the game/payment pages.

## Shared-account flow
The userscript keeps one PID in its per-site storage and passes that PID to the payment page. It also opens `game.html` in an iframe and brokers `GET_BALANCE`, `BET`, and `WIN` requests against the same Firebase `users/{PID}` record. Payment pages submit pending requests; the admin panel approves or rejects them. Approval credits that same `users/{PID}/balance` record.

## Render settings
Use **Node** runtime and `npm start`. Set these environment variables in Render (do not commit secrets):
- `FIREBASE_DATABASE_URL`
- `FIREBASE_SERVICE_ACCOUNT_JSON`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET` (recommended; long random value)
- `BKASH_WALLET_NUMBER` = `01302830191` (optional; this is the default)
- `NAGAD_WALLET_NUMBER` = `01874204123` (optional; this is the default)
- `ADMIN_ORIGIN` (optional; restrict admin API CORS to the admin page origin if hosted separately)

## Install the userscript
Open `/all_okay_aviator_click_fixed_v7.js` in a browser with Tampermonkey or Violentmonkey installed and add it as a userscript. The shared PID bridge is provided by this script; opening `game.html` directly in a new tab does not establish that parent bridge. Launch the game and payment page through the site where the userscript is active.

## Important notes
- The direct payment form endpoint only creates a **pending** deposit request. It never credits a balance. Admin must independently verify the payment before approval.
- The bKash wallet number is set to `01302830191`; Nagad is `01874204123`.
- Existing Firebase records and existing PIDs are not migrated or rewritten by this bundle.
- Review Firebase Realtime Database Security Rules before production use. The userscript currently talks to RTDB from the browser for the shared wallet/game bridge; rules must prevent unauthorized balance edits and restrict writes to trusted flows. Do not treat a PID as secure authentication.
- `index.html` was not among the uploaded source files. The existing backend serves the payment gateway at `/` and keeps `/B.html`, `/N.html`, `/admin.html`, and `/game.html` as direct routes.
