// National snapshot. All figures are SIMULATED for demonstration, generated from a fixed seed
// so every visit and every PDF shows the same numbers. Not actual PNP, DepEd, or MBHTE results.
(function () {
  var esc = BFP.esc, $ = BFP.$;
  var TESTS = window.BFP_TESTS;

  // ---------- Seeded random numbers ----------
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function normCdf(z) { var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  var SD = 10.5, FLAG_AT = 40;

  // ---------- Regions (tile map position: col, row) ----------
  var REGIONS = [
    { k: 'I', name: 'Ilocos Region', pop: 5.3, c: 1, r: 0, pro: 'PRO 1' },
    { k: 'CAR', name: 'Cordillera', pop: 1.8, c: 2, r: 0, pro: 'PRO COR' },
    { k: 'II', name: 'Cagayan Valley', pop: 3.7, c: 3, r: 0, pro: 'PRO 2' },
    { k: 'III', name: 'Central Luzon', pop: 12.4, c: 2, r: 1, pro: 'PRO 3' },
    { k: 'NCR', name: 'National Capital Region', pop: 13.5, c: 2, r: 2, pro: 'NCRPO' },
    { k: 'IV-A', name: 'CALABARZON', pop: 16.2, c: 3, r: 2, pro: 'PRO 4A' },
    { k: 'V', name: 'Bicol', pop: 6.1, c: 4, r: 2, pro: 'PRO 5' },
    { k: 'IV-B', name: 'MIMAROPA', pop: 3.2, c: 1, r: 3, pro: 'PRO 4B' },
    { k: 'VI', name: 'Western Visayas', pop: 4.7, c: 2, r: 3, pro: 'PRO 6' },
    { k: 'NIR', name: 'Negros Island Region', pop: 4.7, c: 3, r: 3, pro: 'PRO NIR' },
    { k: 'VII', name: 'Central Visayas', pop: 6.6, c: 4, r: 3, pro: 'PRO 7' },
    { k: 'VIII', name: 'Eastern Visayas', pop: 4.5, c: 5, r: 3, pro: 'PRO 8' },
    { k: 'IX', name: 'Zamboanga Peninsula', pop: 3.9, c: 2, r: 4, pro: 'PRO 9' },
    { k: 'X', name: 'Northern Mindanao', pop: 5.0, c: 3, r: 4, pro: 'PRO 10' },
    { k: 'XIII', name: 'Caraga', pop: 2.8, c: 4, r: 4, pro: 'PRO 13' },
    { k: 'BARMM', name: 'Bangsamoro', pop: 4.4, c: 2, r: 5, pro: 'PRO BAR' },
    { k: 'XII', name: 'SOCCSKSARGEN', pop: 4.4, c: 3, r: 5, pro: 'PRO 12' },
    { k: 'XI', name: 'Davao Region', pop: 5.2, c: 4, r: 5, pro: 'PRO 11' }
  ];
  var POP = REGIONS.reduce(function (a, r) { return a + r.pop; }, 0);

  var TRACKS = {
    police: {
      key: 'police', org: 'PNP', people: 'officers', total: 228400, test: TESTS.police,
      base: { accountability: 64, composure: 61, integrity: 67, restraint: 59 },
      orgOf: function (r) { return r.pro; },
      depts: [
        { name: 'Patrol', share: .38, adj: { composure: -2, restraint: -3 } },
        { name: 'Traffic', share: .14, adj: { integrity: -5, composure: 1 } },
        { name: 'Investigation', share: .17, adj: { accountability: 4, integrity: 2 } },
        { name: 'Women and Children Protection', share: .08, adj: { composure: 4, restraint: 5 } },
        { name: 'Police Community Relations', share: .09, adj: { restraint: 4, composure: 2 } },
        { name: 'Administration and Support', share: .14, adj: { accountability: 2, restraint: 3, composure: 1 } }
      ]
    },
    teacher: {
      key: 'teacher', org: 'DepEd', people: 'teachers', total: 971600, test: TESTS.teacher,
      base: { boundaries: 68, safeguarding: 63, patience: 60, fairness: 66 },
      orgOf: function (r) { return r.k === 'BARMM' ? 'MBHTE (BARMM)' : /^[IVX]/.test(r.k) ? 'DepEd Region ' + r.k : 'DepEd ' + r.k; },
      depts: [
        { name: 'Kindergarten', share: .09, adj: { patience: 5, safeguarding: 2 } },
        { name: 'Elementary (Grades 1 to 6)', share: .47, adj: { patience: 1 } },
        { name: 'Junior High School', share: .26, adj: { patience: -3, boundaries: -1 } },
        { name: 'Senior High School', share: .12, adj: { boundaries: -4, fairness: 1 } },
        { name: 'Alternative Learning System', share: .03, adj: { fairness: 4, patience: 3 } },
        { name: 'Special Education', share: .03, adj: { patience: 6, safeguarding: 4 } }
      ]
    }
  };

  function round1(x) { return Math.round(x * 10) / 10; }
  function clamp(x) { return Math.max(30, Math.min(90, x)); }
  function flagRate(mean) { return normCdf((FLAG_AT - mean) / SD); }

  function build(T, seed) {
    var r = rng(seed), dims = Object.keys(T.base);
    var rows = REGIONS.map(function (reg, i) {
      var n = Math.round(T.total * reg.pop / POP / 10) * 10;
      var strong = dims[Math.floor(r() * dims.length)], weak = dims[(dims.indexOf(strong) + 1 + Math.floor(r() * (dims.length - 1))) % dims.length];
      var d = {};
      dims.forEach(function (k) { d[k] = clamp(T.base[k] + gauss(r) * 2.6 + (k === strong ? 4.5 : 0) - (k === weak ? 4.5 : 0)); });
      var depts = T.depts.map(function (dp) {
        var dd = {}; dims.forEach(function (k) { dd[k] = round1(clamp(d[k] + (dp.adj[k] || 0) + gauss(r) * 1.4)); });
        return { name: dp.name, n: Math.round(n * dp.share), dims: dd, overall: round1(avg(dims.map(function (k) { return dd[k]; }))) };
      });
      dims.forEach(function (k) { d[k] = round1(d[k]); });
      var flags = {}; dims.forEach(function (k) { flags[k] = flagRate(d[k]); });
      var any = 1 - dims.reduce(function (a, k) { return a * (1 - flags[k]); }, 1);
      return { reg: reg, org: T.orgOf(reg), n: n, completion: round1(91 + r() * 6.5), minutes: Math.round(9 + r() * 5),
        dims: d, overall: round1(avg(dims.map(function (k) { return d[k]; }))), flags: flags, anyFlag: any, depts: depts, strong: strong, weak: weak };
    });
    var N = rows.reduce(function (a, x) { return a + x.n; }, 0);
    var nat = {}; dims.forEach(function (k) { nat[k] = round1(rows.reduce(function (a, x) { return a + x.dims[k] * x.n; }, 0) / N); });
    var natDept = T.depts.map(function (dp, j) {
      var nn = rows.reduce(function (a, x) { return a + x.depts[j].n; }, 0), dd = {};
      dims.forEach(function (k) { dd[k] = round1(rows.reduce(function (a, x) { return a + x.depts[j].dims[k] * x.depts[j].n; }, 0) / nn); });
      return { name: dp.name, n: nn, dims: dd, overall: round1(avg(dims.map(function (k) { return dd[k]; }))) };
    });
    var flagged = rows.reduce(function (a, x) { return a + x.anyFlag * x.n; }, 0);
    var completion = round1(rows.reduce(function (a, x) { return a + x.completion * x.n; }, 0) / N);
    var priorities = [];
    rows.forEach(function (x) { dims.forEach(function (k) { priorities.push({ row: x, dim: k, people: Math.round(x.flags[k] * x.n / 10) * 10, score: x.dims[k] }); }); });
    priorities.sort(function (a, b) { return b.people - a.people; });
    return { T: T, dims: dims, rows: rows, N: N, nat: nat, natOverall: round1(avg(dims.map(function (k) { return nat[k]; }))), natDept: natDept,
      flagged: Math.round(flagged / 100) * 100, flagPct: round1(flagged / N * 100), completion: completion, priorities: priorities.slice(0, 5) };
  }
  function n1(v) { return Number(v).toFixed(1); }
  function avg(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }

  var DATA = { police: build(TRACKS.police, 20261204), teacher: build(TRACKS.teacher, 19461) };
  var TOTAL = DATA.police.N + DATA.teacher.N;

  // ---------- Color: one hue, light to dark (sequential), in 5 steps ----------
  var STEPS = ['#F5E9E4', '#E7C3B7', '#CF8D7A', '#A9523E', '#76271A'];
  function bin(v, lo, hi) { var t = (v - lo) / (hi - lo); return Math.max(0, Math.min(4, Math.floor(t * 5))); }
  function range(D) {
    var vals = []; D.rows.forEach(function (x) { D.dims.forEach(function (k) { vals.push(x.dims[k]); }); vals.push(x.overall); });
    return [Math.floor(Math.min.apply(null, vals)), Math.ceil(Math.max.apply(null, vals))];
  }
  function cellStyle(v, R) { var b = bin(v, R[0], R[1]); return 'background:' + STEPS[b] + ';color:' + (b >= 3 ? '#fff' : '#1D1C1A'); }
  function fmt(n) { return n.toLocaleString('en-US'); }
  function dimName(D, k) { return k === 'overall' ? 'Overall' : D.T.test.dims[k].name; }

  // ---------- State ----------
  var state = { track: 'police', dim: 'overall', region: 'NCR' };
  var main = $('#main'), tip = $('#tip');

  function tipOn(el, html) {
    el.addEventListener('mouseenter', function () { tip.innerHTML = html(); tip.hidden = false; });
    el.addEventListener('mousemove', function (e) {
      var x = e.clientX + 14, y = e.clientY + 14, w = tip.offsetWidth, h = tip.offsetHeight;
      if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14;
      tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    });
    el.addEventListener('mouseleave', function () { tip.hidden = true; });
  }

  function render() {
    var D = DATA[state.track], R = range(D), dims = D.dims;
    var val = function (x) { return state.dim === 'overall' ? x.overall : x.dims[state.dim]; };
    var sorted = D.rows.slice().sort(function (a, b) { return val(b) - val(a); });
    var mv = D.rows.map(val), MR = [Math.floor(Math.min.apply(null, mv)), Math.ceil(Math.max.apply(null, mv))];
    var sel = D.rows.find(function (x) { return x.reg.k === state.region; }) || D.rows[0];
    var maxC = 6, maxR = 6;

    var natDims = dims.slice().sort(function (a, b) { return D.nat[b] - D.nat[a]; });

    main.innerHTML =
      '<div class="sim">Simulated data for demonstration. Not actual PNP, DepEd, or MBHTE results.</div>' +
      '<header class="snap-head">' +
        '<div><span class="kick"><span class="dotrow" aria-hidden="true"><i></i><i></i><i></i><i></i></span>National snapshot · July to November 2026</span>' +
        '<h1>' + fmt(TOTAL) + ' assessments across 18 regions.</h1></div>' +
        '<button class="btn" id="pdf" type="button">Download PDF summary</button>' +
      '</header>' +

      '<div class="seg" role="tablist" aria-label="Organization">' +
        ['police', 'teacher'].map(function (t) { var X = DATA[t]; return '<button role="tab" type="button" data-track="' + t + '" aria-selected="' + (state.track === t) + '">' + X.T.org + '<span>' + fmt(X.N) + ' ' + X.T.people + '</span></button>'; }).join('') +
      '</div>' +

      '<section class="kpis">' +
        kpi(fmt(D.N), 'Test takers') + kpi(D.completion + '%', 'Completion rate') + kpi(n1(D.natOverall), 'National score, 0 to 100') +
        kpi(D.flagPct + '%', 'Flagged for review', fmt(D.flagged) + ' ' + D.T.people) +
      '</section>' +

      '<section class="grid2">' +
        '<div class="panel"><div class="panel-h"><h2>By region</h2>' +
          '<div class="chips" role="group" aria-label="Measure">' + ['overall'].concat(dims).map(function (k) { return '<button type="button" data-dim="' + k + '" aria-pressed="' + (state.dim === k) + '">' + esc(dimName(D, k)) + '</button>'; }).join('') + '</div></div>' +
          '<div class="tiles" style="grid-template-columns:repeat(' + maxC + ',1fr);grid-template-rows:repeat(' + maxR + ',auto)">' +
            D.rows.map(function (x) { var v = val(x); return '<button type="button" class="tile' + (x.reg.k === state.region ? ' on' : '') + '" data-reg="' + x.reg.k + '" style="grid-column:' + (x.reg.c + 1) + ';grid-row:' + (x.reg.r + 1) + ';' + cellStyle(v, MR) + '" aria-label="' + esc(x.reg.name) + ', ' + v + '"><b>' + x.reg.k + '</b><span>' + n1(v) + '</span></button>'; }).join('') +
          '</div>' + legend(MR) + '</div>' +
        '<div class="panel"><div class="panel-h"><h2>National picture</h2></div>' +
          '<div class="bars">' + natDims.map(function (k) { return bar(dimName(D, k), D.nat[k], 100); }).join('') + '</div>' +
          '<p class="hint">Strongest: <b>' + esc(dimName(D, natDims[0])) + '</b>. Most room to grow: <b>' + esc(dimName(D, natDims[natDims.length - 1])) + '</b>.</p>' +
          '<h3 class="sub">Top and bottom regions, ' + esc(dimName(D, state.dim).toLowerCase()) + '</h3>' +
          '<ol class="rank">' + sorted.slice(0, 3).map(function (x) { return '<li><span>' + esc(x.reg.name) + '</span><b>' + n1(val(x)) + '</b></li>'; }).join('') + '</ol>' +
          '<ol class="rank low" start="16">' + sorted.slice(-3).map(function (x) { return '<li><span>' + esc(x.reg.name) + '</span><b>' + n1(val(x)) + '</b></li>'; }).join('') + '</ol>' +
        '</div>' +
      '</section>' +

      '<section class="panel"><div class="panel-h"><h2>Region by quality</h2><p class="hint">Darker is stronger. Hover for details.</p></div>' +
        '<div class="heat-wrap"><table class="heat"><thead><tr><th>Region</th><th>' + D.T.org + ' unit</th>' + dims.map(function (k) { return '<th>' + esc(dimName(D, k)) + '</th>'; }).join('') + '<th>Overall</th><th>Flagged</th></tr></thead><tbody>' +
          D.rows.map(function (x) {
            return '<tr data-reg="' + x.reg.k + '"' + (x.reg.k === state.region ? ' class="on"' : '') + '><th scope="row">' + esc(x.reg.name) + '</th><td class="org">' + esc(x.org) + '</td>' +
              dims.map(function (k) { return '<td class="c" data-k="' + k + '" style="' + cellStyle(x.dims[k], R) + '">' + n1(x.dims[k]) + '</td>'; }).join('') +
              '<td class="c" style="' + cellStyle(x.overall, R) + '">' + n1(x.overall) + '</td><td class="f">' + round1(x.anyFlag * 100) + '%</td></tr>';
          }).join('') +
        '</tbody></table></div></section>' +

      '<section class="grid2">' +
        '<div class="panel"><div class="panel-h"><h2>' + esc(sel.reg.name) + '</h2><p class="hint">' + esc(sel.org) + ' · ' + fmt(sel.n) + ' ' + D.T.people + ' · pick a region on the map</p></div>' +
          '<table class="dept"><thead><tr><th>Department</th><th>People</th>' + dims.map(function (k) { return '<th>' + esc(dimName(D, k)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
            sel.depts.map(function (dp) { return '<tr><th scope="row">' + esc(dp.name) + '</th><td>' + fmt(dp.n) + '</td>' + dims.map(function (k) { return '<td class="c" style="' + cellStyle(dp.dims[k], R) + '">' + n1(dp.dims[k]) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table>' +
          '<p class="hint">Strongest here: <b>' + esc(dimName(D, sel.strong)) + '</b>. Needs most support: <b>' + esc(dimName(D, sel.weak)) + '</b>.</p></div>' +
        '<div class="panel"><div class="panel-h"><h2>Where to act first</h2><p class="hint">Ranked by the number of people with a pattern flagged.</p></div>' +
          '<ol class="prio">' + D.priorities.map(function (p) {
            return '<li><b>' + fmt(p.people) + '</b><span>' + D.T.people + ' in <strong>' + esc(p.row.org) + '</strong> show a <strong>' + esc(dimName(D, p.dim).toLowerCase()) + '</strong> pattern. Average score ' + n1(p.score) + '.</span></li>';
          }).join('') + '</ol>' +
          '<h3 class="sub">Flagged for review, by region</h3>' +
          '<div class="bars small">' + D.rows.slice().sort(function (a, b) { return b.anyFlag - a.anyFlag; }).slice(0, 6).map(function (x) { return bar(x.reg.name, round1(x.anyFlag * 100), 30, '%'); }).join('') + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="panel method"><h2>Method and privacy</h2>' +
        '<p>Each person answered six workplace situations by choosing what they would be most and least likely to do. Answers are scored the same way for everyone, from 0 to 100 per quality. A score below ' + FLAG_AT + ' flags a pattern for a trained reviewer. Scores describe tendencies in these situations; they are not a validated rating of any person.</p>' +
        '<p>Results are shown only for groups of 30 or more. No individual answers appear in this report.</p>' +
        '<p class="sim-inline">All figures on this page are simulated for demonstration.</p></section>';

    // Events
    main.querySelectorAll('[data-track]').forEach(function (b) { b.addEventListener('click', function () { state.track = b.dataset.track; state.dim = 'overall'; render(); }); });
    main.querySelectorAll('[data-dim]').forEach(function (b) { b.addEventListener('click', function () { state.dim = b.dataset.dim; render(); }); });
    main.querySelectorAll('[data-reg]').forEach(function (b) {
      b.addEventListener('click', function () { state.region = b.dataset.reg; render(); var h = main.querySelector('.dept'); if (h && b.classList.contains('tile') && innerWidth < 900) h.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    });
    main.querySelectorAll('.tile').forEach(function (t) {
      var x = D.rows.find(function (r) { return r.reg.k === t.dataset.reg; });
      tipOn(t, function () { return '<b>' + esc(x.reg.name) + '</b><span>' + esc(x.org) + ' · ' + fmt(x.n) + ' ' + D.T.people + '</span>' + ['overall'].concat(dims).map(function (k) { return '<i>' + esc(dimName(D, k)) + '</i><em>' + n1(k === 'overall' ? x.overall : x.dims[k]) + '</em>'; }).join(''); });
    });
    main.querySelectorAll('.heat td.c[data-k]').forEach(function (td) {
      var x = D.rows.find(function (r) { return r.reg.k === td.parentNode.dataset.reg; }), k = td.dataset.k;
      tipOn(td, function () { var diff = round1(x.dims[k] - D.nat[k]); return '<b>' + esc(x.reg.name) + '</b><span>' + esc(dimName(D, k)) + '</span><i>Score</i><em>' + x.dims[k] + '</em><i>vs national</i><em>' + (diff > 0 ? '+' : '') + diff + '</em><i>Flagged</i><em>' + round1(x.flags[k] * 100) + '%</em>'; });
    });
    $('#pdf').addEventListener('click', function () { buildSummary(); window.print(); });
  }

  function kpi(v, label, sub) { return '<div class="kpi"><b>' + v + '</b><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function bar(label, v, max, unit) { return '<div class="bar-row"><span>' + esc(label) + '</span><i><s style="width:' + Math.min(100, v / max * 100) + '%"></s></i><b>' + v + (unit || '') + '</b></div>'; }
  function legend(R) {
    var step = (R[1] - R[0]) / 5;
    return '<div class="legend" aria-label="Color scale">' + STEPS.map(function (c, i) { return '<span><i style="background:' + c + '"></i>' + Math.round(R[0] + step * i) + (i === 4 ? '+' : '') + '</span>'; }).join('') + '</div>';
  }

  // ---------- Printable two-page summary ----------
  function buildSummary() {
    var P = DATA.police, Tt = DATA.teacher;
    function trackBlock(D) {
      var dims = D.dims.slice().sort(function (a, b) { return D.nat[b] - D.nat[a]; });
      var byOverall = D.rows.slice().sort(function (a, b) { return b.overall - a.overall; });
      return '<div class="s-track"><h3>' + D.T.org + ' · ' + fmt(D.N) + ' ' + D.T.people + '</h3>' +
        '<div class="s-kpis"><div><b>' + n1(D.natOverall) + '</b><span>National score</span></div><div><b>' + D.completion + '%</b><span>Completion</span></div><div><b>' + D.flagPct + '%</b><span>Flagged for review</span></div></div>' +
        '<div class="bars">' + dims.map(function (k) { return bar(dimName(D, k), D.nat[k], 100); }).join('') + '</div>' +
        '<p><b>Strongest regions:</b> ' + byOverall.slice(0, 3).map(function (x) { return esc(x.reg.name) + ' (' + n1(x.overall) + ')'; }).join(', ') + '.</p>' +
        '<p><b>Most room to grow:</b> ' + byOverall.slice(-3).reverse().map(function (x) { return esc(x.reg.name) + ' (' + n1(x.overall) + ')'; }).join(', ') + '.</p></div>';
    }
    function findings() {
      var out = [];
      [P, Tt].forEach(function (D) {
        var dims = D.dims.slice().sort(function (a, b) { return D.nat[b] - D.nat[a]; });
        var top = D.rows.slice().sort(function (a, b) { return b.overall - a.overall; })[0];
        var worst = D.priorities[0];
        var deptGap = D.natDept.slice().sort(function (a, b) { return a.overall - b.overall; })[0];
        out.push(D.T.org + ' is strongest in ' + dimName(D, dims[0]).toLowerCase() + ' (' + n1(D.nat[dims[0]]) + ') and has the most room to grow in ' + dimName(D, dims[dims.length - 1]).toLowerCase() + ' (' + n1(D.nat[dims[dims.length - 1]]) + ').');
        out.push(top.reg.name + ' leads ' + D.T.org + ' overall at ' + n1(top.overall) + ', against a national ' + n1(D.natOverall) + '.');
        out.push('The largest single group to support: about ' + fmt(worst.people) + ' ' + D.T.people + ' in ' + worst.row.org + ' with a ' + dimName(D, worst.dim).toLowerCase() + ' pattern.');
        out.push('By department, ' + deptGap.name + ' scores lowest nationally (' + n1(deptGap.overall) + ').');
      });
      return out;
    }
    function miniMap(D) {
      var ov = D.rows.map(function (x) { return x.overall; }), R = [Math.floor(Math.min.apply(null, ov)), Math.ceil(Math.max.apply(null, ov))];
      return '<div class="s-map"><h3>' + D.T.org + ', overall by region</h3><div class="tiles mini" style="grid-template-columns:repeat(6,1fr)">' +
        D.rows.map(function (x) { return '<div class="tile" style="grid-column:' + (x.reg.c + 1) + ';grid-row:' + (x.reg.r + 1) + ';' + cellStyle(x.overall, R) + '"><b>' + x.reg.k + '</b><span>' + n1(x.overall) + '</span></div>'; }).join('') +
        '</div>' + legend(R) + '</div>';
    }
    function prio(D) { return D.priorities.slice(0, 3).map(function (p) { return '<li><b>' + fmt(p.people) + '</b> ' + D.T.people + ' · ' + esc(p.row.org) + ' · ' + esc(dimName(D, p.dim)) + '</li>'; }).join(''); }
    var today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    $('#summary').innerHTML =
      '<section class="s-page">' +
        '<div class="s-top"><span class="s-brand">Blackfield Partners</span><span>National snapshot · ' + today + '</span></div>' +
        '<div class="s-sim">Simulated data for demonstration. Not actual PNP, DepEd, or MBHTE results.</div>' +
        '<h1>' + fmt(TOTAL) + ' assessments across 18 regions.</h1>' +
        '<p class="s-lede">Behavioral assessments of uniformed personnel and teachers, July to November 2026. Scores run from 0 to 100 for each quality.</p>' +
        '<h2>Key findings</h2><ol class="s-find">' + findings().map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' +
        '<div class="s-two">' + miniMap(P) + miniMap(Tt) + '</div>' +
      '</section>' +
      '<section class="s-page">' +
        '<div class="s-top"><span class="s-brand">Blackfield Partners</span><span>National snapshot · page 2</span></div>' +
        '<div class="s-two">' + trackBlock(P) + trackBlock(Tt) + '</div>' +
        '<h2>Where to act first</h2><div class="s-two"><ol class="s-prio">' + prio(P) + '</ol><ol class="s-prio">' + prio(Tt) + '</ol></div>' +
        '<h2>Method and privacy</h2><p class="s-small">Each person answered six workplace situations by choosing what they would be most and least likely to do, scored the same way for everyone. A score below ' + FLAG_AT + ' flags a pattern for a trained reviewer. Scores describe tendencies in these situations and are not a validated rating of any person. Groups under 30 people are not shown, and no individual answers appear. All figures are simulated for demonstration.</p>' +
      '</section>';
  }

  BFP.gate('guest').then(function () { main.hidden = false; render(); buildSummary(); });
})();
