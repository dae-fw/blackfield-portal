(function () {
  var main = document.getElementById('main');
  var key = new URLSearchParams(location.search).get('t');
  var T = Object.prototype.hasOwnProperty.call(window.BFP_TESTS, key) ? window.BFP_TESTS[key] : null;
  var esc = BFP.esc, police = T && T.key === 'police';
  var answers = [], person = { name: '', org: '' };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); };

  // Responses appear in a fresh order for every person, so position never hints at a preference.
  function shuffled(n) {
    var a = Array.from({ length: n }, function (_, i) { return i; });
    for (var i = n - 1; i > 0; i--) { var r = new Uint32Array(1); crypto.getRandomValues(r); var j = r[0] % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------- Most / least picker, shared by both tests ----------
  function picker(it, goLabel, onDone) {
    var order = shuffled(it.opts.length), pick = { m: null, l: null };
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="ml-head" aria-hidden="true"><span>Response</span><span><b>Most</b><b>Least</b></span></div>' +
      '<div class="ml">' + order.map(function (o, n) {
        return '<div class="ml-row" data-o="' + o + '"><p>' + esc(it.opts[o].t) + '</p>' +
          '<div class="ml-tg" role="group" aria-label="Response ' + (n + 1) + '">' +
          '<button type="button" class="m" aria-pressed="false" data-o="' + o + '">Most</button>' +
          '<button type="button" class="l" aria-pressed="false" data-o="' + o + '">Least</button></div></div>';
      }).join('') + '</div>' +
      '<div class="ml-foot"><span class="ml-hint" aria-live="polite">Mark one most likely and one least likely.</span>' +
      '<button type="button" class="ml-go" disabled>' + esc(goLabel) + '</button></div>';
    var go = wrap.querySelector('.ml-go'), hint = wrap.querySelector('.ml-hint');
    function refresh() {
      wrap.querySelectorAll('.ml-row').forEach(function (row) {
        var o = +row.dataset.o;
        row.classList.toggle('is-most', pick.m === o); row.classList.toggle('is-least', pick.l === o);
        row.querySelector('.m').setAttribute('aria-pressed', String(pick.m === o));
        row.querySelector('.l').setAttribute('aria-pressed', String(pick.l === o));
      });
      var ready = pick.m != null && pick.l != null; go.disabled = !ready;
      hint.textContent = ready ? 'Ready.' : pick.m == null && pick.l == null ? 'Mark one most likely and one least likely.' : pick.m == null ? 'Now mark the one you are most likely to do.' : 'Now mark the one you are least likely to do.';
    }
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('.ml-tg button'); if (!b) return;
      var o = +b.dataset.o;
      if (b.classList.contains('m')) { pick.m = pick.m === o ? null : o; if (pick.l === o) pick.l = null; }
      else { pick.l = pick.l === o ? null : o; if (pick.m === o) pick.m = null; }
      refresh();
    });
    go.addEventListener('click', function () { if (!go.disabled) onDone({ m: pick.m, l: pick.l }); });
    return wrap;
  }

  // ---------- Scoring: most minus least, scaled to 0–100 per dimension ----------
  function score() {
    var dims = {}, flags = [];
    Object.keys(T.dims).forEach(function (d) { dims[d] = { got: 0, min: 0, max: 0 }; });
    T.items.forEach(function (it, i) {
      Object.keys(T.dims).forEach(function (d) {
        if (!it.opts.some(function (o) { return o.s[d] != null; })) return;
        var v = it.opts.map(function (o) { return o.s[d] != null ? o.s[d] : 1; });
        var hi = Math.max.apply(null, v), lo = Math.min.apply(null, v);
        dims[d].max += hi - lo; dims[d].min += lo - hi;
        dims[d].got += v[answers[i].m] - v[answers[i].l];
      });
    });
    Object.keys(dims).forEach(function (d) {
      var x = dims[d], span = x.max - x.min;
      x.pct = span ? Math.round((x.got - x.min) / span * 100) : 50;
      if (x.pct < 40) flags.push({ dim: d, text: T.dims[d].flag });
    });
    return { dims: dims, flags: flags };
  }

  async function save() {
    var s = score();
    var r = { id: BFP.uid('R'), test: T.key, name: person.name, org: person.org, date: new Date().toISOString(),
              answers: answers, dims: s.dims, flags: s.flags };
    var saved = await BFP.saveResult(r);
    return { r: r, saved: saved };
  }

  function startForm(btnLabel) {
    return '<form id="who" autocomplete="off">' +
      '<div class="field"><label for="nm">Your name</label><input id="nm" type="text" required maxlength="60"></div>' +
      '<div class="field"><label for="og">Organization (optional)</label><input id="og" type="text" maxlength="80"></div>' +
      '<button class="btn" type="submit">' + btnLabel + '</button></form>' +
      '<p class="note" style="margin-top:18px">Sample items for demonstration. Not a validated assessment.</p>';
  }
  function onStart(next) {
    BFP.$('#who').addEventListener('submit', function (e) {
      e.preventDefault(); person.name = BFP.$('#nm').value.trim(); person.org = BFP.$('#og').value.trim(); next();
    });
    BFP.$('#nm').focus();
  }

  // ======================= Police: dispatch console =======================
  function pStart() {
    main.innerHTML = '<div class="cons"><div class="start start-card" style="padding-top:28px">' +
      '<span class="eyebrow">Behavioral test · Uniformed personnel</span><h1>Start of shift</h1>' +
      '<p class="lede">' + esc(T.intro) + '</p>' + startForm('Go on duty →') + '</div></div>';
    onStart(function () { pShow(0); });
  }

  function pTop(i, total) {
    return '<div class="cons-top"><span><b>DISPATCH</b> · Mobile 14 · ' + esc(person.name) + '</span>' +
      '<span class="live"><i aria-hidden="true"></i>On duty · ' + (i < total ? 'Incident ' + (i + 1) + ' of ' + total : 'Shift complete') + '</span></div>' +
      '<div class="cons-ticks" aria-hidden="true">' + T.items.map(function (_, j) { return '<i class="' + (j < i ? 'done' : j === i ? 'now' : '') + '"></i>'; }).join('') + '</div>';
  }

  function pShow(i) {
    if (i >= T.items.length) return pFinish();
    var it = T.items[i], n = T.items.length;
    var log = it.log.map(function (l, k) {
      return '<li class="' + l[0] + '" style="animation-delay:' + (reduce ? 0 : k * 0.45) + 's"><span>' + esc(it.time) + '</span><p><b>' + l[0] + '</b>' + esc(l[1]) + '</p></li>';
    }).join('');
    main.innerHTML = '<div class="cons">' + pTop(i, n) +
      '<div class="cons-grid">' +
        '<section class="panel" aria-labelledby="inc"><h2 id="inc">Incident</h2>' +
          '<p class="inc-id">#24-' + String(187 + i).padStart(4, '0') + '</p>' +
          '<dl class="inc-meta"><dt>Time</dt><dd>' + esc(it.time) + '</dd><dt>Location</dt><dd>' + esc(it.loc) + '</dd>' +
          '<dt>Priority</dt><dd><span class="pri p' + it.pri + '">P' + it.pri + '</span></dd></dl>' +
          '<ul class="log" aria-label="Radio log">' + log + '</ul></section>' +
        '<section class="panel" aria-labelledby="resp"><h2 id="resp">Your response</h2>' +
          '<p class="sit" tabindex="-1">' + esc(it.scene) + '</p><div id="pk"></div></section>' +
      '</div></div>';
    BFP.$('#pk').appendChild(picker(it, 'Log response', function (a) { answers[i] = a; pShow(i + 1); }));
    window.scrollTo(0, 0); BFP.$('.sit').focus({ preventScroll: true });
  }

  async function pFinish() {
    main.innerHTML = '<div class="cons">' + pTop(T.items.length, T.items.length) +
      '<section class="panel"><div class="loader" role="status"><span></span><span></span><span></span><span></span><b class="sr">Saving</b></div></section></div>';
    var res = await save();
    main.innerHTML = '<div class="cons">' + pTop(T.items.length, T.items.length) +
      '<section class="panel start-card"><h2>Shift complete</h2><p class="inc-id">Thank you, ' + esc(person.name) + '.</p>' +
      '<p class="lede" style="color:#9AA8BA;margin-top:10px;font-size:16px">Your responses were scored the same way for every person. Any patterns flagged go to a trained reviewer.</p>' +
      (BFP.db && res.saved.saved !== 'database' ? '<p class="small" style="margin-top:10px;color:#7D8BA0">Saved on this device only.</p>' : '') +
      '<div class="btns" style="margin-top:22px"><a class="btn" href="../report/?id=' + encodeURIComponent(res.r.id) + '">View report →</a><a class="btn ghost" href="../">Done</a></div></section></div>';
  }

  // ======================= Teachers: message thread =======================
  var tb, sheet;
  function tStart() {
    main.innerHTML = '<div class="thr"><div class="start start-card">' +
      '<span class="eyebrow">Scenario activity · Teachers</span><h1>Your school day</h1>' +
      '<p class="lede">' + esc(T.intro) + '</p>' + startForm('Start the day →') + '</div></div>';
    onStart(function () {
      main.innerHTML = '<div class="thr"><div class="thr-head"><div class="ava" aria-hidden="true">' + esc((person.name[0] || 'T').toUpperCase()) + '</div>' +
        '<div><b>Your messages</b><span>Grade 5 adviser · Room 12</span></div><span class="prog" id="prog"></span></div>' +
        '<div class="thr-body" id="tb" aria-live="polite"></div><div id="sheet"></div></div>';
      tb = BFP.$('#tb'); sheet = BFP.$('#sheet'); tShow(0);
    });
  }
  function add(html) { tb.insertAdjacentHTML('beforeend', html); var el = tb.lastElementChild; el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' }); return el; }

  async function tShow(i) {
    if (i >= T.items.length) return tFinish();
    var it = T.items[i];
    BFP.$('#prog').textContent = (i + 1) + ' of ' + T.items.length;
    add('<span class="day-chip">' + esc(it.setting) + '</span>');
    add('<p class="from"><em>' + esc(it.from) + '</em> · ' + esc(it.role) + ' · ' + esc(it.via) + '</p>');
    for (var k = 0; k < it.msgs.length; k++) {
      var typing = add('<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>');
      await wait(650); typing.remove();
      add('<p class="bub in">' + esc(it.msgs[k]) + '</p>');
      await wait(250);
    }
    add('<p class="sys">' + esc(it.note) + '</p>');
    await wait(300);
    sheet.innerHTML = '<section class="sheet" aria-labelledby="q"><p class="small" style="color:#6B6A63;margin-bottom:6px">' + esc(it.scene) + '</p><h2 id="q">What would you do?</h2><div id="pk"></div></section>';
    BFP.$('#pk').appendChild(picker(it, 'Send', function (a) {
      answers[i] = a; sheet.innerHTML = '';
      add('<p class="bub out">' + esc(it.opts[a.m].t) + '</p>');
      setTimeout(function () { tShow(i + 1); }, reduce ? 0 : 500);
    }));
    sheet.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  async function tFinish() {
    BFP.$('#prog').textContent = 'Done';
    add('<span class="day-chip">End of the day</span>');
    sheet.innerHTML = '<section class="sheet"><div class="loader" role="status"><span></span><span></span><span></span><span></span><b class="sr">Saving</b></div></section>';
    var res = await save();
    sheet.innerHTML = '<section class="sheet"><h2>Thank you, ' + esc(person.name) + '.</h2>' +
      '<p style="color:#57564F;font-size:15px">Your choices were scored in the background. Anything flagged goes confidentially to a trained reviewer, and a flag never triggers an automatic decision.</p>' +
      (BFP.db && res.saved.saved !== 'database' ? '<p class="small" style="margin-top:8px;color:#8A867C">Saved on this device only.</p>' : '') +
      '<div class="btns" style="margin-top:18px"><a class="btn" href="../report/?id=' + encodeURIComponent(res.r.id) + '">View report →</a><a class="btn ghost" href="../">Done</a></div></section>';
    sheet.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  BFP.gate('guest').then(function () {
    main.hidden = false;
    if (!T) { main.innerHTML = '<div class="wrap"><h1>Test not found</h1><p class="lede"><a href="../">Back</a></p></div>'; return; }
    document.body.classList.remove('cr');
    document.body.classList.add(police ? 't-police' : 't-teacher');
    document.title = T.title + ' | Blackfield Partners';
    (police ? pStart : tStart)();
  });
})();
