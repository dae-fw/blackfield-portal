(function () {
  var main = document.getElementById('main');
  function level(p) { return p >= 80 ? ['Strong', ''] : p >= 50 ? ['Moderate', ''] : ['Area to develop', 'dev']; }

  // A report is read from this browser, or from the database when an admin is signed in.
  async function find(id) {
    var r = BFP.getResult(id); if (r) return r;
    if (!BFP.db) return null;
    var q = await BFP.db.from('results').select('*').eq('id', id).maybeSingle();
    if (q.error || !q.data) return null;
    var d = q.data; return { id: d.id, test: d.test, name: d.name, org: d.org, dept: d.department, date: d.created_at, answers: d.answers, dims: d.dims, flags: d.flags };
  }

  async function render() {
    var id = new URLSearchParams(location.search).get('id');
    var r = await find(id), T = r && Object.prototype.hasOwnProperty.call(window.BFP_TESTS, r.test) ? window.BFP_TESTS[r.test] : null;
    if (!r || !T) {
      main.innerHTML = '<h1>Report not found</h1><p class="lede">Reports open in the browser where the test was taken, or for a signed-in admin. <a href="../">Back to the demo</a></p>';
      return;
    }
    document.title = 'Report ' + r.id + ' | ' + r.name;
    var dims = Object.keys(T.dims).map(function (k) {
      var d = T.dims[k], v = r.dims[k] || { pct: 0 }, pct = Math.max(0, Math.min(100, +v.pct || 0)), l = level(pct);
      return '<div class="dim"><div><strong style="font-weight:400">' + BFP.esc(d.name) + '</strong><div class="small muted">' + BFP.esc(d.about) + '</div></div>' +
        '<div class="meter" role="img" aria-label="' + BFP.esc(d.name) + ' ' + pct + ' percent"><i style="width:' + pct + '%"></i></div>' +
        '<div class="lvl ' + l[1] + '">' + l[0] + ' · ' + pct + '%</div></div>';
    }).join('');
    var pctOf = function (k) { return (r.dims[k] || { pct: 0 }).pct; };
    var strengths = Object.keys(T.dims).filter(function (k) { return pctOf(k) >= 80; }).map(function (k) { return T.dims[k].name; });
    var plan = Object.keys(T.dims).filter(function (k) { return pctOf(k) < 80; })
      .sort(function (a, b) { return pctOf(a) - pctOf(b); })
      .map(function (k) { return '<li><span><strong style="font-weight:400">' + BFP.esc(T.dims[k].name) + ':</strong> ' + BFP.esc(T.dims[k].develop) + '</span></li>'; }).join('');
    var flags = (r.flags || []).length
      ? r.flags.map(function (f) { return '<div class="flag">' + (f.item ? 'Situation ' + (+f.item) + ': ' : '') + BFP.esc(f.text) + '</div>'; }).join('') +
        '<p class="small muted" style="margin-top:10px">Flags go confidentially to a trained reviewer. A flag never triggers an automatic decision.</p>'
      : '<p class="muted">No flags for review.</p>';

    main.innerHTML =
      '<div class="btns no-print" style="margin-bottom:24px">' +
        '<button class="btn" id="pdf" type="button">Download PDF</button>' +
        '<a class="btn ghost" href="../admin/?issue=' + encodeURIComponent(r.id) + '">Issue a badge (admin)</a>' +
        '<a class="btn ghost" href="../">Back to the demo</a></div>' +
      '<article class="report">' +
        '<div class="report-head"><div><span class="label">Blackfield Partners · Demonstration report</span>' +
        '<h1 style="font-size:clamp(32px,4.4vw,52px);margin-top:10px">' + BFP.esc(T.title) + '</h1></div>' +
        '<svg width="60" height="34" viewBox="0 0 55 31" aria-hidden="true" style="flex:none"><g fill="none" stroke="#141414" stroke-width="2.6" stroke-linejoin="miter" stroke-miterlimit="1.5"><polygon points="1.5,1.5 53.5,1.5 27.5,28.6"/><rect x="1.5" y="9.5" width="52" height="20"/></g></svg></div>' +
        '<div class="meta">' +
          '<div><span class="label">Name</span><span>' + BFP.esc(r.name) + '</span></div>' +
          (r.org ? '<div><span class="label">Organization</span><span>' + BFP.esc(r.org) + '</span></div>' : '') +
          (r.dept ? '<div><span class="label">Department</span><span>' + BFP.esc(r.dept) + '</span></div>' : '') +
          '<div><span class="label">Date</span><span>' + BFP.fmtDate(r.date, true) + '</span></div>' +
          '<div><span class="label">Report ID</span><span>' + BFP.esc(r.id) + '</span></div></div>' +
        '<section class="section"><span class="label">Behavioral profile</span>' + dims + '</section>' +
        '<section class="section"><span class="label">Strengths</span><p>' +
          (strengths.length ? BFP.esc(strengths.join(', ')) + '.' : 'No dimension reached the strong range in this short demonstration.') + '</p></section>' +
        '<section class="section"><span class="label">Development plan</span>' +
          (plan ? '<ol class="steps">' + plan + '</ol>' : '<p>Keep building on current strengths.</p>') + '</section>' +
        '<section class="section"><span class="label">For human review</span>' + flags + '</section>' +
        '<p class="note">Demonstration report. The items and scoring were written to show how a behavioral test works and are not validated. This report is not a basis for selection, placement, promotion, or any other decision. Generated by Blackfield Partners, in partnership with The Fourth Wall.</p>' +
      '</article>';
    BFP.$('#pdf').addEventListener('click', function () { window.print(); });
  }

  BFP.gate('guest').then(function () { main.hidden = false; render(); });
})();
