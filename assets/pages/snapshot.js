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
  var state = { track: 'police', dim: 'overall', region: 'NCR', sort: { key: null, dir: -1 } };
  var main = $('#main'), tip = $('#tip');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D, R, dims;

  // ---------- Little helpers ----------
  function val(x, k) { k = k || state.dim; return k === 'overall' ? x.overall : x.dims[k]; }
  function natVal(k) { return k === 'overall' ? D.natOverall : D.nat[k]; }
  function rowOf(k) { return D.rows.find(function (x) { return x.reg.k === k; }); }
  function sign(v) { return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  // Count a number up or down to its new value
  function tween(el, to, opts) {
    opts = opts || {}; var dec = opts.dec == null ? 1 : opts.dec, suf = opts.suf || '', from = parseFloat((el.textContent || '0').replace(/[^0-9.\-]/g, '')) || 0;
    var show = function (v) { el.textContent = (opts.comma ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec)) + suf; };
    if (reduce || from === to) { show(to); return; }
    var t0 = performance.now(), dur = opts.dur || 650;
    cancelAnimationFrame(el._raf);
    (function step(now) { var t = Math.min(1, (now - t0) / dur); show(from + (to - from) * ease(t)); if (t < 1) el._raf = requestAnimationFrame(step); })(t0);
  }
  function mapRange() { var mv = D.rows.map(function (x) { return val(x); }); return [Math.floor(Math.min.apply(null, mv)), Math.ceil(Math.max.apply(null, mv))]; }
  function colorOf(v, RR) { var b = bin(v, RR[0], RR[1]); return { bg: STEPS[b], fg: b >= 3 ? '#fff' : '#1D1C1A' }; }

  // Tooltip that follows the pointer
  function showTip(e, html) { tip.innerHTML = html + '<small class="tip-sample">Sample data</small>'; tip.hidden = false; moveTip(e); }
  function moveTip(e) {
    var x = e.clientX + 16, y = e.clientY + 16, w = tip.offsetWidth, h = tip.offsetHeight;
    if (x + w > innerWidth - 8) x = e.clientX - w - 16; if (y + h > innerHeight - 8) y = e.clientY - h - 16;
    tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  function hideTip() { tip.hidden = true; }

  // ---------- Layout for the chosen organization ----------
  function render() {
    D = DATA[state.track]; R = range(D); dims = D.dims;
    if (!rowOf(state.region)) state.region = 'NCR';
    var measures = ['overall'].concat(dims);
    main.innerHTML =
      '<div class="sim">Sample data for demonstration only. Not actual PNP, DepEd, or MBHTE results.</div>' +
      '<header class="snap-head">' +
        '<div><span class="kick"><span class="dotrow" aria-hidden="true"><i></i><i></i><i></i><i></i></span>National snapshot · July to November 2026</span>' +
        '<h1>' + fmt(TOTAL) + ' assessments across 18 regions.</h1></div>' +
        '<button class="btn" id="pdf" type="button"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>PDF summary</button>' +
      '</header>' +

      '<div class="toolbar" id="toolbar">' +
        '<div class="seg" role="tablist" aria-label="Organization"><span class="seg-pill" aria-hidden="true"></span>' +
          ['police', 'teacher'].map(function (t) { var X = DATA[t]; return '<button role="tab" type="button" data-track="' + t + '" aria-selected="' + (state.track === t) + '">' + X.T.org + '<span>' + fmt(X.N) + ' ' + X.T.people + '</span></button>'; }).join('') +
        '</div>' +
        '<div class="chips" role="group" aria-label="Measure">' + measures.map(function (k) { return '<button type="button" data-dim="' + k + '" aria-pressed="' + (state.dim === k) + '">' + esc(dimName(D, k)) + '</button>'; }).join('') + '</div>' +
        '<span class="tb-sample" title="Sample data for demonstration only. Not actual PNP, DepEd, or MBHTE results.">Sample data</span>' +
        '<label class="pick"><span class="sr">Region</span><select id="regSel">' + D.rows.map(function (x) { return '<option value="' + x.reg.k + '"' + (x.reg.k === state.region ? ' selected' : '') + '>' + esc(x.reg.name) + '</option>'; }).join('') + '</select></label>' +
      '</div>' +

      '<section class="kpis">' +
        kpi('k-n', '0', 'Test takers') + kpi('k-c', '0', 'Completion rate') + kpi('k-s', '0', 'National score, 0 to 100') +
        kpi('k-f', '0', 'Flagged for review', '<span id="k-fn">0</span> ' + D.T.people) +
      '</section>' +

      '<section class="grid2">' +
        '<div class="panel"><div class="panel-h"><div><h2>By region</h2><p class="hint" id="mapSub"></p></div><p class="hint kbd">Tap a region, or use <kbd>←</kbd> <kbd>→</kbd></p></div>' +
          '<div class="tiles" id="tiles" style="grid-template-columns:repeat(6,1fr)">' +
            D.rows.map(function (x, i) { return '<button type="button" class="tile" data-reg="' + x.reg.k + '" style="grid-column:' + (x.reg.c + 1) + ';grid-row:' + (x.reg.r + 1) + ';animation-delay:' + (i * 22) + 'ms" aria-label="' + esc(x.reg.name) + '"><b>' + x.reg.k + '</b><span>0</span></button>'; }).join('') +
          '</div><div class="legend" id="legend"></div></div>' +
        '<div class="panel detail" id="detail" aria-live="polite"></div>' +
      '</section>' +

      '<section class="grid2">' +
        '<div class="panel"><div class="panel-h"><div><h2>National picture</h2><p class="hint">Tap a quality to map it.</p></div></div>' +
          '<div class="qbars" id="qbars">' + dims.slice().sort(function (a, b) { return D.nat[b] - D.nat[a]; }).map(function (k) {
            return '<button type="button" class="qbar" data-dim="' + k + '"><span>' + esc(dimName(D, k)) + '</span><i><s style="--w:' + D.nat[k] + '%"></s></i><b>' + n1(D.nat[k]) + '</b></button>'; }).join('') + '</div>' +
          '<h3 class="sub" id="rankH"></h3><div class="ranks" id="ranks"></div></div>' +
        '<div class="panel"><div class="panel-h"><div><h2>Where to act first</h2><p class="hint">People with a pattern flagged. Tap to see the region.</p></div></div>' +
          '<ol class="prio">' + D.priorities.map(function (p, i) {
            return '<li><button type="button" data-reg="' + p.row.reg.k + '" data-dim="' + p.dim + '"><b data-count="' + p.people + '">0</b><span><strong>' + esc(p.row.org) + '</strong> · ' + esc(dimName(D, p.dim)) + '<small>Average score ' + n1(p.score) + ' · ' + esc(p.row.reg.name) + '</small></span><em aria-hidden="true">→</em></button></li>';
          }).join('') + '</ol>' +
        '</div>' +
      '</section>' +

      '<section class="panel"><div class="panel-h"><div><h2>Region by quality</h2><p class="hint">Tap a column to sort. Tap a row to open the region.</p></div></div>' +
        '<div class="heat-wrap"><table class="heat" id="heat"><thead><tr><th>Region</th><th>' + D.T.org + ' unit</th>' +
          dims.concat(['overall']).map(function (k) { return '<th class="sortable" data-sort="' + k + '" aria-sort="none"><button type="button">' + esc(dimName(D, k)) + '<i aria-hidden="true"></i></button></th>'; }).join('') +
          '<th class="sortable" data-sort="flag" aria-sort="none"><button type="button">Flagged<i aria-hidden="true"></i></button></th></tr></thead><tbody>' +
          D.rows.map(function (x) {
            return '<tr data-reg="' + x.reg.k + '"><th scope="row">' + esc(x.reg.name) + '</th><td class="org">' + esc(x.org) + '</td>' +
              dims.concat(['overall']).map(function (k) { var c = colorOf(val(x, k), R); return '<td class="c" data-k="' + k + '" style="background:' + c.bg + ';color:' + c.fg + '">' + n1(val(x, k)) + '</td>'; }).join('') +
              '<td class="f">' + n1(x.anyFlag * 100) + '%</td></tr>';
          }).join('') +
        '</tbody></table></div></section>' +

      '<section class="panel method"><h2>Method and privacy</h2>' +
        '<p>Each person answered six workplace situations by choosing what they would be most and least likely to do. Answers are scored the same way for everyone, from 0 to 100 per quality. A score below ' + FLAG_AT + ' flags a pattern for a trained reviewer. Scores describe tendencies in these situations; they are not a validated rating of any person.</p>' +
        '<p>Results are shown only for groups of 30 or more. No individual answers appear in this report.</p>' +
        '<p class="sim-inline">All figures on this page are sample data for demonstration only.</p></section>';

    main.querySelectorAll('.panel h2').forEach(function (h) { h.insertAdjacentHTML('beforeend', ' <span class="tag-sample">Sample</span>'); });
    wire();
    placePill(false);
    // Numbers count up
    tween($('#k-n'), D.N, { comma: true, dur: 900 }); tween($('#k-c'), D.completion, { suf: '%' });
    tween($('#k-s'), D.natOverall); tween($('#k-f'), D.flagPct, { suf: '%' }); tween($('#k-fn'), D.flagged, { comma: true, dur: 900 });
    main.querySelectorAll('[data-count]').forEach(function (b) { tween(b, +b.dataset.count, { comma: true, dur: 900 }); });
    setMeasure(state.dim, true); setRegion(state.region, true);
    stickTop();
  }

  function kpi(id, v, label, sub) { return '<div class="kpi"><b id="' + id + '">' + v + '</b><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }

  // ---------- Measure: recolor the map, rank, and highlight the column ----------
  function setMeasure(k, first) {
    state.dim = k; var MR = mapRange();
    main.querySelectorAll('.chips [data-dim]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.dim === k); });
    main.querySelectorAll('.qbar').forEach(function (b) { b.classList.toggle('on', b.dataset.dim === k); });
    main.querySelectorAll('.tile').forEach(function (t) {
      var x = rowOf(t.dataset.reg), v = val(x), c = colorOf(v, MR);
      t.style.background = c.bg; t.style.color = c.fg; t.setAttribute('aria-label', x.reg.name + ', ' + n1(v));
      tween(t.querySelector('span'), v, { dur: first ? 800 : 500 });
    });
    var step = (MR[1] - MR[0]) / 5;
    $('#legend').innerHTML = '<span class="lo">Lower</span>' + STEPS.map(function (c, i) { return '<i style="background:' + c + '" title="' + Math.round(MR[0] + step * i) + '+"></i>'; }).join('') + '<span class="hi">Higher</span>';
    $('#mapSub').textContent = dimName(D, k) + ' · national ' + n1(natVal(k));
    main.querySelectorAll('#heat td.c').forEach(function (td) { td.classList.toggle('col-on', td.dataset.k === k); });
    main.querySelectorAll('#heat th.sortable').forEach(function (th) { th.classList.toggle('col-on', th.dataset.sort === k); });
    var sorted = D.rows.slice().sort(function (a, b) { return val(b) - val(a); });
    $('#rankH').textContent = 'Top and bottom regions · ' + dimName(D, k);
    $('#ranks').innerHTML = rankList(sorted.slice(0, 3), 1) + '<div class="rank-gap" aria-hidden="true">···</div>' + rankList(sorted.slice(-3), 16);
    main.querySelectorAll('#ranks [data-reg]').forEach(function (b) { b.addEventListener('click', function () { setRegion(b.dataset.reg); }); });
    markRegion();
    if (!first) setRegion(state.region, false, true);
  }
  function rankList(list, start) {
    return '<ol class="rank" start="' + start + '">' + list.map(function (x, i) {
      return '<li><button type="button" data-reg="' + x.reg.k + '"><em>' + (start + i) + '</em><span>' + esc(x.reg.name) + '</span><b>' + n1(val(x)) + '</b></button></li>'; }).join('') + '</ol>';
  }

  // ---------- Region: the detail card ----------
  function setRegion(k, first, keepScroll) {
    state.region = k; var x = rowOf(k), ov = x.overall - D.natOverall;
    $('#regSel').value = k; markRegion();
    var dp = x.depts.slice().sort(function (a, b) { return b.overall - a.overall; });
    var el = $('#detail');
    el.innerHTML =
      '<div class="d-top"><div><span class="kick">' + esc(x.org) + ' · ' + fmt(x.n) + ' ' + D.T.people + '</span><h2>' + esc(x.reg.name) + ' <span class="tag-sample">Sample</span></h2></div>' +
        '<div class="d-score"><b id="dScore">' + n1(first ? 0 : x.overall) + '</b><span class="delta ' + (ov >= 0 ? 'up' : 'down') + '">' + (ov >= 0 ? '▲ ' : '▼ ') + sign(ov) + ' vs national</span></div></div>' +
      '<div class="d-bars">' + dims.map(function (q) {
        var v = x.dims[q], d = v - D.nat[q];
        return '<button type="button" class="d-bar' + (state.dim === q ? ' on' : '') + '" data-dim="' + q + '"><span>' + esc(dimName(D, q)) + '</span>' +
          '<i><s style="--w:' + v + '%"></s><u style="left:' + D.nat[q] + '%" title="National ' + n1(D.nat[q]) + '"></u></i>' +
          '<b>' + n1(v) + '</b><em class="' + (d >= 0 ? 'up' : 'down') + '">' + sign(d) + '</em></button>';
      }).join('') + '</div>' +
      '<p class="d-key"><u></u> National average</p>' +
      '<div class="d-note"><span class="pill good">Strongest · ' + esc(dimName(D, x.strong)) + '</span><span class="pill gap">Needs support · ' + esc(dimName(D, x.weak)) + '</span></div>' +
      '<h3 class="sub">Departments</h3><div class="d-depts">' + dp.map(function (p) {
        var c = colorOf(p.overall, R);
        return '<div class="d-dept"><span>' + esc(p.name) + '<small>' + fmt(p.n) + '</small></span><b style="background:' + c.bg + ';color:' + c.fg + '">' + n1(p.overall) + '</b></div>'; }).join('') + '</div>';
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    tween($('#dScore'), x.overall, { dur: 600 });
    el.querySelectorAll('.d-bar').forEach(function (b) { b.addEventListener('click', function () { setMeasure(b.dataset.dim); BFP.haptic(6); }); });
  }
  function markRegion() {
    main.querySelectorAll('.tile').forEach(function (t) { t.classList.toggle('on', t.dataset.reg === state.region); t.setAttribute('aria-pressed', t.dataset.reg === state.region); });
    main.querySelectorAll('#heat tbody tr').forEach(function (tr) { tr.classList.toggle('on', tr.dataset.reg === state.region); });
    main.querySelectorAll('#ranks [data-reg]').forEach(function (b) { b.classList.toggle('on', b.dataset.reg === state.region); });
  }

  // ---------- Sorting the table, with rows gliding to place ----------
  function sortBy(key) {
    var s = state.sort; s.dir = s.key === key ? -s.dir : -1; s.key = key;
    var tb = $('#heat tbody'), rows = Array.from(tb.rows), before = new Map(rows.map(function (r) { return [r, r.getBoundingClientRect().top]; }));
    var get = function (tr) { var x = rowOf(tr.dataset.reg); return key === 'flag' ? x.anyFlag : val(x, key); };
    rows.sort(function (a, b) { return (get(a) - get(b)) * s.dir; }).forEach(function (r) { tb.appendChild(r); });
    main.querySelectorAll('#heat th.sortable').forEach(function (th) { th.setAttribute('aria-sort', th.dataset.sort === key ? (s.dir < 0 ? 'descending' : 'ascending') : 'none'); });
    if (reduce) return;
    rows.forEach(function (r, i) {
      var dy = before.get(r) - r.getBoundingClientRect().top; if (!dy) return;
      r.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 520 + i * 8, easing: 'cubic-bezier(.22,1.2,.36,1)' });
    });
  }

  // ---------- Organization switch with a sliding pill ----------
  function placePill(anim) {
    var seg = $('.seg'), on = seg.querySelector('[aria-selected="true"]'), pill = seg.querySelector('.seg-pill');
    if (!anim) pill.style.transition = 'none';
    pill.style.width = on.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (on.offsetLeft - 4) + 'px)';
    if (!anim) { void pill.offsetWidth; pill.style.transition = ''; }
  }
  function setTrack(t) {
    if (t === state.track) return;
    var seg = $('.seg'); seg.querySelectorAll('[data-track]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.track === t); });
    placePill(true); BFP.haptic(8);
    var y = scrollY;
    main.classList.add('switching');
    setTimeout(function () { state.track = t; state.dim = 'overall'; state.sort = { key: null, dir: -1 }; render(); scrollTo(0, y); main.classList.remove('switching'); placePillFrom(t); }, 220);
  }
  function placePillFrom() { placePill(false); }

  function stickTop() { var bar = document.querySelector('.bar'); $('#toolbar').style.top = (bar ? bar.offsetHeight : 0) + 'px'; }

  // ---------- Events ----------
  function wire() {
    main.querySelectorAll('[data-track]').forEach(function (b) { b.addEventListener('click', function () { setTrack(b.dataset.track); }); });
    main.querySelectorAll('.chips [data-dim], .qbar').forEach(function (b) { b.addEventListener('click', function () { setMeasure(b.dataset.dim); BFP.haptic(6); }); });
    $('#regSel').addEventListener('change', function (e) { setRegion(e.target.value); });
    main.querySelectorAll('.tile').forEach(function (t) {
      t.addEventListener('click', function () {
        setRegion(t.dataset.reg); BFP.haptic(8);
        if (innerWidth < 900) $('#detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      });
      t.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        var x = rowOf(t.dataset.reg), d = val(x) - natVal(state.dim);
        showTip(e, '<b>' + esc(x.reg.name) + '</b><span>' + esc(x.org) + ' · ' + fmt(x.n) + ' ' + D.T.people + '</span><i>' + esc(dimName(D, state.dim)) + '</i><em>' + n1(val(x)) + '</em><i>vs national</i><em>' + sign(d) + '</em><i>Flagged</i><em>' + n1(x.anyFlag * 100) + '%</em>');
        var tr = main.querySelector('#heat tr[data-reg="' + x.reg.k + '"]'); if (tr) tr.classList.add('hl');
      });
      t.addEventListener('pointermove', function (e) { if (!tip.hidden) moveTip(e); });
      t.addEventListener('pointerleave', function () { hideTip(); main.querySelectorAll('#heat tr.hl').forEach(function (r) { r.classList.remove('hl'); }); });
    });
    main.querySelectorAll('.prio [data-reg]').forEach(function (b) {
      b.addEventListener('click', function () { setMeasure(b.dataset.dim); setRegion(b.dataset.reg); BFP.haptic(8); $('#tiles').closest('.panel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
    });
    main.querySelectorAll('#heat tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () { setRegion(tr.dataset.reg); $('#detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
      tr.addEventListener('pointerenter', function () { var t = main.querySelector('.tile[data-reg="' + tr.dataset.reg + '"]'); if (t) t.classList.add('hl'); });
      tr.addEventListener('pointerleave', function () { main.querySelectorAll('.tile.hl').forEach(function (t) { t.classList.remove('hl'); }); });
    });
    main.querySelectorAll('#heat td.c').forEach(function (td) {
      td.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        var x = rowOf(td.parentNode.dataset.reg), k = td.dataset.k, d = val(x, k) - natVal(k);
        showTip(e, '<b>' + esc(x.reg.name) + '</b><span>' + esc(dimName(D, k)) + '</span><i>Score</i><em>' + n1(val(x, k)) + '</em><i>vs national</i><em>' + sign(d) + '</em>' + (k === 'overall' ? '' : '<i>Flagged</i><em>' + n1(x.flags[k] * 100) + '%</em>'));
      });
      td.addEventListener('pointermove', function (e) { if (!tip.hidden) moveTip(e); });
      td.addEventListener('pointerleave', hideTip);
    });
    main.querySelectorAll('#heat th.sortable button').forEach(function (b) { b.addEventListener('click', function () { sortBy(b.parentNode.dataset.sort); BFP.haptic(5); }); });
    $('#pdf').addEventListener('click', function () { buildSummary(); window.print(); });
  }

  // Arrow keys move between regions
  addEventListener('keydown', function (e) {
    if (!D || main.hidden || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var i = D.rows.findIndex(function (x) { return x.reg.k === state.region; }), n = D.rows.length;
    i = (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n; setRegion(D.rows[i].reg.k); e.preventDefault();
    var t = main.querySelector('.tile[data-reg="' + D.rows[i].reg.k + '"]'); if (t && document.activeElement && document.activeElement.classList.contains('tile')) t.focus();
  });
  addEventListener('resize', function () { if (D) { placePill(false); stickTop(); } });

  function bar(label, v, max, unit) { return '<div class="bar-row"><span>' + esc(label) + '</span><i><s style="width:' + Math.min(100, v / max * 100) + '%"></s></i><b>' + n1(v) + (unit || '') + '</b></div>'; }
  function legend(RR) {
    var step = (RR[1] - RR[0]) / 5;
    return '<div class="legend" aria-label="Color scale">' + STEPS.map(function (c, i) { return '<span><i style="background:' + c + '"></i>' + Math.round(RR[0] + step * i) + (i === 4 ? '+' : '') + '</span>'; }).join('') + '</div>';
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
        '<div class="s-sim">Sample data for demonstration only. Not actual PNP, DepEd, or MBHTE results.</div>' +
        '<h1>' + fmt(TOTAL) + ' assessments across 18 regions.</h1>' +
        '<p class="s-lede">Behavioral assessments of uniformed personnel and teachers, July to November 2026. Scores run from 0 to 100 for each quality.</p>' +
        '<h2>Key findings</h2><ol class="s-find">' + findings().map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' +
        '<div class="s-two">' + miniMap(P) + miniMap(Tt) + '</div>' +
      '<p class="s-foot">Sample data for demonstration only · Blackfield Partners</p></section>' +
      '<section class="s-page">' +
        '<div class="s-top"><span class="s-brand">Blackfield Partners</span><span>National snapshot · page 2</span></div>' +
        '<div class="s-sim">Sample data for demonstration only. Not actual PNP, DepEd, or MBHTE results.</div>' +
        '<div class="s-two">' + trackBlock(P) + trackBlock(Tt) + '</div>' +
        '<h2>Where to act first</h2><div class="s-two"><ol class="s-prio">' + prio(P) + '</ol><ol class="s-prio">' + prio(Tt) + '</ol></div>' +
        '<h2>Method and privacy</h2><p class="s-small">Each person answered six workplace situations by choosing what they would be most and least likely to do, scored the same way for everyone. A score below ' + FLAG_AT + ' flags a pattern for a trained reviewer. Scores describe tendencies in these situations and are not a validated rating of any person. Groups under 30 people are not shown, and no individual answers appear. All figures are sample data for demonstration only.</p>' +
        '<p class="s-foot">Sample data for demonstration only · Blackfield Partners</p></section>';
  }

  BFP.gate('guest').then(function () { main.hidden = false; render(); buildSummary(); });
})();
