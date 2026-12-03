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

  document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = document.getElementById('code').value.trim(), m = v.match(/[?&]c=([^&#\s]+)/);
    var token = m ? decodeURIComponent(m[1]) : v;
    if (!/^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/.test(token)) { fail('Not <em>verified.</em>', 'That is not a credential link'); return; }
    history.replaceState(null, '', '?c=' + token);
    check(token); window.scrollTo(0, 0);
  });

  check(new URLSearchParams(location.search).get('c'));
})();
