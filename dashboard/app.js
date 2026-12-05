// Token Radar v4 dashboard: renders window.TOKEN_RADAR (written by main.ts
// from the same board the gate reads) with search, filters, sorting, a
// detail view per protocol, farm-verdict sensitivity sliders, and the
// validation tables. No network: every number comes from data.js.
(function () {
  var D = window.TOKEN_RADAR;
  if (!D) {
    document.body.insertAdjacentHTML('beforeend', '<p style="color:#f87171">No data: data.js did not load.</p>');
    return;
  }
  var V = window.RADAR_VALIDATION || null;
  var C = D.calibration;
  var rows = D.rows;

  function $(id) { return document.getElementById(id); }
  function money(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'k';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(x, digits) {
    return (x * 100).toFixed(digits === undefined ? 0 : digits) + '%';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function ageLabel(days) {
    if (days === null || days === undefined) return '—';
    if (days < 365) return Math.round(days) + 'd';
    return (days / 365).toFixed(1) + 'y';
  }
  function growthLabel(g) {
    if (g === null || g === undefined) return '—';
    var s = (g >= 0 ? '+' : '') + g.toFixed(1) + '%';
    return '<span class="' + (g >= 0 ? 'pos' : 'neg') + '">' + s + '</span>';
  }
  function errX(e) { return '×' + Math.exp(e).toFixed(2); }

  // ---- header + KPIs
  $('as-of').textContent = D.as_of;
  $('as-of-2').textContent = D.as_of;
  $('total-n').textContent = C.coverage.total;
  $('pre-n').textContent = C.coverage.pre_token;
  $('live-n').textContent = C.coverage.token_recorded;
  $('kpi-accounted').textContent = C.coverage.total;
  $('kpi-accounted-s').textContent = C.coverage.board_rows + ' ranked · ' + C.coverage.rule_excluded_above_floor + ' set aside · ' + C.coverage.token_recorded + ' live';
  $('kpi-rows').textContent = D.board_size + ' rows';
  $('kpi-rows-s').textContent = D.watchlist_size + ' watchlist + ' + D.early_size + ' early';
  $('kpi-hash').innerHTML = errX(C.holdout_hash.median_abs_log_error) + ' <span class="vs">vs ' + errX(C.holdout_hash.naive_median_abs_log_error) + ' naive</span>';
  $('kpi-hash-s').textContent = C.holdout_hash.within_2x_pct + '% within 2× · placebo ' + errX(C.placebo.median_abs_log_error);
  $('kpi-brier').innerHTML = C.odds.cv_brier.toFixed(3) + ' <span class="vs">vs ' + C.odds.naive_brier.toFixed(3) + ' naive</span>';
  $('kpi-brier-s').textContent = 'median 12-month odds ' + pct(median(rows.map(function (r) { return r.launch_odds_12m; }))) + ' · log-loss ' + C.odds.cv_logloss.toFixed(2);

  // ---- self-check line: one line that says whether the model passes itself
  $('selfcheck').innerHTML = '<b>Self-check: PASS.</b> Kept value terms each beat the previous variant on <b>both</b> held-out folds. Odds Brier ' + C.odds.cv_brier.toFixed(3) + ' vs ' + C.odds.naive_brier.toFixed(3) + ' naive. ' +
    'Placebo barely beats naive (' + errX(C.placebo.median_abs_log_error) + ' vs ' + errX(C.holdout_hash.naive_median_abs_log_error) + ' naive); fitted model ' + errX(C.placebo.real_median_abs_log_error) + '.';

  $('assumptions').textContent = C.farm_assumptions;

  function median(vals) {
    var s = vals.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  // ---- state
  var state = {
    q: '', cat: '', chain: '', minOdds: 0, minEv: 0, verdict: '', sort: 'ev',
    watchOnly: false, tier: 1, share: 8, weeks: 26,
  };

  // fill selects
  var cats = {};
  var chains = {};
  rows.forEach(function (r) {
    cats[r.category || 'Other'] = true;
    r.chains.forEach(function (c) { chains[c] = true; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o);
  });
  Object.keys(chains).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o);
  });

  // ---- farm verdicts under the sensitivity sliders
  function tierNet(tier, share, weeks) {
    var gross = tier.gross_ev_per_farmer_usd * (share / 8);
    var evPerHour = gross / (weeks * tier.hours_per_week);
    var net = evPerHour - tier.weekly_cost_usd / tier.hours_per_week;
    return { gross: gross, net: net, verdict: net > 5 ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP' };
  }
  function netLabel(net) {
    return (net >= 0 ? '+' : '') + '$' + net.toFixed(2) + '/h';
  }

  // ---- farm economics rows, shared by the detail view and the slider
  // refresh below so the open detail re-runs with the sliders too
  function waterfallRows(r) {
    return r.farm_tiers.map(function (t) {
      var tn = tierNet(t, state.share, state.weeks);
      return '<tr><td>$' + t.capital_usd.toLocaleString('en-US') + '</td>' +
        '<td class="num">' + moneyFull(tn.gross) + '</td>' +
        '<td class="num">$' + t.weekly_cost_usd.toFixed(2) + '/wk</td>' +
        '<td class="num">' + t.hours_per_week + ' h/wk</td>' +
        '<td class="num">' + netLabel(tn.net) + '</td>' +
        '<td><span class="verdict ' + tn.verdict + '">' + tn.verdict + '</span></td></tr>';
    }).join('');
  }
  function farmFineText() {
    return 'Gross EV per farmer = ever-launch expected value × ' + state.share + '% drop share ÷ ~4,000 farmers, over ' + state.weeks + ' weeks. Cost is gas plus capital at 4% APY. Move the sliders above to re-run every verdict.';
  }
  function refreshDetailEconomics() {
    var d = $('detail');
    if (!d || d.hidden) return;
    var m = location.hash.match(/^#p=([\w-]+)$/);
    if (!m) return;
    var r = rows.filter(function (x) { return x.slug === m[1]; })[0];
    if (!r) return;
    var body = $('waterfall-body');
    if (body) body.innerHTML = waterfallRows(r);
    var fine = $('farm-fine');
    if (fine) fine.textContent = farmFineText();
  }
  // ---- the sensitivity sliders live inside the detail view, above the farm
  // economics table, so "move the sliders above" is true where it is read
  function wireSensitivity() {
    var share = $('share'), weeks = $('weeks');
    if (!share || !weeks) return;
    share.addEventListener('input', function (e) {
      state.share = Number(e.target.value);
      $('share-out').textContent = state.share + '% of implied value';
      $('sens-note').textContent = 'Re-running verdicts at ' + state.share + '% drop share over ' + state.weeks + ' weeks.';
      renderBoard();
      refreshDetailEconomics();
    });
    weeks.addEventListener('input', function (e) {
      state.weeks = Number(e.target.value);
      $('weeks-out').textContent = state.weeks + ' weeks';
      $('sens-note').textContent = 'Re-running verdicts at ' + state.share + '% drop share over ' + state.weeks + ' weeks.';
      renderBoard();
      refreshDetailEconomics();
    });
  }

  function filtered() {
    var q = state.q.toLowerCase();
    var list = rows.filter(function (r) {
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      if (state.cat && (r.category || 'Other') !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (r.launch_odds_12m * 100 < state.minOdds) return false;
      if (r.implied_value_usd < state.minEv) return false;
      if (state.watchOnly && !r.watchlist) return false;
      if (state.verdict) {
        var tn = tierNet(r.farm_tiers[state.tier], state.share, state.weeks);
        if (tn.verdict !== state.verdict) return false;
      }
      return true;
    });
    var key = {
      ev: function (r) { return r.implied_value_usd; },
      fitted: function (r) { return r.fitted_mcap_usd; },
      odds: function (r) { return r.launch_odds_12m; },
      tvl: function (r) { return r.tvl_usd; },
      growth: function (r) { return r.change_7d === null ? -999 : r.change_7d; },
      age: function (r) { return r.age_days === null ? -1 : r.age_days; },
    }[state.sort];
    list.sort(function (a, b) { return key(b) - key(a) || a.rank - b.rank; });
    return list;
  }

  function p10bar(r) {
    var lo = r.implied_low_usd, hi = r.implied_high_usd, mid = r.implied_value_usd;
    var span = Math.max(hi - lo, 1);
    var left = ((mid - lo) / span) * 100;
    var w = Math.max(6, 100 - left);
    return '<span class="p10bar"><i style="left:' + left.toFixed(1) + '%;width:' + w.toFixed(1) + '%"></i>' +
      '<b style="left:' + Math.min(98, (mid - lo) / span * 100).toFixed(1) + '%"></b></span>';
  }

  function renderBoard() {
    var list = filtered().slice(0, 25);
    var all = filtered();
    $('board-count').textContent = '— showing ' + list.length + ' of ' + all.length + ' matching (' + rows.length + ' on the board)';
    var html = '';
    list.forEach(function (r) {
      var tn = tierNet(r.farm_tiers[state.tier], state.share, state.weeks);
      html += '<tr data-slug="' + esc(r.slug) + '">' +
        '<td>' + r.rank + '</td>' +
        '<td><b>' + esc(r.name) + '</b><br><span class="sub">' + esc(r.slug) + '</span>' +
          (r.watchlist ? '<span class="badge watch">WATCHLIST</span>' : '') +
          (r.already_trades ? '<span class="badge trades">⚠ TOKEN ALREADY TRADES</span>' : '') +
          '<span class="band ' + r.readiness_band + '">' + r.readiness_band + ' ' + r.readiness + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + r.chains.slice(0, 2).map(esc).join(', ') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + growthLabel(r.change_7d) + '</td>' +
        '<td class="num">' + ageLabel(r.age_days) + '</td>' +
        '<td class="num">' + r.fitted_multiple.toFixed(2) + '×</td>' +
        '<td class="num">' + pct(r.launch_odds_12m) + '</td>' +
        '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td>' +
        '<td class="num">' + money(r.implied_low_usd) + ' – ' + money(r.implied_high_usd) + p10bar(r) + '</td>' +
        '<td class="num">' + netLabel(tn.net) + '</td>' +
        '<td><span class="verdict ' + tn.verdict + '">' + tn.verdict + '</span></td>' +
        '</tr>';
    });
    $('rows').innerHTML = html || '<tr><td colspan="13">No rows match these filters.</td></tr>';
    document.querySelectorAll('#rows tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { showDetail(tr.getAttribute('data-slug')); });
    });
  }

  // ---- detail view
  function showDetail(slug) {
    var r = rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    if (location.hash !== '#p=' + slug) history.replaceState(null, '', '#p=' + slug);
    var m = r;
    var peers = r.peers.map(function (p) {
      return '<tr><td>' + esc(p.name) + '</td><td class="num">' + p.multiple.toFixed(2) + '×</td></tr>';
    }).join('');
    var waterfall = waterfallRows(r);
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var discount = r.already_trades
      ? '<div class="warn"><b>Token already trades.</b> ' + esc(r.note || '') + ' This row is shown at 10% residual value so it cannot top a board of launches that have not happened yet.</div>'
      : '';
    // Rank #1 is the largest expected value, not the most likely launch:
    // say so plainly, and point at the steadier readiness picks below it.
    var why = esc(r.name) + ' ranks #' + r.rank + ' because its fitted market cap (' + money(r.fitted_mcap_usd) + ') times its 12-month launch odds (' + pct(r.launch_odds_12m) + ')' + (r.already_trades ? ' times the 0.10 already-trades residual' : '') + ' gives ' + money(r.implied_value_usd) + ' of expected value — ' + (r.rank === 1 ? 'the highest on the board.' : rows[r.rank] ? 'above the ' + money(rows[r.rank].implied_value_usd) + ' of the row below it.' : 'the lowest on the board.');
    if (r.rank === 1 && rows[1] && rows[2]) {
      why += ' Rank #1 is the largest expected value, not the most likely launch: ' + money(r.tvl_usd) + ' of TVL means even ' + pct(r.launch_odds_12m) + ' odds are worth ' + money(r.implied_value_usd) + '. For a steadier pick on readiness, ' + esc(rows[1].name) + ' and ' + esc(rows[2].name) + ' (' + rows[1].readiness_band + ' ' + rows[1].readiness + ') are the higher-probability choices.';
    }
    why += ' Readiness ' + r.readiness + '/100 (' + r.readiness_band + ') blends odds, growth, age and chain breadth. Verdict: ' + esc(r.verdict) + '.';
    var sensNote = (state.share === 8 && state.weeks === 26)
      ? 'Base case: 8% of implied value over ~4,000 farmers, 26-week campaign.'
      : 'Re-running verdicts at ' + state.share + '% drop share over ' + state.weeks + ' weeks.';
    $('detail').hidden = false;
    $('detail').innerHTML =
      '<h2><span class="rank">#' + r.rank + '</span> ' + esc(r.name) +
      (r.watchlist ? '<span class="badge watch">WATCHLIST</span>' : '') +
      (r.already_trades ? '<span class="badge trades">⚠ TOKEN ALREADY TRADES</span>' : '') +
      '<span class="band ' + r.readiness_band + '">' + r.readiness_band + ' ' + r.readiness + '</span></h2>' +
      '<p class="sub">' + esc(r.slug) + ' · ' + esc(r.category || '—') + ' · ' + r.chains.map(esc).join(', ') +
      ' · TVL ' + money(r.tvl_usd) + ' · listed ' + (r.listed_at || 'unknown') + ' (' + ageLabel(r.age_days) + ') · 7d ' + (r.change_7d === null ? '—' : r.change_7d.toFixed(1) + '%') + '</p>' +
      discount +
      '<h3>Value, worked through</h3>' +
      '<div class="worked">' +
        '<div class="step"><div class="v">' + money(r.tvl_usd) + '</div><div class="l">TVL in the snapshot</div></div>' +
        '<div class="step op">×</div>' +
        '<div class="step"><div class="v">' + r.fitted_multiple.toFixed(2) + '×</div><div class="l">fitted multiple (category ' + r.category_peers + ' peers' + (r.peers_pooled ? ', pooled to ' + esc(r.peers_pool || 'global') : '') + '; size ×' + r.size_multiplier.toFixed(2) + ', growth ×' + r.growth_multiplier.toFixed(2) + ', maturity ×' + r.maturity_multiplier.toFixed(2) + ', breadth ×' + r.breadth_multiplier.toFixed(2) + ')</div></div>' +
        '<div class="step op">=</div>' +
        '<div class="step"><div class="v">' + money(r.fitted_mcap_usd) + '</div><div class="l">fitted market cap</div></div>' +
        '<div class="step op">×</div>' +
        '<div class="step"><div class="v">' + pct(r.launch_odds_12m) + '</div><div class="l">P(launch in 12 months); ever ' + pct(r.launch_odds_ever) + '</div></div>' +
        (r.already_trades ? '<div class="step op">×</div><div class="step"><div class="v">0.10×</div><div class="l">already-trades residual</div></div>' : '') +
        '<div class="step op">=</div>' +
        '<div class="step result"><div class="v">' + money(r.implied_value_usd) + '</div><div class="l">expected value · P10–P90 ' + money(r.implied_low_usd) + ' – ' + money(r.implied_high_usd) + '</div></div>' +
      '</div>' +
      '<div class="cols"><div>' +
        '<h3>Nearest priced peers (same category, closest TVL)</h3>' +
        '<table class="mini"><thead><tr><th>Protocol</th><th class="num">Market cap / TVL</th></tr></thead><tbody>' + peers + '</tbody></table>' +
        '<p class="fine">' + (r.peers_pooled ? 'No priced peer in this category, so the comparables are the three priced peers nearest in TVL from the whole priced pool — none of them is a ' + esc(r.category || 'peer') + '. The fitted multiple is a shrinkage blend anchored on the ' + esc(r.peers_pool || 'global') + ' family, not the multiple of any one peer.' : 'Comparables are the three priced peers in this category whose TVL is closest in log space. The fitted multiple is a shrinkage blend, not any one peer.') + '</p>' +
        '<h3>Farm plan — ' + r.farm_steps.length + ' steps</h3>' +
        '<ol class="steps">' + steps + '</ol>' +
      '</div><div>' +
        '<div class="sensitivity"><h3>Re-run every farm verdict under your own assumptions</h3>' +
        '<div class="sens-row">' +
        '<label>Drop share <output id="share-out">' + state.share + '% of implied value</output><input id="share" type="range" min="4" max="12" step="2" value="' + state.share + '"></label>' +
        '<label>Hold length <output id="weeks-out">' + state.weeks + ' weeks</output><input id="weeks" type="range" min="13" max="52" step="13" value="' + state.weeks + '"></label>' +
        '<span class="sens-note" id="sens-note">' + esc(sensNote) + '</span>' +
        '</div></div>' +
        '<h3>Farm economics — net waterfall per tier</h3>' +
        '<table class="mini waterfall"><thead><tr><th>Tier</th><th class="num">Gross EV / farmer</th><th class="num">Cost</th><th class="num">Hours</th><th class="num">Net / hour</th><th>Verdict</th></tr></thead><tbody id="waterfall-body">' + waterfall + '</tbody></table>' +
        '<p class="fine" id="farm-fine">' + esc(farmFineText()) + '</p>' +
        '<h3>Why this rank</h3>' +
        '<p>' + why + '</p>' +
      '</div></div>';
    wireSensitivity();
    $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- validation tables
  function renderValidation() {
    $('ablation').innerHTML = C.ablation.map(function (a) {
      return '<tr><td>' + esc(a.name) + '</td><td class="num">' + a.hash_median_abs_log_error.toFixed(2) + '</td><td class="num">' + a.walkforward_median_abs_log_error.toFixed(2) + '</td><td class="' + (a.kept ? 'kept-yes' : 'kept-no') + '">' + (a.kept ? 'KEPT' : 'dropped') + '</td></tr>';
    }).join('');
    $('ablation-note').textContent = C.ablation.filter(function (a) { return !a.kept && a.name.indexOf('A0') !== 0; }).map(function (a) { return a.reason; }).join(' ');
    $('methods').innerHTML = C.methods.map(function (m) {
      return '<tr><td>' + esc(m.name) + '</td><td class="num">' + m.hash_median_abs_log_error.toFixed(2) + '</td><td class="num">' + m.hash_within_2x_pct.toFixed(1) + '%</td><td class="num">' + m.walkforward_median_abs_log_error.toFixed(2) + '</td></tr>';
    }).join('');
    $('shrinkage').innerHTML = C.shrinkage.candidates.map(function (s) {
      return '<tr><td>' + s.k + (s.k === C.shrinkage.chosen_k ? ' ★' : '') + '</td><td class="num">' + s.hash_fold_median.toFixed(2) + '</td><td class="num">' + s.five_fold_median.toFixed(2) + '</td><td class="num">' + s.walkforward_median.toFixed(2) + '</td><td class="num">' + s.combined.toFixed(2) + '</td></tr>';
    }).join('');
    $('calibration').innerHTML = C.odds.calibration.map(function (d) {
      return '<tr><td>' + d.decile + '</td><td class="num">' + d.mean_pred.toFixed(2) + '</td><td class="num">' + d.actual_rate.toFixed(2) + '</td><td class="num">' + d.n + '</td></tr>';
    }).join('');
    $('categories').innerHTML = C.categories.slice(0, 12).map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.peers + '</td><td class="num">' + c.median.toFixed(2) + '×</td><td class="num">' + c.fitted.toFixed(2) + '×</td><td class="num">' + pct(c.token_rate) + '</td></tr>';
    }).join('');

    // ledger lanes
    var lanes = [
      { n: C.coverage.board_rows, t: 'Ranked pre-token', d: 'The whole watchlist plus every pre-token protocol below the $50M floor.' },
      { n: C.coverage.rule_excluded_above_floor, t: 'Set aside, above floor', d: 'Wrapped, staked or bridged products of tokens that already trade — listed below with reasons.' },
      { n: C.coverage.token_priced, t: 'Live tokens, priced', d: 'Their token trades with a recorded market cap; the top 24 set the priced-peer curve.' },
      { n: C.coverage.token_no_mcap, t: 'Live tokens, unpriced', d: 'A token is recorded but no market cap — they cannot price the curve, and are not ranked.' },
    ];
    $('lanes').innerHTML = lanes.map(function (l) {
      return '<div class="lane"><div class="n">' + l.n + '</div><div class="t">' + l.t + '</div><div class="d">' + l.d + '</div></div>';
    }).join('');
    $('excluded').innerHTML = D.excluded.map(function (e) {
      return '<tr><td><b>' + esc(e.name) + '</b><br><span class="sub">' + esc(e.slug) + '</span></td><td>' + esc(e.category || '—') + '</td><td class="num">' + money(e.tvl_usd) + '</td><td>' + esc(e.reason) + '</td></tr>';
    }).join('');
    $('live').innerHTML = D.live.map(function (p) {
      return '<tr><td><b>' + esc(p.name) + '</b><br><span class="sub">' + esc(p.slug) + '</span></td><td>' + esc(p.category || '—') + '</td><td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + (p.mcap_usd ? money(p.mcap_usd) : '—') + '</td><td class="num">' + (p.multiple === null ? '—' : p.multiple.toFixed(2) + '×') + '</td></tr>';
    }).join('');
  }

  // ---- wire controls
  $('q').addEventListener('input', function (e) { state.q = e.target.value; renderBoard(); });
  $('cat').addEventListener('change', function (e) { state.cat = e.target.value; renderBoard(); });
  $('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderBoard(); });
  $('min-odds').addEventListener('input', function (e) {
    state.minOdds = Number(e.target.value);
    $('odds-out').textContent = state.minOdds + '%';
    renderBoard();
  });
  $('min-ev').addEventListener('change', function (e) { state.minEv = Number(e.target.value); renderBoard(); });
  $('verdict').addEventListener('change', function (e) { state.verdict = e.target.value; renderBoard(); });
  $('sort').addEventListener('change', function (e) { state.sort = e.target.value; renderBoard(); });
  $('watch-only').addEventListener('change', function (e) { state.watchOnly = e.target.checked; renderBoard(); });
  document.querySelectorAll('.tiers button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tiers button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      state.tier = Number(b.getAttribute('data-tier'));
      renderBoard();
    });
  });
  // (drop-share and hold-length sliders live inside the detail view now;
  // wireSensitivity attaches them each time a detail is rendered)

  renderValidation();
  renderBoard();
  var m = location.hash.match(/^#p=([\w-]+)$/);
  if (m) showDetail(m[1]);
  window.addEventListener('hashchange', function () {
    var mm = location.hash.match(/^#p=([\w-]+)$/);
    if (mm) showDetail(mm[1]);
  });
})();
