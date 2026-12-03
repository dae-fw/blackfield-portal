(function () {
  var out = document.getElementById('out');

  function fail(title, msg) {
    out.innerHTML = '<h1>' + title + '</h1><p style="margin-top:16px"><span class="status bad">✕ ' + BFP.esc(msg) + '</span></p>';
  }

  async function check(token) {
    if (!token) {
      out.innerHTML = '<h1>Verify a <em>credential.</em></h1><p class="lede">Scan the QR code on a badge, open its link, or paste the link below.</p>';
      return;
    }
    out.innerHTML = '<p class="lede">Checking…</p>';
    var res = await BFP.verifyToken(token);
    if (!res.ok) {
      fail('Not <em>verified.</em>', 'Could not verify');
      out.insertAdjacentHTML('beforeend', '<p class="lede">This credential was not issued by Blackfield Partners, or it was changed after it was issued.</p>');
      return;
    }
    var p = res.payload, status = await BFP.badgeStatus(p.id);
    if (status === 'revoked') {
      fail('Credential <em>revoked.</em>', 'Revoked by the issuer');
      out.insertAdjacentHTML('beforeend', '<p class="lede">Blackfield Partners issued this credential to ' + BFP.esc(p.n) + ', but it has since been revoked and is no longer valid.</p>');
      return;
    }
    if (status === 'unknown') {
      fail('Not <em>verified.</em>', 'Not in the issuer’s register');
      out.insertAdjacentHTML('beforeend', '<p class="lede">This credential is not in the Blackfield Partners register of issued credentials.</p>');
      return;
    }
    var url = BFP.verifyUrl(token);
    document.title = p.b + ' · ' + p.n + ' | Verified';
    out.innerHTML =
      '<div class="badge-wrap" style="margin-top:20px"><div>' + BFP.badgeSVG(p) + '</div><div>' +
      '<span class="status ok">✓ Verified credential</span>' +
      '<h1 style="font-size:clamp(32px,4vw,52px);margin-top:18px">' + BFP.esc(p.b) + '</h1>' +
      '<dl class="kv"><dt>Issued to</dt><dd>' + BFP.esc(p.n) + '</dd>' +
      '<dt>Issued by</dt><dd>' + BFP.esc(p.i || BFP.ISSUER) + '</dd>' +
      '<dt>Issue date</dt><dd>' + BFP.fmtDate(p.d, true) + '</dd>' +
      '<dt>Credential ID</dt><dd>' + BFP.esc(p.id) + '</dd>' +
      (p.x ? '<dt>Details</dt><dd>' + BFP.esc(p.x) + '</dd>' : '') +
      '<dt>Status</dt><dd>' + (status === 'active' ? 'Active, checked against the issuer’s register' : 'Signature valid') + '</dd></dl>' +
      '<div class="btns no-print">' +
        '<a class="btn" href="' + BFP.esc(BFP.linkedInUrl(p, url)) + '" target="_blank" rel="noopener noreferrer">Add to LinkedIn profile ↗</a>' +
        '<button class="btn ghost" id="dl" type="button">Download badge image</button>' +
        '<button class="btn ghost" id="cp" type="button">Copy link</button></div>' +
      '</div></div>';
    BFP.$('#dl').addEventListener('click', function () { BFP.downloadBadgePNG(p); });
    BFP.$('#cp').addEventListener('click', function () { BFP.copy(url); });
  }

  function useText(v) {
    v = String(v || '').trim();
    var m = v.match(/[?&]c=([^&#\s]+)/), token = m ? decodeURIComponent(m[1]) : v;
    if (!/^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/.test(token)) { fail('Not <em>verified.</em>', 'That is not a credential link'); window.scrollTo(0, 0); return; }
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
      if (text) useText(text); else { fail('Not <em>verified.</em>', 'No QR code found in that image'); window.scrollTo(0, 0); }
    };
    img.src = url;
  });
  addEventListener('pagehide', stopScan);

  check(new URLSearchParams(location.search).get('c'));
})();
