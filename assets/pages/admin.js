(function () {
  var $ = BFP.$, esc = BFP.esc, db = BFP.db;
  var state = { results: [], badges: [] };

  // ---------- Sign-in with password + authenticator app (database mode) ----------
  function authView(html) { $('#auth').classList.remove('hide'); $('#app').classList.add('hide'); $('#authBody').innerHTML = html; }

  async function authFlow() {
    var s = (await db.auth.getSession()).data.session;
    if (!s) return showLogin();
    var aal = (await db.auth.mfa.getAuthenticatorAssuranceLevel()).data || {};
    if (aal.currentLevel === 'aal2') return confirmAdmin();
    var f = (await db.auth.mfa.listFactors()).data || {};
    var totp = (f.totp || []).find(function (x) { return x.status === 'verified'; });
    return totp ? showChallenge(totp.id) : showEnroll();
  }

  function showLogin(msg) {
    authView('<form id="lf" style="max-width:420px" autocomplete="on">' +
      '<div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"></div>' +
      '<div class="field"><label for="pw">Password</label><input id="pw" type="password" required autocomplete="current-password"></div>' +
      '<button class="btn" type="submit">Sign in</button><p class="err small" role="alert" style="color:var(--accent);margin-top:10px">' + esc(msg || '') + '</p></form>');
    $('#em').focus();
    $('#lf').addEventListener('submit', async function (e) {
      e.preventDefault(); var btn = this.querySelector('button'); btn.disabled = true;
      var r = await db.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
      btn.disabled = false;
      if (r.error) { $('#lf .err').textContent = 'Sign-in failed. Check the email and password.'; return; }
      authFlow();
    });
  }

  // Account setup, reachable only from an invite link (?invite=...). The database also rejects sign-ups without one.
  async function showInvite(token) {
    authView('<p class="small muted">Checking your invite…</p>');
    var r = await db.rpc('invite_email', { t: token }), email = r.data;
    history.replaceState(null, '', location.pathname);
    if (r.error || !email) { showLogin('That invite link is not valid. It may have expired or already been used. Ask an admin for a new one.'); return; }
    authView('<form id="sf" style="max-width:420px" autocomplete="on"><h2 style="margin-bottom:6px">Set up your admin account</h2>' +
      '<p class="small muted" style="margin-bottom:18px">You were invited as an admin of the Blackfield Partners portal.</p>' +
      '<div class="field"><label for="sem">Email</label><input id="sem" type="email" value="' + esc(email) + '" readonly autocomplete="username"></div>' +
      '<div class="field"><label for="spw">Choose a password, at least 12 characters</label><input id="spw" type="password" minlength="12" required autocomplete="new-password"></div>' +
      '<button class="btn" type="submit">Create account</button><p class="err small" role="alert" style="color:var(--accent);margin-top:10px"></p></form>');
    $('#spw').focus();
    $('#sf').addEventListener('submit', async function (e) {
      e.preventDefault(); var btn = this.querySelector('button'); btn.disabled = true;
      var u = await db.auth.signUp({ email: email, password: $('#spw').value, options: { data: { invite: token }, emailRedirectTo: location.origin + location.pathname } });
      btn.disabled = false;
      if (u.error) { $('#sf .err').textContent = u.error.message; return; }
      if (u.data.session) { authFlow(); return; }
      authView('<p>Almost done. Check your inbox for a confirmation email, open the link, then sign in here.</p><div class="btns" style="margin-top:14px"><button class="btn" id="bl" type="button">Go to sign-in</button></div>');
      $('#bl').addEventListener('click', function () { showLogin(); });
    });
  }

  function codeForm(intro, onCode) {
    authView(intro + '<form id="cf" style="max-width:320px;margin-top:16px" autocomplete="off">' +
      '<div class="field"><label for="otp">6-digit code from your authenticator app</label>' +
      '<input id="otp" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code"></div>' +
      '<button class="btn" type="submit">Verify</button> <button class="btn ghost" type="button" id="so">Sign out</button>' +
      '<p class="err small" role="alert" style="color:var(--accent);margin-top:10px"></p></form>');
    $('#otp').focus();
    $('#so').addEventListener('click', signOut);
    $('#cf').addEventListener('submit', async function (e) {
      e.preventDefault(); var err = await onCode($('#otp').value.trim());
      if (err) { $('#cf .err').textContent = 'That code did not work. Try the next one.'; $('#otp').value = ''; } else { authFlow(); }
    });
  }

  function showChallenge(factorId) {
    codeForm('<p>Enter the current code from your authenticator app.</p>', async function (code) {
      var r = await db.auth.mfa.challengeAndVerify({ factorId: factorId, code: code }); return r.error;
    });
  }

  async function showEnroll() {
    var old = (await db.auth.mfa.listFactors()).data || {};
    for (var i = 0; i < (old.all || []).length; i++) { if (old.all[i].status !== 'verified') await db.auth.mfa.unenroll({ factorId: old.all[i].id }); }
    var r = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Blackfield admin' });
    if (r.error) { showLogin('Could not start two-factor setup: ' + r.error.message); return; }
    var t = r.data.totp;
    codeForm('<p>Set up two-factor sign-in once. Scan this with Google Authenticator, Microsoft Authenticator, or 1Password, then enter the code.</p>' +
      '<div class="badge-wrap" style="grid-template-columns:auto 1fr;gap:20px;margin-top:16px;align-items:center">' +
      '<img src="' + esc(t.qr_code) + '" alt="Two-factor setup QR code" width="180" height="180" style="background:#fff;padding:8px">' +
      '<p class="small muted">Can’t scan? Enter this key in the app:<br><code style="word-break:break-all">' + esc(t.secret) + '</code></p></div>',
      async function (code) { var v = await db.auth.mfa.challengeAndVerify({ factorId: r.data.id, code: code }); return v.error; });
  }

  async function confirmAdmin() {
    await db.rpc('claim_admin_invite');
    var r = await db.rpc('is_admin');
    if (r.error || r.data !== true) {
      authView('<p>This account is signed in but is not an admin. Ask an admin to invite this email address.</p><div class="btns" style="margin-top:14px"><button class="btn ghost" id="so" type="button">Sign out</button></div>');
      $('#so').addEventListener('click', signOut); return;
    }
    var u = (await db.auth.getUser()).data.user;
    $('#auth').classList.add('hide'); $('#app').classList.remove('hide');
    state.me = u.id; state.super = (await db.rpc('is_super')).data === true;
    $('#sessionBar').innerHTML = '<span class="status ok">✓ Signed in with two-factor: ' + esc(u.email) + (state.super ? ' · Super admin' : ' · Admin') + '</span><button class="btn ghost small" id="so" type="button">Sign out</button>';
    $('#so').addEventListener('click', signOut);
    startApp();
  }

  async function signOut() { await db.auth.signOut(); location.reload(); }

  // ---------- Signing key ----------
  async function keyStatus() {
    // With the database, badges are signed on the server; no key on this laptop.
    if (db) { $('#keySec').classList.add('hide'); $('#issueBtn').disabled = false; $('#issueNote').textContent = ''; return; }
    var el = $('#keyStatus'), has = await BFP.getSigner();
    if (has) {
      el.innerHTML = '<p><span class="status ok">✓ Signing key loaded on this laptop, locked so it cannot be read back</span></p>' +
        '<div class="btns" style="margin-top:10px"><button class="btn ghost small" id="rmKey" type="button">Remove key from this laptop</button></div>';
      $('#rmKey').addEventListener('click', async function () { if (confirm('Remove the signing key from this browser?')) { await BFP.removeSignerKey(); keyStatus(); } });
      $('#issueBtn').disabled = false; $('#issueNote').textContent = '';
    } else {
      el.innerHTML = '<div class="callout"><p>To issue badges, import the private signing key once. It is stored locked in this browser, cannot be read back by any script, and is never uploaded.</p>' +
        '<div class="btns" style="margin-top:12px"><label class="btn small" for="keyFile">Import signing key file</label>' +
        '<input id="keyFile" type="file" accept="application/json" class="hide"></div></div>';
      $('#keyFile').addEventListener('change', async function (e) {
        try { await BFP.setSignerKey(JSON.parse(await e.target.files[0].text())); e.target.value = ''; BFP.toast('Signing key loaded'); keyStatus(); }
        catch (err) { alert(err.message || 'Could not read that file.'); }
      });
      $('#issueBtn').disabled = true; $('#issueNote').textContent = 'Import the signing key above to issue badges.';
    }
  }

  // ---------- Data ----------
  async function loadData() {
    if (db) {
      var r = await db.from('results').select('id,test,name,org,department,dims,flags,created_at').order('created_at', { ascending: false }).limit(500);
      var b = await db.from('badges').select('*').order('issued_at', { ascending: false }).limit(500);
      if (r.error || b.error) { BFP.toast('Could not load data from the server'); }
      state.results = (r.data || []).map(function (d) { return { id: d.id, test: d.test, name: d.name, org: d.org, dept: d.department, date: d.created_at, dims: d.dims, flags: d.flags }; });
      state.badges = (b.data || []).map(function (d) { return { id: d.id, token: d.token, payload: d.payload, email: d.email, revoked: !!d.revoked_at, revokedAt: d.revoked_at, emailedAt: d.emailed_at }; });
    } else {
      state.results = BFP.results();
      state.badges = BFP.badges();
    }
    renderResults(); renderBadges();
  }

  function shareBlock(b) {
    var url = BFP.verifyUrl(b.token), p = b.payload;
    var subject = 'Your Blackfield Partners credential: ' + p.b;
    var body = 'Hi ' + p.n + ',\n\nYour credential "' + p.b + '" has been issued by Blackfield Partners.\n\nView and verify it here:\n' + url +
      '\n\nFrom that page you can add it to your LinkedIn profile or download the badge image.\n\nBlackfield Partners';
    return '<div class="badge-wrap"><div>' + BFP.badgeSVG(p) + '</div><div>' +
      (b.revoked ? '<span class="status bad">✕ Revoked</span>' : '<span class="status ok">✓ Signed and issued</span>') +
      '<h2 style="margin-top:14px">' + esc(p.b) + '</h2>' +
      '<dl class="kv"><dt>Issued to</dt><dd>' + esc(p.n) + '</dd><dt>Date</dt><dd>' + BFP.fmtDate(p.d, true) + '</dd><dt>Credential ID</dt><dd>' + esc(p.id) + '</dd></dl>' +
      '<div class="badge-wrap" style="grid-template-columns:auto 1fr;gap:20px;align-items:center"><div class="qr" data-qr="' + esc(url) + '"></div>' +
      '<p class="small muted">Scan to open the verification page.</p></div>' +
      '<div class="btns" style="margin-top:18px">' +
        '<a class="btn" href="mailto:' + encodeURIComponent(b.email || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body) + '">Send by email</a>' +
        '<a class="btn ghost" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open verification page ↗</a>' +
        '<button class="btn ghost" type="button" data-copy="' + esc(url) + '">Copy link</button>' +
        '<button class="btn ghost" type="button" data-png="' + esc(b.id) + '">Download image</button>' +
      '</div></div></div>';
  }
  // Email a badge through the server; shows the real reason if it fails.
  async function emailBadge(id, email) {
    var m = await db.functions.invoke(BFP.FN.notify, { body: { kind: 'badge', badge_id: id } });
    if (!m.error) { BFP.toast('Badge emailed to ' + email); return true; }
    var why = m.error.message;
    try { var j = await m.error.context.json(); if (j && j.error) why = j.error; } catch (_) {}
    alert('The badge is issued, but the email did not send.\n\nReason: ' + why);
    return false;
  }
  function showShare(b) {
    var box = $('#issued'); box.innerHTML = shareBlock(b); box.classList.remove('hide');
    box.querySelectorAll('[data-qr]').forEach(function (el) { BFP.qrInto(el, el.dataset.qr); });
    box.querySelectorAll('[data-copy]').forEach(function (el) { el.addEventListener('click', function () { BFP.copy(el.dataset.copy); }); });
    box.querySelectorAll('[data-png]').forEach(function (el) { el.addEventListener('click', function () { BFP.downloadBadgePNG(b.payload); }); });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderResults() {
    var rs = state.results, el = $('#results');
    if (!rs.length) { el.innerHTML = '<p class="empty">No results yet.</p>'; return; }
    el.innerHTML = '<table><thead><tr><th>Name</th><th>Test</th><th>Date</th><th>Flags</th><th></th></tr></thead><tbody>' +
      rs.map(function (r) {
        var T = window.BFP_TESTS[r.test];
        return '<tr><td>' + esc(r.name) + ((r.org || r.dept) ? '<div class="small muted">' + esc([r.org, r.dept].filter(Boolean).join(' · ')) + '</div>' : '') + '</td><td>' + esc(T ? T.short : r.test) + '</td>' +
          '<td>' + BFP.fmtDate(r.date) + '</td><td>' + ((r.flags || []).length || '–') + '</td>' +
          '<td><div class="btns"><a class="btn ghost small" href="../report/?id=' + encodeURIComponent(r.id) + '">Report</a>' +
          '<button class="btn ghost small" type="button" data-issue="' + esc(r.id) + '">Issue badge</button>' +
          '<button class="btn ghost small" type="button" data-del="' + esc(r.id) + '" aria-label="Delete result for ' + esc(r.name) + '">Delete</button></div></td></tr>';
      }).join('') + '</tbody></table>';
    el.querySelectorAll('[data-issue]').forEach(function (b) { b.addEventListener('click', function () { prefill(b.dataset.issue); }); });
    el.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Delete this result permanently?')) return;
        if (db) { var r = await db.from('results').delete().eq('id', b.dataset.del); if (r.error) { alert('Could not delete: ' + r.error.message); return; } }
        else { BFP.deleteResultLocal(b.dataset.del); }
        loadData();
      });
    });
  }

  function renderBadges() {
    var bs = state.badges, el = $('#badges');
    if (!bs.length) { el.innerHTML = '<p class="empty">No badges issued yet.</p>'; return; }
    el.innerHTML = '<table><thead><tr><th>Recipient</th><th>Badge</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>' +
      bs.map(function (b) {
        return '<tr><td>' + esc(b.payload.n) + (b.email ? '<div class="small muted">' + esc(b.email) + '</div>' : '') + '</td><td>' + esc(b.payload.b) + '</td>' +
          '<td>' + BFP.fmtDate(b.payload.d) + '</td><td>' + (b.revoked ? '<span class="status bad">Revoked</span>' : '<span class="status ok">Active</span>') + '</td><td><div class="btns">' +
          '<button class="btn ghost small" type="button" data-show="' + esc(b.id) + '">Share</button>' +
          (db && b.email && !b.revoked && !b.emailedAt ? '<button class="btn ghost small" type="button" data-mail="' + esc(b.id) + '">Email badge</button>' : '') +
          (db && !b.revoked ? '<button class="btn ghost small" type="button" data-revoke="' + esc(b.id) + '">Revoke</button>' : '') +
          (db && b.revoked ? '<button class="btn ghost small" type="button" data-restore="' + esc(b.id) + '">Restore</button>' : '') +
          '<button class="btn ghost small" type="button" data-delbadge="' + esc(b.id) + '" aria-label="Delete badge for ' + esc(b.payload.n) + '">Delete</button>' +
          '</div></td></tr>';
      }).join('') + '</tbody></table>' +
      (db ? '' : '<p class="note">Local mode: revoking needs the database connection.</p>');
    el.querySelectorAll('[data-show]').forEach(function (btn) {
      btn.addEventListener('click', function () { showShare(state.badges.find(function (x) { return x.id === btn.dataset.show; })); });
    });
    el.querySelectorAll('[data-mail]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var b = state.badges.find(function (x) { return x.id === btn.dataset.mail; });
        btn.disabled = true;
        if (await emailBadge(b.id, b.email)) loadData(); else btn.disabled = false;
      });
    });
    el.querySelectorAll('[data-delbadge]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var b = state.badges.find(function (x) { return x.id === btn.dataset.delbadge; });
        if (!confirm('Delete the badge for ' + b.payload.n + ' (' + b.id + ') permanently?\n\nIt is removed from the register, and its link and QR code will no longer verify. This cannot be undone. To stop it verifying but keep a record, use Revoke instead.')) return;
        if (db) { var r = await db.from('badges').delete().eq('id', b.id); if (r.error) { alert('Could not delete: ' + r.error.message); return; } }
        else { BFP.deleteBadgeLocal(b.id); }
        BFP.toast('Badge deleted'); loadData();
      });
    });
    el.querySelectorAll('[data-revoke]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var reason = prompt('Revoke this badge? Its verification page will show "Revoked" right away.\n\nReason (optional):', '');
        if (reason === null) return;
        var r = await db.from('badges').update({ revoked_at: new Date().toISOString(), revoked_reason: reason.slice(0, 200) || null }).eq('id', btn.dataset.revoke);
        if (r.error) { alert('Could not revoke: ' + r.error.message); return; }
        BFP.toast('Badge revoked'); loadData();
      });
    });
    el.querySelectorAll('[data-restore]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Restore this badge so it verifies again?')) return;
        var r = await db.from('badges').update({ revoked_at: null, revoked_reason: null }).eq('id', btn.dataset.restore);
        if (r.error) { alert('Could not restore: ' + r.error.message); return; }
        BFP.toast('Badge restored'); loadData();
      });
    });
  }

  // ---------- Guest codes (database mode) ----------
  async function loadCodes() {
    var r = await db.from('access_codes').select('code_hash,label,active,created_at').order('created_at', { ascending: false });
    var el = $('#codes');
    if (r.error) { el.innerHTML = '<p class="empty">Could not load guest codes.</p>'; return; }
    if (!r.data.length) { el.innerHTML = '<p class="empty">No guest PINs yet. Add one so attendees can open the portal.</p>'; return; }
    el.innerHTML = '<table><thead><tr><th>Label</th><th>Added</th><th>Status</th><th></th></tr></thead><tbody>' +
      r.data.map(function (c) {
        return '<tr><td>' + esc(c.label || '') + '</td><td>' + BFP.fmtDate(c.created_at) + '</td><td>' +
          (c.active ? '<span class="status ok">On</span>' : '<span class="status bad">Off</span>') + '</td><td>' +
          '<button class="btn ghost small" type="button" data-code="' + esc(c.code_hash) + '" data-on="' + (c.active ? '0' : '1') + '">' + (c.active ? 'Turn off' : 'Turn on') + '</button></td></tr>';
      }).join('') + '</tbody></table><p class="note">PINs are stored only as fingerprints. Write a PIN down when you create it: it cannot be shown again.</p>';
    el.querySelectorAll('[data-code]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var r2 = await db.from('access_codes').update({ active: b.dataset.on === '1' }).eq('code_hash', b.dataset.code);
        if (r2.error) { alert(r2.error.message); return; } loadCodes();
      });
    });
  }
  async function sha256Hex(t) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return Array.from(new Uint8Array(buf), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  // ---------- Admins and invites ----------
  async function loadAdmins() {
    var a = await db.from('admins').select('user_id,email,role,created_at').order('created_at');
    var el = $('#admins');
    if (a.error) { el.innerHTML = '<p class="empty">Could not load admins. Run the latest database update.</p>'; return; }
    el.innerHTML = '<table><thead><tr><th>Email</th><th>Role</th><th>Since</th><th></th></tr></thead><tbody>' +
      a.data.map(function (x) {
        var me = x.user_id === state.me;
        return '<tr><td>' + esc(x.email || '') + (me ? ' <span class="small muted">(you)</span>' : '') + '</td><td>' + (x.role === 'super' ? 'Super admin' : 'Admin') + '</td><td>' + BFP.fmtDate(x.created_at) + '</td><td>' +
          (state.super && !me ? '<button class="btn ghost small" type="button" data-rm="' + esc(x.user_id) + '" data-em="' + esc(x.email || '') + '">Remove</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    el.querySelectorAll('[data-rm]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Remove ' + b.dataset.em + ' as an admin? They will lose access right away.')) return;
        var r = await db.from('admins').delete().eq('user_id', b.dataset.rm);
        if (r.error) { alert('Could not remove: ' + r.error.message); return; }
        BFP.toast('Admin removed'); loadAdmins();
      });
    });
    var inv = await db.from('admin_invites').select('email,created_at,expires_at,accepted_at').is('accepted_at', null).order('created_at', { ascending: false });
    var ie = $('#invites');
    if (inv.error || !inv.data.length) { ie.innerHTML = ''; return; }
    ie.innerHTML = '<table><thead><tr><th>Invited</th><th>Expires</th><th></th></tr></thead><tbody>' +
      inv.data.map(function (x) {
        var expired = new Date(x.expires_at) < new Date();
        return '<tr><td>' + esc(x.email) + '</td><td>' + (expired ? '<span class="status bad">Expired</span>' : BFP.fmtDate(x.expires_at)) + '</td><td>' +
          '<button class="btn ghost small" type="button" data-cx="' + esc(x.email) + '">Cancel</button></td></tr>';
      }).join('') + '</tbody></table>';
    ie.querySelectorAll('[data-cx]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var r = await db.from('admin_invites').delete().eq('email', b.dataset.cx);
        if (r.error) { alert(r.error.message); return; } loadAdmins();
      });
    });
  }
  function inviteMessage(email, link) {
    var body = 'Hi,\n\nYou have been invited as an admin of the Blackfield Partners portal.\n\nSet up your account here (the link works once and expires in 7 days):\n' + link + '\n\nYou will choose a password, then set up two-factor sign-in with an authenticator app such as Google Authenticator.\n\nBlackfield Partners';
    return 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent('Admin invite: Blackfield Partners portal') + '&body=' + encodeURIComponent(body);
  }

  // ---------- Issue ----------
  function prefill(resultId) {
    var r = state.results.find(function (x) { return x.id === resultId; }) || BFP.getResult(resultId); if (!r) return;
    var T = window.BFP_TESTS[r.test];
    $('#bn').value = r.name; $('#br').value = r.id;
    if (T) { $('#bt').value = T.badge; $('#bx').value = 'Completed the ' + T.short.toLowerCase() + ' on ' + BFP.fmtDate(r.date, true) + '.'; }
    $('#issue').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#be').focus();
  }

  function startApp() {
    keyStatus();
    $('#bd').value = BFP.today();
    $('#bt').addEventListener('change', function () { $('#customWrap').classList.toggle('hide', this.value !== '__custom'); });


    if (db) {
      $('#adminsSec').classList.remove('hide'); loadAdmins();
      $('#inviteForm').addEventListener('submit', async function (e) {
        e.preventDefault(); var email = $('#invEmail').value.trim().toLowerCase();
        var bytes = crypto.getRandomValues(new Uint8Array(24)), token = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        await db.from('admin_invites').delete().eq('email', email).is('accepted_at', null);
        var r = await db.from('admin_invites').insert({ email: email, invited_by: state.me, token_hash: await sha256Hex(token), expires_at: new Date(Date.now() + 7 * 864e5).toISOString() });
        if (r.error) { alert('Could not invite: ' + r.error.message); return; }
        this.reset(); loadAdmins();
        var link = location.origin + location.pathname + '?invite=' + token;
        $('#inviteOut').innerHTML = '<div class="callout"><p><b>Invite link for ' + esc(email) + '</b>. It works once and expires in 7 days. Send it only to them.</p>' +
          '<p class="small" style="word-break:break-all;margin-top:8px">' + esc(link) + '</p><div class="btns" style="margin-top:12px">' +
          '<a class="btn small" href="' + esc(inviteMessage(email, link)) + '">Send by email</a><button class="btn ghost small" type="button" id="cpInv">Copy link</button></div></div>';
        $('#cpInv').addEventListener('click', function () { BFP.copy(link); });
      });
      $('#codesSec').classList.remove('hide'); loadCodes();
      $('#codeForm').addEventListener('submit', async function (e) {
        e.preventDefault(); var code = $('#newCode').value.trim(), label = $('#newLabel').value.trim();
        if (!/^[0-9]{6}$/.test(code)) { alert('Use exactly 6 digits.'); return; }
        var r = await db.from('access_codes').insert({ code_hash: await sha256Hex(code), label: label });
        if (r.error) { alert(r.error.code === '23505' ? 'That code already exists.' : r.error.message); return; }
        this.reset(); BFP.toast('Guest PIN added'); loadCodes();
      });
    }

    $('#issue').addEventListener('submit', async function (e) {
      e.preventDefault();
      var title = $('#bt').value === '__custom' ? $('#bc').value.trim() : $('#bt').value;
      if (!title) { $('#bc').focus(); return; }
      var btn = $('#issueBtn'); btn.disabled = true;
      try {
        var b;
        if (db) {
          // Signed and saved to the register on the server, so the key never leaves it.
          var r = await db.functions.invoke(BFP.FN.issue, { body: { name: $('#bn').value.trim(), title: title, date: $('#bd').value,
            details: $('#bx').value.trim(), email: $('#be').value.trim(), result_id: $('#br').value || '' } });
          if (r.error) {
            var msg = r.error.message;
            try { var j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
            throw new Error(msg);
          }
          b = { id: r.data.payload.id, token: r.data.token, payload: r.data.payload, email: $('#be').value.trim(), revoked: false };
          if (b.email) emailBadge(b.id, b.email);
        } else {
          var payload = { v: 1, id: BFP.uid('BFP'), n: $('#bn').value.trim(), b: title, d: $('#bd').value, i: BFP.ISSUER };
          var x = $('#bx').value.trim(); if (x) payload.x = x;
          b = { id: payload.id, token: await BFP.signBadge(payload), payload: payload, email: $('#be').value.trim(), revoked: false };
          BFP.saveBadgeLocal(b);
        }
        showShare(b);
        this.reset(); $('#bd').value = BFP.today(); $('#customWrap').classList.add('hide'); loadData();
      } catch (err) { alert(err.message); }
      finally { btn.disabled = false; keyStatus(); }
    });

    loadData().then(function () { var issue = new URLSearchParams(location.search).get('issue'); if (issue) prefill(issue); });
  }

  if (db) {
    // Connected: go straight to email, password, and two-factor sign-in.
    $('#main').hidden = false;
    $('#modeLine').textContent = '';
    var invite = new URLSearchParams(location.search).get('invite');
    if (invite && /^[0-9a-f]{48}$/.test(invite)) showInvite(invite); else authFlow();
  } else BFP.gate('admin').then(function () {
    $('#main').hidden = false;
    {
      $('#modeLine').textContent = 'Local mode: not connected to the database.';
      $('#app').classList.remove('hide'); startApp();
    }
  });
})();
