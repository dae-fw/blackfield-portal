(function () {
  var out = document.getElementById('out');

  var KICK = '<span class="kick"><span class="dotrow" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Credential verification</span>';
  var LOADER = '<div class="loader" role="status"><span></span><span></span><span></span><span></span><b class="sr">Checking</b></div>';

  function fail(title, msg, detail) { document.getElementById('main').classList.remove('vc-wide');
    out.innerHTML = '<section class="cr-card">' + KICK + '<h1 style="font-size:clamp(34px,5vw,52px);margin-top:18px">' + title + '</h1>' +
      '<p style="margin-top:16px"><span class="status bad">✕ ' + BFP.esc(msg) + '</span></p>' +
      (detail ? '<p class="lede" style="margin-top:16px">' + detail + '</p>' : '') + '</section>';
  }

  async function check(token) {
    if (!token) {
      out.innerHTML = '<section class="cr-card">' + KICK + '<h1 style="font-size:clamp(34px,5vw,56px);margin-top:18px">Verify a credential</h1>' +
        '<p class="lede" style="margin-top:14px">Scan the QR code on a Blackfield Partners badge, upload a photo of it, or paste its link.</p></section>';
      return;
    }
    // Staged "verifying" screen: the real checks run underneath, and each step ticks off in turn.
    var STEPS = ['Reading the credential', 'Checking the issuer’s signature', 'Checking the issuer’s register'];
    out.innerHTML = '<section class="cr-card vf">' + KICK +
      '<h1 class="vf-h" style="font-size:clamp(30px,4.5vw,46px);margin-top:18px">Verifying credential</h1>' + LOADER +
      '<ol class="vf-steps">' + STEPS.map(function (t) { return '<li><i aria-hidden="true"></i><span>' + t + '</span></li>'; }).join('') + '</ol></section>';
    window.scrollTo(0, 0);
    var items = out.querySelectorAll('.vf-steps li'), slow = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, slow ? ms : 0); }); };
    var tick = async function (i, ok) { items[i].classList.remove('run'); items[i].classList.add(ok ? 'done' : 'bad'); BFP.haptic(ok ? 6 : [20, 40, 20]); await wait(120); };
    items[0].classList.add('run');
    var res = await Promise.all([BFP.verifyToken(token), wait(650)]).then(function (a) { return a[0]; });
    await tick(0, true); items[1].classList.add('run'); await wait(600);
    if (!res.ok) { await tick(1, false); await wait(350); }
    else {
      await tick(1, true); items[2].classList.add('run');
      var stP = BFP.badgeStatus(res.payload.id);
      var st0 = await Promise.all([stP, wait(700)]).then(function (a) { return a[0]; });
      await tick(2, st0 !== 'revoked' && st0 !== 'unknown'); await wait(350);
    }
    if (!res.ok) { fail('Not verified', 'Could not verify', 'This credential was not issued by Blackfield Partners, or it was changed after it was issued.'); return; }
    var p = res.payload, status = await stP;
    if (status === 'revoked') { fail('Credential revoked', 'Revoked by the issuer', 'Blackfield Partners issued this credential to ' + BFP.esc(p.n) + ', but it has been revoked and is no longer valid.'); return; }
    if (status === 'unknown') { fail('Not verified', 'Not in the issuer’s register', 'This credential is not in the Blackfield Partners register of issued credentials.'); return; }
    var url = BFP.verifyUrl(token);
    document.title = p.b + ' · ' + p.n + ' | Verified';
    var tile = function (label, value, cls) { return '<div class="vc-tile' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><b>' + value + '</b></div>'; };
    out.innerHTML =
      '<section class="cr-card vc">' + KICK +
      '<div class="vc-hero">' +
        '<div class="vc-badge">' + BFP.badgeSVG(p) + '</div>' +
        '<div class="vc-head"><span class="status ok">✓ Verified credential</span>' +
        '<h1 class="vc-title">' + BFP.esc(p.b) + '</h1>' +
        '<p class="vc-sub">Issued to <b>' + BFP.esc(p.n) + '</b> by ' + BFP.esc(p.i || BFP.ISSUER) + '</p>' +
        '<div class="btns no-print">' +
          '<a class="btn" href="' + BFP.esc(BFP.linkedInUrl(p, url)) + '" target="_blank" rel="noopener noreferrer">Add to LinkedIn ↗</a>' +
          '<button class="btn ghost" id="dl" type="button">Download image</button>' +
          '<button class="btn ghost" id="cp" type="button">Copy link</button></div>' +
        '</div></div>' +
      '<div class="vc-grid">' +
        tile('Issue date', BFP.fmtDate(p.d, true)) +
        tile('Credential ID', BFP.esc(p.id)) +
        tile('Status', status === 'active' ? '● Active' : 'Signature valid', 'ok') +
        (p.x ? tile('Details', BFP.esc(p.x), 'wide') : '') +
      '</div>' +
      '<div class="vc-qr"><div class="vc-qr-code" id="vcqr"></div><div><b>Scan to verify</b>' +
        '<p>Anyone can scan this code to open this page and check the credential themselves.</p></div></div>' +
      '<p class="vc-foot">' + (status === 'active' ? 'Signature checked and confirmed against the Blackfield Partners register of issued credentials.' : 'The issuer’s signature is valid.') + '</p>' +
      '</section>';
    BFP.qrInto(BFP.$('#vcqr'), url);
    document.getElementById('main').classList.add('vc-wide');
    BFP.$('#dl').addEventListener('click', function () { BFP.downloadBadgePNG(p); });
    BFP.$('#cp').addEventListener('click', function () { BFP.copy(url); });
  }

  function useText(v) {
    v = String(v || '').trim();
    var m = v.match(/[?&]c=([^&#\s]+)/), token = m ? decodeURIComponent(m[1]) : v;
    if (!/^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/.test(token)) { fail('Not verified', 'That is not a credential link'); window.scrollTo(0, 0); return; }
    history.replaceState(null, '', '?c=' + token);
    check(token); window.scrollTo(0, 0);
  }

  document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault(); useText(document.getElementById('code').value);
  });

  // ---- QR scanning: camera, or an uploaded photo ----
  var stream = null, raf = 0, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  function readFrom(source, w, h) {
    if (!window.jsQR || !w || !h) return null;
    var scale = Math.min(1, 1000 / Math.max(w, h)); cv.width = Math.round(w * scale); cv.height = Math.round(h * scale);
    cx.drawImage(source, 0, 0, cv.width, cv.height);
    var code = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
    return code && code.data;
  }
  function stopScan() {
    cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null;
    document.getElementById('scanner').classList.add('hide');
  }
  document.getElementById('scanBtn').addEventListener('click', async function () {
    var box = document.getElementById('scanner'), video = document.getElementById('cam'), msg = document.getElementById('scanMsg');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) { box.classList.remove('hide'); msg.textContent = 'Camera not available. Allow camera access, or upload a photo of the QR code.'; return; }
    box.classList.remove('hide'); msg.textContent = 'Point the camera at the badge’s QR code.';
    video.srcObject = stream; await video.play();
    (function tick() {
      var text = video.readyState >= 2 ? readFrom(video, video.videoWidth, video.videoHeight) : null;
      if (text) { stopScan(); useText(text); return; }
      raf = requestAnimationFrame(tick);
    })();
  });
  document.getElementById('stopScan').addEventListener('click', stopScan);
  document.getElementById('qrFile').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var text = readFrom(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); e.target.value = '';
      if (text) useText(text); else { fail('Not verified', 'No QR code found in that image'); window.scrollTo(0, 0); }
    };
    img.src = url;
  });
  addEventListener('pagehide', stopScan);

  BFP.qrInto(document.getElementById('phoneQr'), location.origin + location.pathname);

  // ---- Save to home screen (web app) ----
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {});
  (function () {
    var box = document.getElementById('install'), btn = document.getElementById('installBtn'), how = document.getElementById('installHow'), deferred = null;
    var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    var phone = matchMedia('(pointer: coarse)').matches;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (standalone || !phone || localStorage.getItem('bfp.installDismissed') === '1') return;
    function show() { box.hidden = false; }
    addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; show(); });
    if (ios) {
      how.innerHTML = 'Tap <svg viewBox="0 0 20 20" width="15" height="15" aria-label="Share" style="vertical-align:-2px"><path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M5 9H4v8h12V9h-1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg> Share, then <b>Add to Home Screen</b>.';
      btn.hidden = true; box.classList.add('ios'); show();
    }
    btn.addEventListener('click', async function () {
      if (deferred) { deferred.prompt(); var r = await deferred.userChoice; deferred = null; if (r.outcome === 'accepted') box.hidden = true; return; }
      box.classList.remove('nudge'); void box.offsetWidth; box.classList.add('nudge');
    });
    document.getElementById('installX').addEventListener('click', function () { box.hidden = true; localStorage.setItem('bfp.installDismissed', '1'); });
    addEventListener('appinstalled', function () { box.hidden = true; });
  })();

  check(new URLSearchParams(location.search).get('c'));
})();
