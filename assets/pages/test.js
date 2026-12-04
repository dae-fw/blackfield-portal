(function () {
  var main = document.getElementById('main');
  var key = new URLSearchParams(location.search).get('t');
  var T = Object.prototype.hasOwnProperty.call(window.BFP_TESTS, key) ? window.BFP_TESTS[key] : null;
  var esc = BFP.esc, police = T && T.key === 'police';
  var answers = [], person = { name: '', org: '', dept: '', email: '' };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); };

  // Responses appear in a fresh order for every person, so position never hints at a preference.
  function shuffled(n) {
    var a = Array.from({ length: n }, function (_, i) { return i; });
    for (var i = n - 1; i > 0; i--) { var r = new Uint32Array(1); crypto.getRandomValues(r); var j = r[0] % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------- Two-tap picker: most likely, then least likely ----------
  function picker(it, goLabel, onDone) {
    var order = shuffled(it.opts.length), pick = { m: null, l: null }, done = false;
    var wrap = document.createElement('div'); wrap.className = 'tt';
    wrap.innerHTML =
      '<div class="tt-q"><span class="tt-step"></span><p class="tt-ask" aria-live="polite"></p></div>' +
      '<div class="tt-opts">' + order.map(function (o) {
        return '<button type="button" class="tt-opt" data-o="' + o + '"><span class="tt-text">' + esc(it.opts[o].t) + '</span><span class="tt-tag" aria-hidden="true"></span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="tt-undo" hidden>Undo</button>';
    var ask = wrap.querySelector('.tt-ask'), step = wrap.querySelector('.tt-step'), undo = wrap.querySelector('.tt-undo');
    function refresh() {
      var stage = pick.m == null ? 1 : 2;
      step.textContent = stage + ' of 2';
      ask.innerHTML = stage === 1 ? 'Which would you be <b>most</b> likely to do?' : 'And which would you be <b>least</b> likely to do?';
      wrap.classList.toggle('stage-2', stage === 2);
      wrap.querySelectorAll('.tt-opt').forEach(function (b) {
        var o = +b.dataset.o, isM = pick.m === o, isL = pick.l === o;
        b.classList.toggle('is-most', isM); b.classList.toggle('is-least', isL);
        b.querySelector('.tt-tag').textContent = isM ? 'Most likely' : isL ? 'Least likely' : '';
        b.disabled = done || isM;
        b.setAttribute('aria-label', it.opts[o].t + (isM ? ', marked most likely' : isL ? ', marked least likely' : ''));
      });
      undo.hidden = pick.m == null || done;
    }
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('.tt-opt'); if (!b || done) return;
      var o = +b.dataset.o;
      if (pick.m == null) { pick.m = o; BFP.haptic(8); refresh(); var next = wrap.querySelector('.tt-opt:not([disabled])'); if (next) next.focus({ preventScroll: true }); return; }
      if (o === pick.m) return;
      pick.l = o; done = true; BFP.haptic([8, 30, 10]); wrap.classList.add('is-done'); refresh();
      setTimeout(function () { onDone({ m: pick.m, l: pick.l }); }, reduce ? 0 : 550);
    });
    undo.addEventListener('click', function () { pick.m = null; BFP.haptic(5); refresh(); wrap.querySelector('.tt-opt').focus({ preventScroll: true }); });
    refresh();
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
    var r = { id: BFP.uid('R'), test: T.key, name: person.name, org: person.org, dept: person.dept, email: person.email, date: new Date().toISOString(),
              answers: answers, dims: s.dims, flags: s.flags };
    var saved = await BFP.saveResult(r);
    return { r: r, saved: saved };
  }

  function startForm(btnLabel) {
    return '<form id="who" autocomplete="off">' +
      '<div class="field"><label for="nm">Your name</label><input id="nm" type="text" required maxlength="60"></div>' +
      '<div class="field"><label for="og">Organization (optional)</label><input id="og" type="text" maxlength="80"></div>' +
      '<div class="field"><label for="dp">Department (optional)</label><input id="dp" type="text" maxlength="80"></div>' +
      '<div class="field"><label for="em">Email for your receipt (optional)</label><input id="em" type="email" maxlength="120" autocomplete="email" inputmode="email"></div>' +
      '<button class="btn" type="submit">' + btnLabel + '</button></form>' +
      '<p class="note" style="margin-top:18px">Sample items for demonstration. Not a validated assessment.</p>';
  }
  function onStart(next) {
    BFP.$('#who').addEventListener('submit', function (e) {
      e.preventDefault(); person.name = BFP.$('#nm').value.trim(); person.org = BFP.$('#og').value.trim(); person.dept = BFP.$('#dp').value.trim(); person.email = BFP.$('#em').value.trim(); next();
    });
    // Demo: prefill a realistic person; every field stays editable.
    var R = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var first = ['Maria', 'Jose', 'Ana', 'Mark', 'Kristine', 'John Paul', 'Angelica', 'Rafael', 'Joy', 'Carlo', 'Patricia', 'Miguel', 'Rowena', 'Jerome', 'Liza', 'Ramon'];
    var last = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Villanueva', 'Dela Cruz', 'Ramos', 'Aquino', 'Castillo', 'Navarro', 'Torres', 'Lim', 'Domingo', 'Pascual'];
    var org = T.key === 'police'
      ? R(['PNP · NCRPO', 'PNP · PRO 3', 'PNP · PRO 4A', 'PNP · PRO 7', 'PNP · PRO 11', 'PNP · PRO 6'])
      : R(['DepEd · Schools Division of Quezon City', 'DepEd · Schools Division of Cebu City', 'DepEd · Schools Division of Davao City', 'DepEd · Schools Division of Batangas', 'DepEd · Schools Division of Iloilo', 'DepEd · Schools Division of Pampanga']);
    var dept = T.key === 'police'
      ? R(['Patrol', 'Traffic', 'Investigation', 'Women and Children Protection', 'Police Community Relations'])
      : R(['Kindergarten', 'Elementary (Grade 4)', 'Junior High School, Science', 'Senior High School, Humanities', 'Special Education']);
    BFP.$('#nm').value = R(first) + ' ' + R(last); BFP.$('#og').value = org; BFP.$('#dp').value = dept;
    BFP.$('#nm').focus(); BFP.$('#nm').select();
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
    sheet.innerHTML = '<section class="sheet" aria-labelledby="q"><p class="small" style="color:#6B6A63;margin-bottom:6px">' + esc(it.scene) + '</p><h2 id="q" class="sr">Your response</h2><div id="pk"></div></section>';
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
