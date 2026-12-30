Same Player UID Gateway / Firebase update

Files:
- all_okay_aviator_click_fixed_v7.js
- B_fixed_connected.html
- N_fixed_connected.html

Changes:
1. The userscript now uses https://gbk.worldxpp.com/pay as the Gateway URL.
2. It passes the existing six-digit cfg.pid as uid, and passes method, amount,
   and tx_type using the parameter names expected by the uploaded Gateway HTML.
3. The Gateway HTML reads that uid and sends uid, method, amount, and TrxID
   back to the parent page via postMessage. It does not generate a Player UID.
4. The parent validates the returned UID/method/amount against the pending
   payment and writes uid, pid, and playerUid as the same cfg.pid in
   depositRequests.
5. ensureUserExists no longer changes cfg.pid when the Firebase user record
   already exists. This keeps the original six-digit PID stable.

Important:
- trackingNumber in the Gateway URL is a Gateway transaction/session reference,
  not the Player UID.
- This client bundle creates a pending deposit request only. Admin approval
  code must credit users/<request.uid>/balance. The Admin Panel source was not
  provided, so its approval logic is not changed by this bundle.
- Deploy the updated B/N Gateway HTML to the Gateway host and install the
  updated userscript. A local HTML copy alone does not update the hosted page.
