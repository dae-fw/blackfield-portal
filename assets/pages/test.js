(function () {
  var main = document.getElementById('main');
  var key = new URLSearchParams(location.search).get('t');
  var T = Object.prototype.hasOwnProperty.call(window.BFP_TESTS, key) ? window.BFP_TESTS[key] : null;
  var answers = [], person = { name: '', org: '' }, order = [];
  var esc = BFP.esc, police = T && T.key === 'police';

  var SHIELD = '<svg class="shield" viewBox="0 0 34 40" aria-hidden="true"><path d="M17 2 L31 7 V19 C31 28 24.5 34.5 17 38 C9.5 34.5 3 28 3 19 V7 Z" fill="none" stroke="#D4AF37" stroke-width="2"/><path d="M11 20 L15.5 24.5 L23.5 15.5" fill="none" stroke="#D4AF37" stroke-width="2"/></svg>';

  // Answers appear in a fresh order for every person, so position never hints at a preference.
  function shuffled(n) {
    var a = Array.from({ length: n }, function (_, i) { return i; });
    for (var i = n - 1; i > 0; i--) { var r = new Uint32Array(1); crypto.getRandomValues(r); var j = r[0] % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function band(inner) { return '<div class="tst-band"><div class="tst-inner">' + inner + '</div></div>'; }
  function body(inner) { return '<div class="tst-body"><div class="tst-inner">' + inner + '</div></div>'; }

  function progress(i) {
    if (police) {
      return '<div class="segs" aria-hidden="true">' + T.items.map(function (_, j) { return '<i class="' + (j <= i ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    }
    return '<div class="day" aria-hidden="true">' + T.items.map(function (it, j) {
      return '<span class="' + (j < i ? 'past' : j === i ? 'now' : '') + '">' + esc(it.setting) + '</span>';
    }).join('') + '</div>';
  }

  function start() {
    if (!T) { main.innerHTML = body('<h1>Test not found</h1><p class="lede"><a href="../">Back</a></p>'); return; }
    document.body.classList.add(police ? 't-police' : 't-teacher');
    document.title = T.title + ' | Blackfield Partners';
    main.innerHTML =
      band((police ? '<div class="head-row">' + SHIELD + '<span class="kicker">Behavioral test</span></div>' : '<span class="kicker">Scenario activity</span>') +
        '<h1 style="margin-top:12px">' + esc(T.title.replace(/^.*?: /, '')) + '</h1>' +
        '<p class="lede" style="margin-top:14px">' + esc(T.intro) + '</p>' + progress(-1)) +
      body('<form class="tst-card tst-form" id="who" autocomplete="off">' +
        '<div class="field"><label for="nm">Your name</label><input id="nm" type="text" required maxlength="60"></div>' +
        '<div class="field"><label for="og">Organization (optional)</label><input id="og" type="text" maxlength="80"></div>' +
        '<button class="btn" type="submit">' + (police ? 'Begin briefing →' : 'Start the day →') + '</button></form>' +
        '<p class="note">Sample items for demonstration. Not a validated assessment.</p>');
    BFP.$('#who').addEventListener('submit', function (e) {
      e.preventDefault(); person.name = BFP.$('#nm').value.trim(); person.org = BFP.$('#og').value.trim(); show(0);
    });
    BFP.$('#nm').focus();
  }

  function show(i) {
    if (i >= T.items.length) return finish();
    var it = T.items[i]; order[i] = shuffled(it.opts.length);
    var head = police
      ? '<div class="head-row">' + SHIELD + '<span class="kicker">Situation ' + (i + 1) + ' of ' + T.items.length + '</span></div><h1>' + esc(T.title.replace(/^.*?: /, '')) + '</h1>'
      : '<span class="kicker">' + esc(it.setting) + '</span><h1 style="margin-top:10px">' + esc(it.where) + '</h1>';
    var opts = order[i].map(function (o, pos) {
      return '<button class="tst-opt" type="button" data-o="' + o + '"><span class="key">' + 'ABCD'[pos] + '</span><span>' + esc(it.opts[o].t) + '</span></button>';
    }).join('');
    main.innerHTML = band(head + progress(i)) +
      body('<section class="tst-card fadein" aria-labelledby="sc">' +
        (police ? '<span class="kicker">Situation</span>' : '<span class="where">' + esc(it.setting) + '</span>') +
        '<h2 class="scene" id="sc" tabindex="-1">' + esc(it.scene) + '</h2>' +
        '<p class="ask">' + (police ? 'Which response is closest to what you would do?' : 'What do you do next?') + '</p>' +
        '<div class="tst-opts" role="group" aria-label="Choices">' + opts + '</div></section>');
    BFP.$('#sc').focus({ preventScroll: true }); window.scrollTo(0, 0);
    main.querySelectorAll('.tst-opt').forEach(function (b) {
      b.addEventListener('click', function () { answers[i] = +b.dataset.o; show(i + 1); });
    });
  }

  // Flags come from patterns across all answers: a dimension scored low overall, never one choice.
  function score() {
    var dims = {}, flags = [];
    Object.keys(T.dims).forEach(function (d) { dims[d] = { got: 0, max: 0 }; });
    T.items.forEach(function (it, i) {
      Object.keys(T.dims).forEach(function (d) {
        var best = Math.max.apply(null, it.opts.map(function (o) { return o.s[d] != null ? o.s[d] : -1; }));
        if (best >= 0) { dims[d].max += best; var got = it.opts[answers[i]].s[d]; dims[d].got += got != null ? got : 0; }
      });
    });
    Object.keys(dims).forEach(function (d) {
      dims[d].pct = dims[d].max ? Math.round(dims[d].got / dims[d].max * 100) : 0;
      if (dims[d].pct < 50) flags.push({ dim: d, text: T.dims[d].flag });
    });
    return { dims: dims, flags: flags };
  }

  async function finish() {
    var s = score();
    var r = { id: BFP.uid('R'), test: T.key, name: person.name, org: person.org, date: new Date().toISOString(),
              answers: answers, dims: s.dims, flags: s.flags };
    main.innerHTML = body('<div class="loader" role="status"><span></span><span></span><span></span><span></span><b class="sr">Saving your answers</b></div>');
    var saved = await BFP.saveResult(r);
    main.innerHTML = band((police ? '<div class="head-row">' + SHIELD + '<span class="kicker">Complete</span></div>' : '<span class="kicker">End of the day</span>') +
        '<h1 style="margin-top:10px">Thank you, ' + esc(person.name) + '.</h1>' +
        '<p class="lede" style="margin-top:14px">' + (police
          ? 'Your responses were scored the same way for every person. Any patterns flagged go to a trained reviewer.'
          : 'Your choices were scored in the background. Anything flagged goes confidentially to a trained reviewer, and a flag never triggers an automatic decision.') + '</p>' +
        progress(T.items.length) +
        (BFP.db && saved.saved !== 'database' ? '<p class="small" style="margin-top:14px">Saved on this device only.</p>' : '') +
        '<div class="btns" style="margin-top:28px"><a class="btn" href="../report/?id=' + encodeURIComponent(r.id) + '">View report →</a><a class="btn ghost" href="../">Done</a></div>');
  }

  BFP.gate('guest').then(function () { main.hidden = false; start(); });
})();
