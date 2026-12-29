FX browser UID update
=====================

Updated files:
- userscript.js
- aviator.html
- B (1).html
- N (1).html
- admin (1).html

Client-side behavior:
- Uses localStorage key fx_browser_uid as the single browser UID.
- Creates an 8-digit UID when the key is absent/invalid.
- Deposit pages read the current stored UID when submitting, not the URL uid/id.
- The Aviator page displays the stored browser UID.
- The userscript no longer imports UID from cfg.pid, URL parameters, game data, or old domain mapping records.

IMPORTANT SERVER LIMITATION:
The backend source code was not supplied. These client changes cannot guarantee that the remote API
creates a new independent server user after localStorage is cleared, or that /api/user/ensure and
/api/deposit/submit never merge records. The server must enforce UID uniqueness and treat each new
8-digit UID as a separate user. Also, localStorage is scoped to an origin; separate website origins
cannot directly share the same localStorage value. For a cross-origin payment page, the site needs a
secure same-browser identity handoff or a backend-issued session binding.
