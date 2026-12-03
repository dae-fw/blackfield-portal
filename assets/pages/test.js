(function () {
  var main = document.getElementById('main');
  var key = new URLSearchParams(location.search).get('t');
  var T = Object.prototype.hasOwnProperty.call(window.BFP_TESTS, key) ? window.BFP_TESTS[key] : null;
  var answers = [], person = { name: '', org: '' };

  function start() {
    if (!T) { main.innerHTML = '<h1>Test not found</h1><p class="lede"><a href="../">Back to the demo</a></p>'; return; }
    document.title = T.short + ' | Blackfield Partners';
    main.innerHTML =
      '<span class="label">Demonstration</span><h1>' + BFP.esc(T.title) + '</h1>' +
      '<p class="lede">' + BFP.esc(T.intro) + '</p>' +
      '<form class="section" id="who" autocomplete="off">' +
      '<div class="field"><label for="nm">Your name, as it should appear on the report and badge</label><input id="nm" type="text" required maxlength="60"></div>' +
      '<div class="field"><label for="og">Organization (optional)</label><input id="og" type="text" maxlength="80"></div>' +
      '<button class="btn" type="submit">Begin →</button></form>' +
      '<p class="note">Sample items written for this demonstration. Not a validated assessment and not a basis for any decision.' +
      (BFP.db ? ' Your answers are sent securely to Blackfield Partners.' : ' Your answers stay in this browser.') + '</p>';
    BFP.$('#who').addEventListener('submit', function (e) {
      e.preventDefault(); person.name = BFP.$('#nm').value.trim(); person.org = BFP.$('#og').value.trim(); show(0);
    });
    BFP.$('#nm').focus();
  }

  function show(i) {
    if (i >= T.items.length) return finish();
    var it = T.items[i];
    main.innerHTML =
      '<span class="label">' + BFP.esc(T.short) + ' · ' + (i + 1) + ' of ' + T.items.length + '</span>' +
      '<div class="progress" aria-hidden="true"><i style="width:' + (i / T.items.length * 100) + '%"></i></div>' +
      '<div class="fadein">' + (it.setting ? '<p class="label" style="margin-bottom:14px">' + BFP.esc(it.setting) + '</p>' : '') +
      '<h1 class="scene" tabindex="-1">' + BFP.esc(it.scene) + '</h1>' +
      '<p class="setting">' + (T.style === 'explore' ? 'What do you do next?' : 'What would you most likely do?') + '</p>' +
      '<div class="opts" role="group" aria-label="Choices">' +
      it.opts.map(function (o, j) { return '<button class="opt" type="button" data-j="' + j + '">' + BFP.esc(o.t) + '</button>'; }).join('') +
      '</div></div>';
    requestAnimationFrame(function () { BFP.$('.progress i').style.width = ((i + 1) / T.items.length * 100) + '%'; BFP.$('.scene').focus(); });
    main.querySelectorAll('.opt').forEach(function (b) {
      b.addEventListener('click', function () { answers[i] = +b.dataset.j; show(i + 1); });
    });
  }

  function score() {
    var dims = {}, flags = [];
    Object.keys(T.dims).forEach(function (d) { dims[d] = { got: 0, max: 0 }; });
    T.items.forEach(function (it, i) {
      Object.keys(T.dims).forEach(function (d) {
        var best = Math.max.apply(null, it.opts.map(function (o) { return o.s[d] != null ? o.s[d] : -1; }));
        if (best >= 0) { dims[d].max += best; var got = it.opts[answers[i]].s[d]; dims[d].got += got != null ? got : 0; }
      });
      var f = it.opts[answers[i]].flag; if (f) flags.push({ item: i + 1, text: f });
    });
    Object.keys(dims).forEach(function (d) { dims[d].pct = dims[d].max ? Math.round(dims[d].got / dims[d].max * 100) : 0; });
    return { dims: dims, flags: flags };
  }

  async function finish() {
    var s = score();
    var r = { id: BFP.uid('R'), test: T.key, name: person.name, org: person.org, date: new Date().toISOString(),
              answers: answers, dims: s.dims, flags: s.flags };
    main.innerHTML = '<p class="lede">Saving…</p>';
    var saved = await BFP.saveResult(r);
    main.innerHTML =
      '<div class="fadein"><span class="label">' + BFP.esc(T.short) + ' · Complete</span>' +
      '<h1>Thank you, <em>' + BFP.esc(person.name) + '.</em></h1>' +
      '<p class="lede">' + (T.style === 'explore'
        ? 'Your choices were scored in the background. Anything flagged goes confidentially to a trained reviewer, and a flag never triggers an automatic decision.'
        : 'Your responses were scored the same way for every person. Any flags are sent for human review.') + '</p>' +
      (BFP.db && saved.saved !== 'database' ? '<p class="small muted" style="margin-top:10px">Could not reach the server, so this result is saved in this browser only.</p>' : '') +
      '<div class="btns section"><a class="btn" href="../report/?id=' + encodeURIComponent(r.id) + '">View the demo report →</a><a class="btn ghost" href="../">Back to the demo</a></div></div>';
  }

  BFP.gate('guest').then(function () { main.hidden = false; start(); });
})();
