// Shared code for the Blackfield Partners assessments area: passcode gate, Supabase connection,
// local storage, badge signing and verification, badge artwork, and small helpers.
(function () {
  'use strict';

  // Public half of the badge signing key. The private half is never in the site's code:
  // it is imported once on the admin laptop as a non-extractable key that scripts cannot read back.
  var ISSUER_PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'lA3HUF-eey0x6HTBdX9oC_fz59uVyLU-NHWNlm610M8', y: '4HN4u0FnDTKYHWvvjh5cGOmkR9sEFeasxkuC5-ZHMPc' };
  var ISSUER = 'Blackfield Partners';

  // SHA-256 of the passcodes. This screen only keeps casual visitors out.
  // Real protection is server-side: database rules, a guest code checked by the server, and admin login with 2FA.
  var PASS_HASH = {
    guest: '0037ac3b9f55363487e30111652b2126034eceb8a3440a288c66d6fb3533b03d',
    admin: '0952e648b381ff2718796029b109b208f5ef73e28c4a9bcd3c18b27d56c1bca3'
  };

  var KEYS = { results: 'bfp.results', badges: 'bfp.badges', unlock: 'bfp.unlock.', code: 'bfp.guestcode' };
  var CFG = window.BFP_CONFIG || {};
  var db = (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase)
    ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, storageKey: 'bfp.auth' } })
    : null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function uid(prefix) {
    var a = new Uint8Array(8); crypto.getRandomValues(a);
    var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return prefix + '-' + Array.from(a, function (b) { return alphabet[b % alphabet.length]; }).join('');
  }
  function fmtDate(iso, long) {
    var d = new Date(String(iso).length === 10 ? iso + 'T12:00:00+08:00' : iso);
    return d.toLocaleDateString('en-US', long ? { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }
                                              : { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });
  }
  function today() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }); }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2400);
  }
  function copy(text) {
    return navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, function () { prompt('Copy this:', text); });
  }
  // Site root, worked out from this script's address, so pages work at any depth and on any host.
  var ROOT = new URL('../', document.querySelector('script[src*="assets/app.js"]').src).href;

  async function sha256Hex(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  // Passcode screen. kind is 'guest' or 'admin'. The guest code is kept for this tab only,
  // because the server checks it again when a result is submitted.
  function gate(kind) {
    return new Promise(function (resolve) {
      var ok = sessionStorage.getItem(KEYS.unlock + kind) === '1' || (kind === 'guest' && sessionStorage.getItem(KEYS.unlock + 'admin') === '1');
      if (ok) { resolve(); return; }
      var g = document.createElement('div'); g.className = 'gate';
      g.innerHTML = '<form autocomplete="off"><span class="label">Blackfield Partners</span>' +
        '<h1>' + (kind === 'admin' ? 'Admin' : 'Private demo') + '</h1>' +
        '<div class="field"><label for="pc">Passcode</label><input id="pc" type="password" required autocomplete="off"></div>' +
        '<button class="btn" type="submit">Enter</button><p class="err" role="alert"></p></form>';
      document.body.appendChild(g);
      var f = $('form', g), input = $('#pc', g), err = $('.err', g), tries = 0;
      input.focus();
      f.addEventListener('submit', async function (e) {
        e.preventDefault();
        var v = input.value.trim(), h = await sha256Hex(v);
        var isAdmin = h === PASS_HASH.admin, isGuest = false;
        if (kind === 'guest' && !isAdmin) {
          if (db) {
            // Guest codes live in the database, so they can be created and switched off from admin.
            try { var r = await db.rpc('valid_code_hash', { h: h }); isGuest = !r.error && r.data === true; } catch (x) { isGuest = false; }
          } else { isGuest = h === PASS_HASH.guest; }
        }
        if (isGuest || isAdmin) {
          sessionStorage.setItem(KEYS.unlock + kind, '1');
          if (isAdmin) sessionStorage.setItem(KEYS.unlock + 'admin', '1');
          if (isGuest) sessionStorage.setItem(KEYS.code, v);
          g.remove(); resolve();
        } else {
          tries++; err.textContent = 'That passcode did not work.'; input.value = '';
          if (tries >= 5) { f.querySelector('button').disabled = true; err.textContent = 'Too many attempts. Wait 30 seconds.';
            setTimeout(function () { f.querySelector('button').disabled = false; tries = 0; err.textContent = ''; }, 30000); }
        }
      });
    });
  }

  // ---- Base64url ----
  function b64u(bytes) {
    var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '=';
    var bin = atob(str); return Uint8Array.from(bin, function (c) { return c.charCodeAt(0); });
  }

  // ---- Signing key, kept in IndexedDB as a non-extractable CryptoKey ----
  var ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  function idb(mode, fn) {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('bfp-keys', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('keys'); };
      req.onerror = function () { reject(req.error); };
      req.onsuccess = function () {
        var tx = req.result.transaction('keys', mode), st = tx.objectStore('keys'), r = fn(st);
        tx.oncomplete = function () { resolve(r && r.result); req.result.close(); };
        tx.onerror = function () { reject(tx.error); };
      };
    });
  }
  function getSigner() { return idb('readonly', function (st) { return st.get('signer'); }).catch(function () { return null; }); }
  async function setSignerKey(jwk) {
    if (!jwk || jwk.kty !== 'EC' || !jwk.d) throw new Error('This file is not a private signing key.');
    if (jwk.x !== ISSUER_PUBLIC_KEY.x || jwk.y !== ISSUER_PUBLIC_KEY.y) throw new Error('This key does not match the one the verification page trusts.');
    var key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }, ALG, false, ['sign']);
    await idb('readwrite', function (st) { return st.put(key, 'signer'); });
  }
  function removeSignerKey() { return idb('readwrite', function (st) { return st.delete('signer'); }); }
  async function signBadge(payload) {
    var key = await getSigner(); if (!key) throw new Error('Import the signing key first.');
    var body = b64u(new TextEncoder().encode(JSON.stringify(payload)));
    var sig = new Uint8Array(await crypto.subtle.sign(SIG, key, new TextEncoder().encode(body)));
    return body + '.' + b64u(sig);
  }
  async function verifyToken(token) {
    try {
      var parts = String(token || '').trim().split('.');
      if (parts.length !== 2 || parts[0].length > 3000) return { ok: false };
      var key = await crypto.subtle.importKey('jwk', ISSUER_PUBLIC_KEY, ALG, false, ['verify']);
      var ok = await crypto.subtle.verify(SIG, key, unb64u(parts[1]), new TextEncoder().encode(parts[0]));
      if (!ok) return { ok: false };
      return { ok: true, payload: JSON.parse(new TextDecoder().decode(unb64u(parts[0]))) };
    } catch (e) { return { ok: false }; }
  }
  // 'active', 'revoked', 'unknown', or null when there is no database or it cannot be reached.
  async function badgeStatus(id) {
    if (!db) return null;
    try { var r = await db.rpc('badge_status', { badge_id: id }); return r.error ? null : r.data; } catch (e) { return null; }
  }
  function verifyUrl(token) { return ROOT + 'verify/?c=' + token; }
  function linkedInUrl(p, url) {
    var d = new Date(p.d + 'T12:00:00+08:00');
    var q = new URLSearchParams({ startTask: 'CERTIFICATION_NAME', name: p.b, organizationName: p.i || ISSUER,
      issueYear: d.getFullYear(), issueMonth: d.getMonth() + 1, certUrl: url, certId: p.id });
    return 'https://www.linkedin.com/profile/add?' + q.toString();
  }

  // ---- Badge artwork (SVG) ----
  function wrap(text, max) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur.trim()); cur = w; } else { cur += ' ' + w; } });
    if (cur.trim()) lines.push(cur.trim()); return lines.slice(0, 3);
  }
  function badgeSVG(p) {
    var t = wrap(p.b, 22).map(function (l, i, a) {
      return '<text x="300" y="' + (318 + (i - (a.length - 1) / 2) * 40) + '" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-size="36" fill="#141414">' + esc(l) + '</text>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="' + esc(p.b + ' badge issued to ' + p.n) + '">' +
      '<rect width="600" height="600" fill="#F5F3EF"/>' +
      '<circle cx="300" cy="300" r="268" fill="none" stroke="#8A2B1D" stroke-width="3"/>' +
      '<circle cx="300" cy="300" r="254" fill="none" stroke="#8A2B1D" stroke-width="1"/>' +
      '<g transform="translate(267 116) scale(1.2)" fill="none" stroke="#141414" stroke-width="3" stroke-linejoin="miter" stroke-miterlimit="1.5">' +
      '<polygon points="1.5,1.5 53.5,1.5 27.5,28.6"/><rect x="1.5" y="9.5" width="52" height="20"/></g>' +
      '<text x="300" y="200" text-anchor="middle" font-family="Jost, Helvetica, sans-serif" font-size="15" letter-spacing="6" fill="#6F6B63">BLACKFIELD PARTNERS</text>' +
      '<line x1="200" y1="226" x2="400" y2="226" stroke="#141414" stroke-width="1" opacity=".35"/>' + t +
      '<line x1="200" y1="404" x2="400" y2="404" stroke="#141414" stroke-width="1" opacity=".35"/>' +
      '<text x="300" y="440" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-size="30" fill="#8A2B1D">' + esc(p.n) + '</text>' +
      '<text x="300" y="476" text-anchor="middle" font-family="Jost, Helvetica, sans-serif" font-size="15" letter-spacing="2" fill="#4A4741">' + esc(fmtDate(p.d, true).toUpperCase()) + '</text>' +
      '<text x="300" y="506" text-anchor="middle" font-family="Jost, Helvetica, sans-serif" font-size="12" letter-spacing="2" fill="#6F6B63">ID ' + esc(p.id) + '</text>' +
      '</svg>';
  }
  function downloadBadgePNG(p) {
    var img = new Image(), url = URL.createObjectURL(new Blob([badgeSVG(p)], { type: 'image/svg+xml' }));
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = c.height = 1200;
      c.getContext('2d').drawImage(img, 0, 0, 1200, 1200); URL.revokeObjectURL(url);
      var a = document.createElement('a'); a.download = 'badge-' + p.id + '.png'; a.href = c.toDataURL('image/png'); a.click();
    };
    img.src = url;
  }

  // ---- QR codes (qrcode-generator, loaded on the admin page) ----
  function qrInto(el, text) {
    if (!window.qrcode) { el.textContent = 'QR unavailable'; return; }
    var q = window.qrcode(0, 'M'); q.addData(text); q.make();
    el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    var s = el.querySelector('svg'); if (s) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'QR code'); }
  }

  // ---- Results and badges: this browser, plus the database when connected ----
  function results() { return load(KEYS.results, []); }
  function getResult(id) { return results().find(function (r) { return r.id === id; }); }
  async function saveResult(r) {
    var all = results(); all.unshift(r); save(KEYS.results, all);
    if (!db) return { saved: 'local' };
    var code = sessionStorage.getItem(KEYS.code);
    if (!code) return { saved: 'local', reason: 'no guest code in this tab' };
    var res = await db.from('results').insert({ id: r.id, test: r.test, name: r.name, org: r.org || null, department: r.dept || null,
      answers: r.answers, dims: r.dims, flags: r.flags, access_code: code });
    return res.error ? { saved: 'local', reason: res.error.message } : { saved: 'database' };
  }
  function deleteResultLocal(id) { save(KEYS.results, results().filter(function (r) { return r.id !== id; })); }
  function badges() { return load(KEYS.badges, []); }
  function saveBadgeLocal(b) { var all = badges(); all.unshift(b); save(KEYS.badges, all); }
  function deleteBadgeLocal(id) { save(KEYS.badges, badges().filter(function (b) { return b.id !== id; })); }

  window.BFP = {
    $: $, esc: esc, uid: uid, fmtDate: fmtDate, today: today, toast: toast, copy: copy, ROOT: ROOT, ISSUER: ISSUER, db: db,
    gate: gate, getSigner: getSigner, setSignerKey: setSignerKey, removeSignerKey: removeSignerKey, signBadge: signBadge,
    verifyToken: verifyToken, badgeStatus: badgeStatus, verifyUrl: verifyUrl, linkedInUrl: linkedInUrl,
    badgeSVG: badgeSVG, downloadBadgePNG: downloadBadgePNG, qrInto: qrInto,
    results: results, getResult: getResult, saveResult: saveResult, deleteResultLocal: deleteResultLocal,
    badges: badges, saveBadgeLocal: saveBadgeLocal, deleteBadgeLocal: deleteBadgeLocal,
    clearLocal: function () { save(KEYS.results, []); save(KEYS.badges, []); }
  };
})();
