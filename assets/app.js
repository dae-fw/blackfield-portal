// Shared code for the Blackfield Partners assessments area: passcode gate, Supabase connection,
// local storage, badge signing and verification, badge artwork, and small helpers.
(function () {
  'use strict';

  // Public half of the badge signing key. The private half is never in the site's code:
  // it is imported once on the admin laptop as a non-extractable key that scripts cannot read back.
  var ISSUER_PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'lA3HUF-eey0x6HTBdX9oC_fz59uVyLU-NHWNlm610M8', y: '4HN4u0FnDTKYHWvvjh5cGOmkR9sEFeasxkuC5-ZHMPc' };
  var ISSUER = 'Blackfield Partners';
  var DEMO_ANY_9 = true, DEMO_CODE = 'demo-any-pin-ending-9';
  // Server functions (their Supabase web addresses).
  var FN = { issue: 'smooth-handler', notify: 'notify' };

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

  // Small haptic tick on phones that support it (Android). Silent elsewhere.
  function haptic(p) { try { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p || 8); } catch (e) {} }

  // Access screen. Guests get a 6-digit PIN keypad; admin keeps a passcode field.
  // The guest PIN is kept for this tab only, because the server checks it again when a result is submitted.
  // opts.always: ask every time this page opens (the portal home), ignoring an earlier unlock.
  function gate(kind, opts) {
    return new Promise(function (resolve) {
      var ok = !(opts && opts.always) && (sessionStorage.getItem(KEYS.unlock + kind) === '1' || (kind === 'guest' && sessionStorage.getItem(KEYS.unlock + 'admin') === '1'));
      if (ok) { resolve(); return; }
      var g = document.createElement('div'); g.className = 'gate';
      document.body.appendChild(g); document.documentElement.classList.add('gated');
      function open(code, isAdmin) {
        sessionStorage.setItem(KEYS.unlock + kind, '1');
        if (isAdmin) sessionStorage.setItem(KEYS.unlock + 'admin', '1'); else sessionStorage.setItem(KEYS.code, code);
        g.classList.add('gate-out'); document.documentElement.classList.remove('gated');
        setTimeout(function () { g.remove(); }, 520); resolve();
      }
      if (kind === 'admin') {
        g.innerHTML = '<form autocomplete="off" class="gate-in"><span class="label">Blackfield Partners</span><h1>Admin</h1>' +
          '<div class="field"><label for="pc">Passcode</label><input id="pc" type="password" required autocomplete="off"></div>' +
          '<button class="btn" type="submit">Enter</button><p class="err" role="alert"></p></form>';
        var f = $('form', g), input = $('#pc', g), err = $('.err', g);
        input.focus();
        f.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (await sha256Hex(input.value.trim()) === PASS_HASH.admin) { open('', true); return; }
          err.textContent = 'That passcode did not work.'; input.value = ''; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
        });
        return;
      }
      var LEN = 6, pin = '', busy = false, tries = 0, lockedUntil = 0;
      g.innerHTML = '<div class="pin gate-in" role="group" aria-labelledby="pinH">' +
        '<span class="label">Blackfield Partners</span><h1 id="pinH">Private demo</h1>' +
        '<p class="pin-sub">Enter your 6-digit PIN</p>' +
        '<div class="pin-dots" aria-hidden="true">' + new Array(LEN + 1).join('<i></i>') + '</div>' +
        '<p class="sr" aria-live="polite" id="pinLive"></p>' +
        '<div class="pin-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-k="' + n + '">' + n + '</button>'; }).join('') +
        '<span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Delete" class="pin-del">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>' +
        '<p class="err" role="alert"></p></div>';
      var box = $('.pin', g), dots = Array.from(g.querySelectorAll('.pin-dots i')), err = $('.err', g), live = $('#pinLive', g);
      function paint() {
        dots.forEach(function (d, i) { d.classList.toggle('on', i < pin.length); });
        live.textContent = pin.length + ' of ' + LEN + ' digits entered';
      }
      async function check() {
        busy = true; box.classList.add('checking'); var h = await sha256Hex(pin), good = false;
        // Demo shortcut: any 6-digit PIN ending in 9 opens the portal. It submits results with a shared demo code.
        // To switch off after the demo: set DEMO_ANY_9 to false and deactivate the code in Supabase.
        if (DEMO_ANY_9 && pin.charAt(LEN - 1) === '9') {
          await new Promise(function (r) { setTimeout(r, 450); });
          box.classList.remove('checking'); box.classList.add('ok'); haptic([10, 40, 14]);
          setTimeout(function () { open(DEMO_CODE, false); }, 380); return;
        }
        if (db) { try { var r = await db.rpc('valid_code_hash', { h: h }); good = !r.error && r.data === true; } catch (x) { good = false; } }
        else good = h === PASS_HASH.guest;
        box.classList.remove('checking');
        if (good) { box.classList.add('ok'); haptic([10, 40, 14]); setTimeout(function () { open(pin, false); }, 380); return; }
        tries++; haptic([28, 50, 28]); err.textContent = 'That PIN did not work.';
        box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
        setTimeout(function () { pin = ''; paint(); busy = false; }, 420);
        if (tries >= 5) { lockedUntil = Date.now() + 30000; err.textContent = 'Too many attempts. Wait 30 seconds.';
          setTimeout(function () { tries = 0; err.textContent = ''; }, 30000); }
      }
      function press(k) {
        if (busy || Date.now() < lockedUntil) return;
        if (k === 'del') { if (pin) { pin = pin.slice(0, -1); haptic(5); paint(); } return; }
        if (pin.length >= LEN) return;
        pin += k; haptic(8); if (pin.length === 1) err.textContent = ''; paint();
        if (pin.length === LEN) setTimeout(check, 140);
      }
      g.addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
      function onKey(e) {
        if (!document.body.contains(g)) { removeEventListener('keydown', onKey); return; }
        if (/^[0-9]$/.test(e.key)) { press(e.key); flash(e.key); }
        else if (e.key === 'Backspace') { press('del'); flash('del'); }
      }
      function flash(k) { var b = g.querySelector('[data-k="' + k + '"]'); if (!b) return; b.classList.add('down'); setTimeout(function () { b.classList.remove('down'); }, 120); }
      addEventListener('keydown', onKey);
      addEventListener('paste', function (e) { if (!document.body.contains(g)) return; var t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, LEN); t.split('').forEach(press); });
      paint();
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
    if (res.error) return { saved: 'local', reason: res.error.message };
    // Notice to admins; never blocks the result screen.
    db.functions.invoke(FN.notify, { body: { kind: 'result', result_id: r.id } }).catch(function () {});
    return { saved: 'database' };
  }
  function deleteResultLocal(id) { save(KEYS.results, results().filter(function (r) { return r.id !== id; })); }
  function badges() { return load(KEYS.badges, []); }
  function saveBadgeLocal(b) { var all = badges(); all.unshift(b); save(KEYS.badges, all); }
  function deleteBadgeLocal(id) { save(KEYS.badges, badges().filter(function (b) { return b.id !== id; })); }

  window.BFP = {
    $: $, esc: esc, uid: uid, fmtDate: fmtDate, today: today, toast: toast, copy: copy, ROOT: ROOT, ISSUER: ISSUER, db: db,
    gate: gate, FN: FN, getSigner: getSigner, setSignerKey: setSignerKey, removeSignerKey: removeSignerKey, signBadge: signBadge,
    verifyToken: verifyToken, badgeStatus: badgeStatus, verifyUrl: verifyUrl, linkedInUrl: linkedInUrl,
    haptic: haptic, badgeSVG: badgeSVG, downloadBadgePNG: downloadBadgePNG, qrInto: qrInto,
    results: results, getResult: getResult, saveResult: saveResult, deleteResultLocal: deleteResultLocal,
    badges: badges, saveBadgeLocal: saveBadgeLocal, deleteBadgeLocal: deleteBadgeLocal,
    clearLocal: function () { save(KEYS.results, []); save(KEYS.badges, []); }
  };
})();
