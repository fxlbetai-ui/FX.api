# FX Firebase unified backend

## Render configuration
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `FIREBASE_DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT` (one-line JSON), `ADMIN_TOKEN` (at least 24 random characters), `RX_API_KEY` (at least 24 random characters).

Deploy this folder as the Render web service root. Static pages are in `public/`, so the URLs are `/admin.html`, `/bkash.html`, `/nagad.html`, `/game.html`, and `/userscript.js`.

The payment pages now submit to `https://fx-firebase-api.onrender.com` and read the `rx_pid` query parameter that the uploaded main game sends. The existing 8-digit PID rule remains in place.

Do not commit service-account JSON, admin tokens, or API keys. Rotate any API key previously pasted into a chat or public repository. The browser userscript's API key cannot be kept secret; do not treat it as strong authentication or anti-cheat.
