FX.api unified gateway deployment

This package serves ONE payment page at https://fx-api-z4ht.onrender.com/.
Nagad and bKash are selected by query parameters:
  /?uid=123456&ng=500&m=nagad_send
  /?uid=123456&bk=500&m=bkash_send
Game remains:
  /game.html

Files to put in the GitHub repository root:
  index.js
  package.json
  index.html
  game.html
  all_okay_aviator_click_fixed_v6_gateway.js (userscript distribution)
  all_okay_aviator_click_fixed_v7.js (if this is the deployed version)

Render settings:
  Build Command: npm install
  Start Command: npm start
  Root Directory: blank (repository root)

Keep existing environment variables and their secret values unchanged:
  FIREBASE_DATABASE_URL
  FIREBASE_SERVICE_ACCOUNT_JSON
  ADMIN_PASSWORD
  ADMIN_TOKEN
  (plus any existing required variables)

The N.html and B.html routes/files are not used by this unified setup.
The API still accepts POST / for a standalone payment page submission and
POST /api/deposits for the API form. When opened in the userscript iframe,
the page uses the existing parent postMessage bridge.
