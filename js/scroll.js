(function () {
  'use strict';

  var PX_PER_BN = 1; // the scale: one CSS pixel per billion 2025 dollars
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = { layer: 'core' };

  function $(s) { return document.querySelector(s); }
  function load(n) {
    return fetch('data/' + n + '.json').then(function (r) {
      if (!r.ok) { throw new Error(n + '.json (' + r.status + ')'); }
      return r.json();
    });
  }

  // ---------- drafting dial (decorative) ----------
  function startRadar() {
    var cv = $('#radar'), ctx = cv.getContext('2d');
    var W, H, R, cx, cy, dpr, angle = -Math.PI / 2, last = 0, visible = true, marks = [];
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W / 2; cy = H * 0.47; R = Math.min(W, H) * 0.44;
    }
    var L = 'rgba(242,246,255,', F = '12px "Courier Prime", Courier, monospace';
    function draw(t) {
      var dt = last ? Math.min(t - last, 50) : 16; last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      // centre lines run the full sheet, dash-dot as in drafting
      ctx.strokeStyle = L + '0.14)'; ctx.setLineDash([18, 5, 3, 5]);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = L + '0.3)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      // degree scale
      ctx.font = F; ctx.fillStyle = L + '0.5)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (var d = 0; d < 360; d += 10) {
        var r0 = R * (d % 30 === 0 ? 0.95 : d % 10 === 0 ? 0.97 : 0.985), th = (d - 90) * Math.PI / 180;
        ctx.strokeStyle = L + (d % 30 === 0 ? '0.4)' : '0.2)');
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(th) * r0, cy + Math.sin(th) * r0); ctx.lineTo(cx + Math.cos(th) * R, cy + Math.sin(th) * R); ctx.stroke();
      }
      // slow sweep arm with a hatched wake
      if (!reduced) { angle += dt * 0.00035; }
      ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 0.95, angle - 0.5, angle); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = L + '0.07)';
      for (var k = -R; k < R; k += 7) { ctx.beginPath(); ctx.moveTo(cx + k - R, cy - R); ctx.lineTo(cx + k + R, cy + R); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = L + '0.45)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angle) * R * 0.95, cy + Math.sin(angle) * R * 0.95); ctx.stroke();
      // plotted marks appear where the arm passes, drawn as small crosses
      if (!reduced && Math.random() < 0.012) { var br = R * (0.2 + Math.random() * 0.7); marks.push({ x: cx + Math.cos(angle) * br, y: cy + Math.sin(angle) * br, life: 1 }); }
      marks = marks.filter(function (m) { return m.life > 0; });
      marks.forEach(function (m) {
        ctx.strokeStyle = 'rgba(228,67,45,' + m.life + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(m.x - 5, m.y); ctx.lineTo(m.x + 5, m.y); ctx.moveTo(m.x, m.y - 5); ctx.lineTo(m.x, m.y + 5); ctx.stroke();
        m.life -= dt / 5000;
      });
      ctx.lineWidth = 1;
      if (visible && !reduced) { requestAnimationFrame(draw); }
    }
    size();
    window.addEventListener('resize', function () { size(); if (reduced || !visible) { draw(performance.now()); } });
    new IntersectionObserver(function (es) {
      var was = visible; visible = es[0].isIntersecting;
      if (visible && !was && !reduced) { last = 0; requestAnimationFrame(draw); }
    }).observe(cv);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { if (reduced) { draw(performance.now()); } }); }
    requestAnimationFrame(draw);
  }
  startRadar();

  Promise.all([load('g'), load('benchmarks'), load('unit_costs'), load('war_cost')]).then(function (d) { init(d[0], d[1], d[2], d[3]); })
    .catch(function (e) {
      $('#app').insertAdjacentHTML('afterbegin', '<div class="error"><p>The data could not be loaded (' + e.message + '). If you opened the file from your disk, serve the folder instead: <code>python3 -m http.server</code>.</p></div>');
    });

  function init(g, b, u, w) {
    var D = g.deflator.index, F = D['2025'] / D['1996'];
    var cats = {}; g.categories.forEach(function (c) { cats[c.id] = c; });
    function totalBn(layer) { // billions of 2025 dollars
      return g.layers[layer].category_ids.reduce(function (s, id) { return s + cats[id].value_bn_1996usd; }, 0) * F;
    }
    var coreBn = totalBn('core');

    // unit costs
    var sc = u.school, k = sc.inflation_to_2025.index_to / sc.inflation_to_2025.index_from;
    var schoolCost = (sc.nominal_2022_23_usd.current + sc.nominal_2022_23_usd.total) / 2 * k; // dollars per student-year
    var so = u.solar, fleetBn = so.fleet_gwac * so.capex_usd_per_wac.central; // GWac x $/W = $bn
    var capBn = so.cap_multiple_of_fleet * fleetBn;

    // the five civilian columns (Brookings values, same dollars as G)
    var civilIds = [
      { id: 'energy', name: 'Energy', short: 'Energy' },
      { id: 'science_space', name: 'Science & space', short: 'Science' },
      { id: 'education', name: 'Education', short: 'Education' },
      { id: 'transportation', name: 'Transport', short: 'Transport' },
      { id: 'health', name: 'Health', short: 'Health' }
    ];
    var byId = {}; b.items.forEach(function (i) { byId[i.id] = i; });
    var civil = civilIds.map(function (c) { var it = byId[c.id]; return { id: c.id, name: c.name, short: c.short, bn: it.brookings * 1000 * F }; });
    var civilSum = civil.reduce(function (s, c) { return s + c.bn; }, 0);

    function tri(bn, d) { return '$' + (bn / 1000).toFixed(d == null ? 1 : d) + ' trillion'; }
    function mil(n) { return Math.round(n / 1e6).toLocaleString('en-US') + ' million'; }

    // ---------- opening counter ----------
    var anim = null;
    function runCounter(el, target, ms) {
      if (anim) { cancelAnimationFrame(anim); }
      var t0 = null, from = 0;
      function frame(t) {
        if (!t0) { t0 = t; }
        var p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
        var v = from + (target - from) * e;
        el.innerHTML = '$' + (v / 1000).toFixed(1) + '<span class="unit"> trillion</span>';
        if (p < 1) { anim = requestAnimationFrame(frame); }
      }
      if (reduced) { el.innerHTML = '$' + (target / 1000).toFixed(1) + '<span class="unit"> trillion</span>'; return; }
      anim = requestAnimationFrame(frame);
    }

    // ---------- the scale track ----------
    var isNarrow = window.matchMedia('(max-width: 640px)');
    function cols() {
      return isNarrow.matches ? { cols: 'repeat(5, 1.6rem) 4.2rem minmax(0, 1fr)', gap: '0.25rem' }
                              : { cols: 'repeat(5, 4.6rem) 9rem minmax(0, 1fr)', gap: '0.75rem' };
    }

    function buildTrack() {
      var total = totalBn(state.layer);
      var c = cols(), scale = $('#scale');
      scale.style.setProperty('--cols', c.cols); scale.style.setProperty('--gap', c.gap);

      var head = '';
      civil.forEach(function (cv) { head += '<div class="h" data-end="' + cv.bn + '">' + (isNarrow.matches ? cv.short : cv.name) + '</div>'; });
      head += '<div class="h nuke">' + (isNarrow.matches ? 'Bomb' : 'Nuclear weapons') + '</div><div></div>';
      $('#lanes-head').innerHTML = head;

      var html = '';
      civil.forEach(function (cv) {
        var h = cv.bn * PX_PER_BN;
        html += '<div class="lane"><div class="col-civil" style="height:' + h + 'px"></div>' +
          '<div class="col-end"><b>' + tri(cv.bn) + '</b>' + cv.name + '</div></div>';
      });

      var H = total * PX_PER_BN, ticks = '';
      for (var t = 1000; t < total; t += 1000) {
        ticks += '<div class="tick" style="top:' + t * PX_PER_BN + 'px"><span class="tick-label">$' + (t / 1000) + 'T</span></div>';
      }
      if (state.layer === 'core_plus_defense') { ticks += '<div class="layer-line" style="top:' + coreBn * PX_PER_BN + 'px"></div>'; }
      html += '<div class="lane"><div class="nuke-shell" id="nuke-shell" style="height:' + H + 'px"><div class="nuke-fill" id="nuke-fill"></div>' + ticks + '</div></div>';

      // notes beside the bomb, placed at the dollar amount they describe
      var notes = [];
      notes.push({ at: 40, big: 'Start', text: 'The box at the bottom of the screen converts the amount scrolled into school-years and solar capacity.' });
      notes.push({ at: civil[0].bn, civil: true, big: 'Energy ends', text: 'Federal energy spending, 1940\u201396: ' + tri(civil[0].bn) + '.' });
      notes.push({ at: civil[1].bn, civil: true, big: 'Science and space end', text: 'Federal science, space and technology spending, 1940\u201396, including NASA: ' + tri(civil[1].bn) + '.' });
      var last = civil.reduce(function (m, c) { return Math.max(m, c.bn); }, 0);
      notes.push({ at: last, civil: true, big: 'All five end here', text: 'Education, transport and health end by this point. The nuclear column is at ' + Math.round(last / total * 100) + '% of its length.' });
      notes.push({ at: total / 2, big: 'Halfway', text: tri(total / 2) + ' so far, equal to ' + mil(total / 2 * 1e9 / schoolCost) + ' student-years of public school at today\u2019s cost.' });
      if (state.layer === 'core_plus_defense') {
        notes.push({ at: coreBn, big: 'Weapons end here', text: 'The remaining ' + tri(total - coreBn) + ' is spending on defense against nuclear attack.' });
      }
      if (total > capBn) {
        notes.push({ at: capBn, big: '40 solar fleets', text: 'Enough to build the current US utility-scale solar fleet 40 times. Solar is not converted beyond this point.' });
      }
      notes.push({ at: total - 140, big: tri(total), text: 'For comparison, the five hatched columns add up to ' + tri(civilSum) + '.' });
      notes.sort(function (a, z) { return a.at - z.at; });
      // keep notes from overlapping: at least 170px apart
      for (var i = 1; i < notes.length; i++) { if (notes[i].at - notes[i - 1].at < 170) { notes[i].at = notes[i - 1].at + 170; } }

      html += '<div class="lane notes" style="height:' + H + 'px">' + notes.map(function (n) {
        return '<div class="note' + (n.civil ? ' civil' : ' bomb') + '" style="top:' + n.at + 'px"><p><span class="n-big">' + n.big + '</span>' + n.text + '</p></div>';
      }).join('') + '</div>';

      $('#track').innerHTML = html;
      $('#track').style.paddingBottom = '9rem';
      onScroll();
    }

    // ---------- scroll: fill the bomb's column and drive the meter ----------
    var meter = $('#meter'), ticking = false;
    function onScroll() {
      ticking = false;
      var total = totalBn(state.layer);
      var shell = $('#nuke-shell'); if (!shell) { return; }
      var top = shell.getBoundingClientRect().top;
      var pos = Math.max(0, Math.min(total * PX_PER_BN, window.innerHeight * 0.62 - top));
      $('#nuke-fill').style.height = pos + 'px';
      var bn = pos / PX_PER_BN;
      var inTrack = top < window.innerHeight * 0.62 && shell.getBoundingClientRect().bottom > window.innerHeight * 0.62;
      meter.classList.toggle('on', inTrack);
      $('#m-main').textContent = '$' + (bn / 1000).toFixed(2) + ' trillion';
      $('#m-school').textContent = mil(bn * 1e9 / schoolCost);
      $('#m-solar').textContent = bn > capBn ? '40+' : (bn / fleetBn).toFixed(1);
      Array.prototype.forEach.call(document.querySelectorAll('#lanes-head .h[data-end]'), function (h) {
        h.classList.toggle('gone', bn > parseFloat(h.getAttribute('data-end')));
      });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener('resize', onScroll);
    isNarrow.addEventListener('change', buildTrack);

    // ---------- spend it yourself ----------
    var civBn = {}; civil.forEach(function (c) { civBn[c.id] = c.bn; });
    var STEP = 10; // billions per slider step
    var spendItems = [
      { id: 'school', name: 'Public school', fill: 'var(--f-solid)', pat: 'solid',
        res: function (bn) { return mil(bn * 1e9 / schoolCost); },
        unit: function () { return 'student-years of public school, at $' + Math.round(schoolCost).toLocaleString('en-US') + ' each'; },
        line: function (bn) { return mil(bn * 1e9 / schoolCost) + ' student-years of public school'; } },
      { id: 'science', name: 'Science and space', fill: 'var(--f-diag)', pat: 'diag',
        res: function (bn) { return times(bn / civBn.science_space); },
        unit: function () { return 'all federal science, space and technology spending from 1940 to 1996'; },
        line: function (bn) { return times(bn / civBn.science_space) + ' all US federal science and space spending, 1940\u201396'; } },
      { id: 'health', name: 'Health', fill: 'var(--f-cross)', pat: 'cross',
        res: function (bn) { return times(bn / civBn.health); },
        unit: function () { return 'all federal health spending from 1940 to 1996'; },
        line: function (bn) { return times(bn / civBn.health) + ' all US federal health spending, 1940\u201396'; } },
      { id: 'solar', name: 'Solar power', fill: 'var(--f-dots)', pat: 'dots', cap: capBn,
        res: function (bn) { return Math.round(bn / so.capex_usd_per_wac.central).toLocaleString('en-US') + ' GW'; },
        unit: function (bn) { return 'of utility-scale solar: ' + (bn / fleetBn).toFixed(1) + '\u00d7 today\u2019s US fleet (we stop at 40\u00d7)'; },
        line: function (bn) { return Math.round(bn / so.capex_usd_per_wac.central).toLocaleString('en-US') + ' GW of solar power, ' + (bn / fleetBn).toFixed(0) + '\u00d7 the current US fleet'; } },
      { id: 'transport', name: 'Transport', fill: 'var(--f-horiz)', pat: 'horiz',
        res: function (bn) { return times(bn / civBn.transportation); },
        unit: function () { return 'all federal transport spending from 1940 to 1996, highways included'; },
        line: function (bn) { return times(bn / civBn.transportation) + ' all US federal transport spending, 1940\u201396'; } }
    ];
    function times(x) { return (x < 10 ? x.toFixed(1) : Math.round(x)) + '\u00d7'; }
    var alloc = {}; spendItems.forEach(function (it) { alloc[it.id] = 0; });
    // restore a shared allocation from ?s=school.40,solar.20 (percent of the budget)
    (function () {
      var s = new URLSearchParams(location.search).get('s');
      if (!s) { return; }
      s.split(',').forEach(function (kv) { var a = kv.split('.'); if (a[0] in alloc) { alloc[a[0]] = Math.max(0, Math.min(100, parseFloat(a[1]) || 0)) / 100; } });
      alloc.__pct = true;
    })();

    function spent() { return spendItems.reduce(function (s, it) { return s + alloc[it.id]; }, 0); }
    function budget() { return totalBn(state.layer); }

    function renderSpend(rebuild) {
      var B = budget();
      if (alloc.__pct) { // convert shared percentages into dollars once the budget is known
        delete alloc.__pct;
        spendItems.forEach(function (it) { alloc[it.id] = Math.min(alloc[it.id] * B, it.cap || Infinity); });
      }
      // a layer switch can shrink the budget: scale down to fit
      var sp = spent(); if (sp > B) { spendItems.forEach(function (it) { alloc[it.id] *= B / sp; }); }
      if (rebuild) {
        $('#items').innerHTML = spendItems.map(function (it) {
          return '<div class="item" style="--fill:' + it.fill + '">' +
            '<h3><span class="sw" aria-hidden="true"></span><span class="nm">' + it.name + '</span><span class="amt" id="amt-' + it.id + '"></span></h3>' +
            '<p class="res" id="res-' + it.id + '"></p><p class="res-unit" id="unit-' + it.id + '"></p>' +
            '<input type="range" id="r-' + it.id + '" min="0" max="' + Math.floor(B / STEP) * STEP + '" step="' + STEP + '" aria-label="Dollars for ' + it.name + '">' +
            '</div>';
        }).join('');
        spendItems.forEach(function (it) {
          $('#r-' + it.id).addEventListener('input', function (e) {
            var others = spent() - alloc[it.id];
            var v = Math.min(parseFloat(e.target.value), B - others, it.cap || Infinity);
            alloc[it.id] = Math.max(0, v);
            updateSpend();
          });
        });
      }
      updateSpend();
    }

    var urlTimer = null;
    function updateSpend() {
      var B = budget(), left = Math.max(0, B - spent());
      $('#budget-left').textContent = tri(left, 2) + ' left';
      $('#budget-of').textContent = 'of ' + tri(B);
      $('#budget-bar').innerHTML = spendItems.filter(function (it) { return alloc[it.id] > 0; }).map(function (it) {
        return '<div class="b" style="flex:0 0 ' + (alloc[it.id] / B * 100) + '%;background:' + it.fill + '" title="' + it.name + '"></div>';
      }).join('');
      spendItems.forEach(function (it) {
        var bn = alloc[it.id];
        $('#r-' + it.id).value = bn;
        $('#amt-' + it.id).textContent = tri(bn, bn > 0 && bn < 100 ? 2 : 1);
        $('#res-' + it.id).textContent = it.res(bn);
        $('#unit-' + it.id).textContent = it.unit(bn);
      });
      clearTimeout(urlTimer);
      urlTimer = setTimeout(function () {
        var p = new URLSearchParams(location.search), parts = [];
        spendItems.forEach(function (it) { if (alloc[it.id] > 0) { parts.push(it.id + '.' + (alloc[it.id] / B * 100).toFixed(1)); } });
        if (parts.length) { p.set('s', parts.join(',')); } else { p.delete('s'); }
        var qs = p.toString();
        history.replaceState(null, '', (qs ? '?' + qs : location.pathname) + location.hash);
      }, 300);
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (btn) {
      btn.addEventListener('click', function () {
        var B = budget(), k = btn.getAttribute('data-preset');
        spendItems.forEach(function (it) {
          alloc[it.id] = k === 'even' ? Math.min(B / spendItems.length, it.cap || Infinity) : (k === 'school' && it.id === 'school' ? B : 0);
        });
        updateSpend();
      });
    });

    function shareLines() {
      return spendItems.filter(function (it) { return alloc[it.id] >= STEP; }).map(function (it) { return it.line(alloc[it.id]); });
    }
    function shareText() {
      var lines = shareLines(), B = budget(), left = B - spent();
      var t = 'The US spent at least ' + tri(B) + ' (2025 dollars) on nuclear weapons from 1940 to 1996. With that money I would have paid for:\n';
      t += lines.length ? lines.map(function (l) { return '- ' + l; }).join('\n') : '- nothing yet';
      if (left >= 50) { t += '\n...and still had ' + tri(left) + ' left.'; }
      return t + '\n' + location.href;
    }
    function status(msg) { $('#share-status').textContent = msg; }

    $('#copy-text').addEventListener('click', function () {
      if (!navigator.clipboard) { status('Copying is not available here.'); return; }
      navigator.clipboard.writeText(shareText()).then(function () { status('Copied.'); }, function () { status('Copying was blocked by the browser.'); });
    });

    function pattern(c, kind) {
      var t = document.createElement('canvas'); t.width = t.height = 14; var x = t.getContext('2d');
      x.strokeStyle = x.fillStyle = '#f2f6ff'; x.lineWidth = 3;
      if (kind === 'solid') { x.fillRect(0, 0, 14, 14); }
      if (kind === 'diag' || kind === 'cross') { x.beginPath(); x.moveTo(-2, 16); x.lineTo(16, -2); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(12, 16); x.lineTo(16, 12); x.stroke(); }
      if (kind === 'cross') { x.lineWidth = 2; x.beginPath(); x.moveTo(-2, -2); x.lineTo(16, 16); x.stroke(); }
      if (kind === 'dots') { x.beginPath(); x.arc(7, 7, 2.6, 0, Math.PI * 2); x.fill(); }
      if (kind === 'horiz') { x.fillRect(0, 5, 14, 3.5); }
      return c.createPattern(t, 'repeat');
    }
    $('#make-card').addEventListener('click', function () {
      var S = 1080, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      var c = cv.getContext('2d'), B = budget();
      var stencil = '"Big Shoulders Display", Impact, sans-serif', type = '"Courier Prime", Courier, monospace';
      c.fillStyle = '#173f6e'; c.fillRect(0, 0, S, S);
      for (var g = 0; g <= S; g += 96) { c.fillStyle = 'rgba(242,246,255,0.07)'; c.fillRect(g, 0, 1, S); c.fillRect(0, g, S, 1); }
      c.strokeStyle = '#f2f6ff'; c.lineWidth = 2; c.strokeRect(40, 40, S - 80, S - 80);
      c.fillStyle = '#f2f6ff'; c.font = '400 34px ' + type; c.fillText('The US spent at least', 90, 150);
      c.font = '800 175px ' + stencil; c.fillText(tri(B).replace(' trillion', 'T'), 84, 335);
      // red stamp
      c.save(); c.translate(700, 175); c.rotate(-0.15); c.strokeStyle = c.fillStyle = '#e4432d'; c.lineWidth = 3;
      c.font = '800 34px ' + stencil; var sw = c.measureText('MINIMUM ESTIMATE').width; c.strokeRect(-14, -44, sw + 28, 64); c.fillText('MINIMUM ESTIMATE', 0, 0); c.restore();
      c.fillStyle = '#f2f6ff'; c.font = '400 32px ' + type; c.fillText('on nuclear weapons, 1940\u201396. I\u2019d have bought:', 90, 390);
      var x = 90, wTot = S - 180;
      c.strokeStyle = '#f2f6ff'; c.lineWidth = 2; c.strokeRect(90, 425, wTot, 34);
      spendItems.forEach(function (it) { var wd = alloc[it.id] / B * (wTot - 8); if (wd > 0) { c.fillStyle = pattern(c, it.pat); c.fillRect(x + 4, 429, Math.max(wd - 4, 1), 26); x += wd; } });
      var y = 540, rows = spendItems.filter(function (it) { return alloc[it.id] >= STEP; });
      var labels = { school: 'student-years of public school', science: 'all federal science and space, 1940\u201396',
        health: 'all federal health spending, 1940\u201396', transport: 'all federal transport, 1940\u201396' };
      if (!rows.length) { c.fillStyle = '#f2f6ff'; c.font = '400 40px ' + type; c.fillText('Nothing yet. Move the sliders first.', 90, y); }
      rows.slice(0, 5).forEach(function (it) {
        c.fillStyle = pattern(c, it.pat); c.fillRect(92, y - 36, 34, 40); c.strokeStyle = '#f2f6ff'; c.lineWidth = 2; c.strokeRect(92, y - 36, 34, 40);
        c.fillStyle = '#f2f6ff'; c.font = '800 60px ' + stencil; var r = it.res(alloc[it.id]); c.fillText(r, 150, y + 4);
        var wNum = c.measureText(r).width; c.font = '400 26px ' + type;
        var lab = it.id === 'solar' ? 'of solar, ' + (alloc[it.id] / fleetBn).toFixed(0) + '\u00d7 the US fleet' : labels[it.id];
        c.fillText(lab, 166 + wNum, y);
        y += 88;
      });
      var left = B - spent();
      if (left >= 50) { c.fillStyle = '#f2f6ff'; c.font = '400 30px ' + type; c.fillText('...and ' + tri(left) + ' still unspent.', 90, y); }
      // title block
      c.strokeStyle = '#f2f6ff'; c.lineWidth = 2; c.strokeRect(40, S - 130, S - 80, 90); c.beginPath(); c.moveTo(640, S - 130); c.lineTo(640, S - 40); c.stroke();
      c.fillStyle = '#f2f6ff'; c.font = '800 44px ' + stencil; c.fillText('WHAT THE BOMB COST', 70, S - 70);
      c.font = '400 21px ' + type; c.fillText('By Henrique Barbosa', 665, S - 100); c.fillText('Source: Atomic Audit, 1998', 665, S - 74); c.fillText('2025 US dollars', 665, S - 48);
      $('#card-img').src = cv.toDataURL('image/png');
      $('#card-out').hidden = false;
      status('');
    });

    // ---------- deterrence break-even ----------
    var C0 = w.C_unit_tri_2025usd * 1000; // billions of 2025 dollars, one World War II
    var CMIN = 0.5, CMAX = 50;
    function cFromSlider(v) { return CMIN * Math.pow(CMAX / CMIN, v / 1000); }
    function sliderFromC(m) { return 1000 * Math.log(m / CMIN) / Math.log(CMAX / CMIN); }
    $('#c-range').value = Math.round(sliderFromC(1));
    var ww2 = w.death_context_not_valued;
    $('#d-world').textContent = Math.round(ww2.world_deaths_ww2_range.low / 1e6) + ' to ' + Math.round(ww2.world_deaths_ww2_range.high / 1e6) + ' million';
    $('#d-us').textContent = ww2.us_military_deaths_ww2.value.toLocaleString('en-US');

    $('#f-ticks').innerHTML = w.slider_markers.f_values.map(function (f) {
      var pct = f * 100; return '<button type="button" data-f="' + pct + '" style="left:' + ((pct - 5) / 95 * 100) + '%">' + pct + '%</button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-f]'), function (bt) {
      bt.addEventListener('click', function () { $('#f-range').value = bt.getAttribute('data-f'); renderDeter(); });
    });
    $('#c-ticks').addEventListener('click', function (e) {
      var bt = e.target.closest('[data-m]'); if (!bt) { return; }
      $('#c-range').value = Math.round(sliderFromC(parseFloat(bt.getAttribute('data-m')))); renderDeter();
    });
    $('#f-range').addEventListener('input', renderDeter);
    $('#c-range').addEventListener('input', renderDeter);

    function pct(x) { return x >= 10 ? Math.round(x) + '%' : (x >= 1 ? x.toFixed(1) + '%' : x.toFixed(2) + '%'); }
    function renderDeter() {
      var G = totalBn(state.layer), f = parseFloat($('#f-range').value) / 100, m = cFromSlider(parseFloat($('#c-range').value));
      var C = m * C0, p = f * G / C * 100;
      $('#f-out').textContent = Math.round(f * 100) + '% of the arsenal';
      $('#c-out').textContent = (m < 10 ? m.toFixed(1) : Math.round(m)) + '\u00d7 World War II (' + tri(C) + ')';
      // markers on the war-size slider: multiples of WWII, plus where p* reaches 100%
      var be = f * G / C0, marks = w.slider_markers.C_multiples_of_unit.map(function (k) {
        return '<button type="button" data-m="' + k + '" style="left:' + sliderFromC(k) / 10 + '%">' + k + '\u00d7</button>';
      });
      if (be > CMIN && be < CMAX) { marks.push('<button type="button" class="be" data-m="' + be + '" style="left:' + sliderFromC(be) / 10 + '%;top:0.95rem">Break-even</button>'); }
      $('#c-ticks').innerHTML = marks.join('');
      $('#v-big').textContent = pct(p);
      var fill = $('#pbar-fill'); fill.style.width = Math.min(100, p) + '%'; fill.classList.toggle('over', p > 100);
      $('#v-text').textContent = p > 100
        ? 'Above 100%. Even preventing a war this size with certainty would not cover the cost. It needs a larger war or a smaller share of the arsenal.'
        : 'The spending breaks even if the arsenal lowered the probability of a war this costly by at least ' + pct(p) + ' (percentage points, over the whole period).';
      $('#pm-main').textContent = pct(p);
      $('#v-formula').textContent = 'p* = ' + Math.round(f * 100) + '% \u00d7 ' + tri(G) + ' \u00f7 ' + tri(C);
    }

    (function () {
      var pm = $('#pmeter'), seen = { ctl: false, v: false };
      function upd() { pm.classList.toggle('on', isNarrow.matches && seen.ctl && !seen.v); }
      new IntersectionObserver(function (es) { es.forEach(function (e) { seen[e.target.classList.contains('verdict') ? 'v' : 'ctl'] = e.isIntersecting; }); upd(); })
        .observe(document.querySelector('.controls'));
      new IntersectionObserver(function (es) { seen.v = es[0].isIntersecting; upd(); }).observe(document.querySelector('.verdict'));
      isNarrow.addEventListener('change', upd);
    })();

    // ---------- layer switch ----------
    function setLayer(layer, animate) {
      state.layer = layer;
      Array.prototype.forEach.call(document.querySelectorAll('[data-layer]'), function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-layer') === layer ? 'true' : 'false');
      });
      var total = totalBn(layer);
      $('#layer-note').textContent = layer === 'core'
        ? 'Building, deploying and controlling the bomb. A minimum estimate, in 2025 dollars.'
        : 'Adds defending against nuclear attack. A minimum estimate, in 2025 dollars.';
      if (animate) { runCounter($('#counter'), total, 2200); }
      $('#end-counter').textContent = tri(total);
      $('#end-post').textContent = 'And it is a floor: the study behind it counts only costs it could document.';
      buildTrack();
      renderSpend(true);
      renderDeter();
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-layer]'), function (btn) {
      btn.addEventListener('click', function () {
        var p = new URLSearchParams(location.search); p.set('layer', btn.getAttribute('data-layer'));
        history.replaceState(null, '', '?' + p.toString() + location.hash);
        setLayer(btn.getAttribute('data-layer'), true);
      });
    });
    var q = new URLSearchParams(location.search).get('layer');
    setLayer(g.layers[q] ? q : 'core', true);
  }
})();
