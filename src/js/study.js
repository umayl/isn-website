// The concept study (/study/). Every value drawn or written here is one of the
// reader's answers, embedded by the build; nothing is computed from ISN here.
const dataEl = document.getElementById('study-data');
if (dataEl) start(JSON.parse(dataEl.textContent));

function start(data) {
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmtT = (t) => String(Number(t.toFixed(4)));
  const num = (p) => {
    if (!p.x || !p.x.includes('/')) return { text: p.d, exact: null };
    return { text: `≈ ${Number(p.v.toPrecision(5))}`, exact: p.x };
  };

  const state = { scene: 0, forked: false, i: 0, view: 'lanes' };
  const trail = [];
  let here = -1;

  const scene = () => data.scenes[state.scene];
  const seriesId = () => {
    const id = scene().series;
    return id === 'ball' && state.forked ? 'ballFork' : id;
  };
  const series = () => data.series[seriesId()];
  const nearest = (ts, t) => ts.reduce((best, x, i) => (Math.abs(x - t) < Math.abs(ts[best] - t) ? i : best), 0);
  const label = (row, t) => row.label.replace('{t}', fmtT(t));
  const isNumeric = (s) => s.rows[0].points.some((p) => typeof p.v === 'number');

  // ——— Trail: only what the visitor did, in order.
  // Consecutive reads along the axis collapse into one entry, so the trail stays a list of steps.
  function record(text, { fork = false, read = false } = {}) {
    trail.splice(here + 1);
    if (read && trail.at(-1)?.read) trail.pop();
    trail.push({ text, read, fork: fork || state.forked, state: { ...state } });
    if (trail.length > 24) trail.shift();
    here = trail.length - 1;
    renderTrail();
  }
  function renderTrail() {
    $('trail-list').innerHTML = trail.map((e, n) => `<li${e.fork ? ' class="is-fork"' : ''}><button type="button" data-entry="${n}"${n === here ? ' aria-current="step"' : ''}>${e.fork && (n === 0 || !trail[n - 1].fork) ? '<span class="fork-mark">Fork</span> ' : ''}${esc(e.text).replace(/(\S*ₜ\S*)/g, '<code class="nt">$1</code>')}</button></li>`).join('');
  }
  $('trail-list').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-entry]');
    if (!b) return;
    here = Number(b.dataset.entry);
    Object.assign(state, trail[here].state);
    render();
    renderTrail();
  });

  // ——— The sheet: which lines supplied the current readings.
  function renderSheet() {
    const s = scene();
    const bench = !s.panel;
    document.querySelector('[data-panel="bench"]').hidden = !bench;
    document.querySelector('[data-panel="packages"]').hidden = bench;
    if (!bench) return;
    const sr = series();
    for (const el of document.querySelectorAll('.study-sheet')) el.hidden = el.dataset.sheet !== sr.sheet;
    const sheet = document.querySelector(`.study-sheet[data-sheet="${sr.sheet}"]`);
    const won = new Set(), path = new Set();
    for (const row of sr.rows) {
      const p = row.points[state.i];
      if (p.k !== 'value') continue;
      if (p.e) for (const e of p.e) { if (e[2]) won.add(e[2]); }
      else if (p.line) won.add(p.line);
      for (const l of p.chain ?? []) path.add(l);
    }
    const changed = data.sheets[sr.sheet].forkLine;
    for (const ln of sheet.querySelectorAll('.ln')) {
      const n = Number(ln.dataset.line);
      ln.classList.toggle('is-won', won.has(n));
      ln.classList.toggle('is-path', !won.has(n) && path.has(n));
      ln.classList.toggle('is-changed', n === changed);
    }
    $('fork').hidden = !s.fork || state.forked;
    $('unfork').hidden = !s.fork || !state.forked;
  }

  // ——— The plot: Lanes or Orbit, both drawn from the same readings.
  // Drawn at the panel's own width, so the labels stay legible on a phone.
  let W = 640, L = 92;
  const R = 20;
  const el = (name, attrs, text) => {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  let geometry = null;

  function lanesGeometry(sr) {
    const ts = sr.t;
    const x = (t) => L + ((t - ts[0]) / (ts.at(-1) - ts[0])) * (W - L - R);
    return { x, t: (px) => ts[0] + ((px - L) / (W - L - R)) * (ts.at(-1) - ts[0]) };
  }

  // Runs of equal readings along the axis, for the lanes.
  function runs(points, key) {
    const out = [];
    points.forEach((p, i) => {
      let v;
      if (p.k !== 'value') v = null;
      else if (key === null) v = 'value';
      else { const e = p.e?.find((e) => e[0] === key); v = e ? e[1] : null; }
      const last = out.at(-1);
      if (last && last.v === v) last.to = i;
      else out.push({ v, from: i, to: i });
    });
    return out;
  }

  function lanes(svg, sr) {
    const g = lanesGeometry(sr);
    const ts = sr.t;
    geometry = { kind: 'lanes', ...g };
    const numeric = isNumeric(sr);
    const keyed = !numeric && sr.rows[0].points.some((p) => p.e);
    const keys = keyed ? [...new Set(sr.rows[0].points.flatMap((p) => (p.e ?? []).map((e) => e[0])))] : [];
    const curveKeys = keys.filter((k) => sr.rows[0].points.every((p) => !p.e || !p.e.find((e) => e[0] === k) || p.e.find((e) => e[0] === k)[3] !== null));
    const laneKeys = keys.filter((k) => !curveKeys.includes(k));
    const curves = numeric ? [{ row: sr.rows[0], get: (p) => (typeof p.v === 'number' ? p.v : null), name: sr.rows[0].name }]
      : curveKeys.map((k) => ({ row: sr.rows[0], get: (p) => p.e?.find((e) => e[0] === k)?.[3] ?? null, name: k }));
    const laneRows = numeric ? sr.rows.map((row) => ({ row, key: null, name: row.name }))
      : laneKeys.map((k) => ({ row: sr.rows[0], key: k, name: k }));
    const curveTop = 18, curveBottom = curves.length ? 150 : 18;
    const laneH = 34;
    const laneTop = curves.length ? 178 : 40;
    const axisY = laneTop + laneRows.length * laneH + 8;
    svg.setAttribute('viewBox', `0 0 ${W} ${axisY + 30}`);

    // The current call's scope, as the reader reported it.
    const p0 = sr.rows[0].points[state.i];
    if (p0.s && (p0.s[0] !== null || p0.s[1] !== null)) {
      const a = g.x(Math.max(ts[0], p0.s[0] ?? ts[0])), b = g.x(Math.min(ts.at(-1), p0.s[1] ?? ts.at(-1)));
      svg.append(el('rect', { class: 'scope-band', x: a, y: curveTop - 8, width: Math.max(1, b - a), height: axisY - curveTop + 8 }));
      const right = a > W / 2;
      svg.append(el('text', { class: 'scope-label', x: right ? b - 4 : a + 4, y: curveTop + 2, 'text-anchor': right ? 'end' : 'start' }, `scope ${p0.scope}`));
    }

    for (const c of curves) {
      const vals = c.row.points.map(c.get);
      const finite = vals.filter((v) => v !== null);
      const lo = Math.min(0, ...finite), hi = Math.max(...finite);
      const y = (v) => curveBottom - ((v - lo) / ((hi - lo) || 1)) * (curveBottom - curveTop - 14);
      let d = '';
      vals.forEach((v, i) => { if (v === null) return; d += `${i && vals[i - 1] !== null ? 'L' : 'M'}${g.x(ts[i]).toFixed(1)} ${y(v).toFixed(1)}`; });
      svg.append(el('line', { class: 'baseline', x1: L, x2: W - R, y1: y(lo === 0 ? 0 : lo), y2: y(lo === 0 ? 0 : lo) }));
      svg.append(el('path', { class: 'curve', d }));
      svg.append(el('text', { class: 'row-name', x: L - 10, y: curveTop + 14, 'text-anchor': 'end' }, c.name));
      const v = vals[state.i];
      if (v !== null) svg.append(el('circle', { class: 'cursor-dot', cx: g.x(ts[state.i]), cy: y(v), r: 5 }));
    }

    laneRows.forEach((lane, n) => {
      const y = laneTop + n * laneH;
      svg.append(el('text', { class: 'row-name', x: L - 10, y: y + 17, 'text-anchor': 'end' }, lane.name));
      for (const r of runs(lane.row.points, lane.key)) {
        const a = g.x(ts[r.from]) - (r.from ? (g.x(ts[1]) - g.x(ts[0])) / 2 : 0);
        const b = g.x(ts[r.to]) + (r.to < ts.length - 1 ? (g.x(ts[1]) - g.x(ts[0])) / 2 : 0);
        if (r.v === null) {
          svg.append(el('rect', { class: 'gap', x: a + 1, y: y + 4, width: Math.max(1, b - a - 2), height: 20 }));
          if (b - a > 64) svg.append(el('text', { class: 'gap-label', x: (a + b) / 2, y: y + 18, 'text-anchor': 'middle' }, 'no value'));
        } else {
          svg.append(el('rect', { class: 'run', x: a + 1, y: y + 4, width: Math.max(1, b - a - 2), height: 20 }));
          if (lane.key && b - a > r.v.length * 8 + 14) svg.append(el('text', { class: 'run-label', x: a + 7, y: y + 18 }, r.v));
        }
      }
    });

    // Axis: whole-number ticks, or tenths for a short axis.
    const span = ts.at(-1) - ts[0];
    const step = span <= 1 ? 0.1 : 1;
    svg.append(el('line', { class: 'axis', x1: L, x2: W - R, y1: axisY, y2: axisY }));
    for (let t = Math.ceil(ts[0] / step) * step; t <= ts.at(-1) + 1e-9; t += step) {
      const x = g.x(t);
      svg.append(el('line', { class: 'tick', x1: x, x2: x, y1: axisY, y2: axisY + 5 }));
      svg.append(el('text', { class: 'tick-label', x, y: axisY + 20, 'text-anchor': 'middle' }, `${fmtT(t)}ₜ`));
    }
    const cx = g.x(ts[state.i]);
    svg.append(el('line', { class: 'cursor', x1: cx, x2: cx, y1: curveTop - 8, y2: axisY }));
  }

  function orbit(svg, sr) {
    const ts = sr.t;
    const cx = W / 2, cy = 160, r0 = 44, r1 = 118, rSeen = 132;
    const a0 = -210, a1 = 30;
    const ang = (t) => ((a0 + ((t - ts[0]) / (ts.at(-1) - ts[0])) * (a1 - a0)) * Math.PI) / 180;
    const pt = (t, r) => [cx + r * Math.cos(ang(t)), cy + r * Math.sin(ang(t))];
    svg.setAttribute('viewBox', `0 0 ${W} 300`);
    geometry = {
      kind: 'orbit',
      t: (px, py) => {
        let a = (Math.atan2(py - cy, px - cx) * 180) / Math.PI;
        while (a > a1 + 60) a -= 360;
        while (a < a0 - 60) a += 360;
        a = Math.min(a1, Math.max(a0, a));
        return ts[0] + ((a - a0) / (a1 - a0)) * (ts.at(-1) - ts[0]);
      },
    };
    const arc = (r, from, to) => {
      const [x0, y0] = pt(ts[from], r), [x1, y1] = pt(ts[to], r);
      const large = Math.abs(ang(ts[to]) - ang(ts[from])) > Math.PI ? 1 : 0;
      return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    svg.append(el('path', { class: 'baseline', d: arc(r0, 0, ts.length - 1) }));
    const drop = sr.rows[0].points;
    const hi = Math.max(...drop.filter((p) => typeof p.v === 'number').map((p) => p.v));
    let d = '';
    drop.forEach((p, i) => {
      if (typeof p.v !== 'number') return;
      const [x, y] = pt(ts[i], r0 + (p.v / hi) * (r1 - r0));
      d += `${i && typeof drop[i - 1].v === 'number' ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    svg.append(el('path', { class: 'curve', d }));
    const seen = sr.rows[1];
    if (seen) for (const r of runs(seen.points, null)) svg.append(el('path', { class: r.v === null ? 'gap-arc' : 'run-arc', d: arc(rSeen, r.from, r.to) }));
    const [lx, ly] = pt(ts[0], rSeen);
    svg.append(el('text', { class: 'row-name', x: lx - 10, y: ly - 6, 'text-anchor': 'end' }, 'seen'));
    const [dx, dy] = pt(ts[0], r0 + 20);
    svg.append(el('text', { class: 'row-name', x: dx - 10, y: dy - 8, 'text-anchor': 'end' }, 'drop'));
    for (let t = Math.ceil(ts[0]); t <= ts.at(-1); t++) {
      const [x, y] = pt(t, rSeen + 18);
      svg.append(el('text', { class: 'tick-label', x, y: y + 4, 'text-anchor': 'middle' }, `${t}ₜ`));
    }
    const [ex, ey] = pt(ts[state.i], rSeen + 6);
    svg.append(el('line', { class: 'cursor', x1: cx, y1: cy, x2: ex, y2: ey }));
    const p = drop[state.i];
    if (typeof p.v === 'number') {
      const [x, y] = pt(ts[state.i], r0 + (p.v / hi) * (r1 - r0));
      svg.append(el('circle', { class: 'cursor-dot', cx: x, cy: y, r: 5 }));
    }
    svg.append(el('circle', { class: 'hub', cx, cy, r: 3 }));
  }

  let plotKey = '';
  function renderPlot(ease = false) {
    const s = scene();
    if (s.panel) return;
    const sr = series();
    const svg = $('plot');
    const key = `${seriesId()}:${state.view}`;
    const oldDot = ease && key === plotKey ? svg.querySelector('.cursor-dot') : null;
    let previous = null;
    if (oldDot) {
      const box = oldDot.getBoundingClientRect();
      const matrix = svg.getScreenCTM();
      if (matrix) previous = new DOMPoint(box.left + box.width / 2, box.top + box.height / 2).matrixTransform(matrix.inverse());
    }
    plotKey = key;
    W = Math.round(Math.min(640, Math.max(320, svg.getBoundingClientRect().width || 640)));
    L = W < 480 ? 64 : 92;
    svg.replaceChildren();
    const flat = sr.t.length === 1;
    const scrub = $('scrub');
    const scrubRow = scrub.closest('.study-scrub');
    $('plot-wrap').hidden = flat;
    scrubRow.hidden = flat;
    const canOrbit = seriesId().startsWith('ball');
    const inOrbit = canOrbit && state.view === 'orbit';
    scrubRow.toggleAttribute('data-lanes', !flat && !inOrbit);
    const pick = $('view-pick');
    pick.value = canOrbit ? state.view : 'lanes';
    pick.querySelector('[value="orbit"]').disabled = !canOrbit;
    pick.disabled = flat;
    $('view-note').textContent = flat ? 'This stream reads the same at every t.' : (canOrbit ? '' : 'Orbit draws numeric streams only.');
    if (flat) return;
    if (inOrbit) orbit(svg, sr);
    else {
      lanes(svg, sr);
      // The SVG and scrub row share horizontal padding. Use its viewBox to
      // align the range's thumb travel with the axis even when the SVG scales.
      const percent = (x) => `${100 * x / W}%`;
      scrubRow.style.setProperty('--axis-start', percent(L));
      scrubRow.style.setProperty('--axis-end', percent(R));
      scrubRow.style.setProperty('--after-cursor', percent(W - geometry.x(sr.t[state.i])));
    }
    const dot = svg.querySelector('.cursor-dot');
    if (previous && dot && !reduced.matches) {
      const dx = previous.x - Number(dot.getAttribute('cx'));
      const dy = previous.y - Number(dot.getAttribute('cy'));
      const style = getComputedStyle(document.documentElement);
      dot.animate([
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: 'translate(0, 0)' },
      ], {
        duration: parseFloat(style.getPropertyValue('--motion-fade')) || 180,
        easing: style.getPropertyValue('--motion-ease').trim() || 'ease-out',
      });
    }
    scrub.max = String(sr.t.length - 1);
    scrub.value = String(state.i);
    scrub.setAttribute('aria-valuetext', `t = ${fmtT(sr.t[state.i])}`);
    $('scrub-out').textContent = `t = ${fmtT(sr.t[state.i])}`;
  }

  // ——— The reading, docked under the view: value, source line, inner call.
  function readingRows(sr) {
    const t = sr.t[state.i];
    return sr.rows.map((row) => {
      const p = row.points[state.i];
      const q = `<code class="nt">${esc(sr.t.length === 1 ? row.label.replace(/ at \{t\}$/, '') : label(row, t))}</code>`;
      if (p.k !== 'value') {
        return `<div class="r is-gap"><dt>${q}</dt><dd><span class="value">no value</span> <span class="why">No scope covers <code class="nt">${esc(fmtT(t))}ₜ</code>. The gap is shown, not filled.</span></dd></div>`;
      }
      if (p.e) {
        return `<div class="r"><dt>${q}</dt><dd><table class="entries"><tbody>${p.e.map((e) => `<tr><th scope="row"><code class="nt">${esc(e[0])}</code></th><td><code class="nt value">${esc(e[1])}</code></td><td class="from">← line ${e[2]}</td></tr>`).join('')}</tbody></table></dd></div>`;
      }
      const n = num(p);
      const inner = !p.call ? '' : p.call === label(row, t) ? `<span class="why">Scope <code class="nt">${esc(p.scope)}</code></span>`
        : `<span class="why">Inner call <code class="nt">${esc(p.call)}</code>, scope <code class="nt">${esc(p.scope)}</code></span>`;
      return `<div class="r"><dt>${q}</dt><dd><code class="nt value"${n.exact ? ` title="exactly ${esc(n.exact)}"` : ''}>${esc(n.text)}</code> <span class="from">← line ${p.line}</span>${inner}</dd></div>`;
    }).join('');
  }

  function renderReading() {
    const s = scene();
    if (s.panel) return;
    const sr = series();
    $('reading').innerHTML = `<p class="reading-bar">Reading <span class="src">from the ISN reader</span></p><dl>${readingRows(sr)}</dl>`;
    $('plot-desc').textContent = sr.rows.map((row) => {
      const p = row.points[state.i];
      const q = label(row, sr.t[state.i]);
      if (p.k !== 'value') return `${q}: no value.`;
      if (p.e) return `${q}: ${p.e.map((e) => `${e[0]} ${e[1]} from line ${e[2]}`).join(', ')}.`;
      return `${q} is ${num(p).text}, from line ${p.line}.`;
    }).join(' ');
  }

  // ——— Package preview (concept): a figure posed by the reader's values.
  function renderPreview() {
    const s = scene();
    $('preview').hidden = s.preview !== 'rig';
    $('unfold').hidden = !s.unfold;
    if (s.preview !== 'rig') return;
    const p = series().rows[0].points[state.i];
    const svg = $('rig');
    svg.replaceChildren();
    const get = (k) => p.e?.find((e) => e[0] === k);
    const angle = get('angle')?.[3];
    const on = get('hitbox')?.[1] === 'on';
    svg.append(el('line', { class: 'ground', x1: 20, x2: 220, y1: 132, y2: 132 }));
    const fig = el('g', { class: p.k === 'value' ? 'figure' : 'figure is-idle' });
    fig.append(el('circle', { cx: 96, cy: 44, r: 10 }));
    fig.append(el('path', { d: 'M96 56 L96 100 M96 100 L84 132 M96 100 L110 132' }));
    const phi = ((135 - ((angle ?? 0) + 45) * (180 / 110)) * Math.PI) / 180;
    const hx = 96 + 26 * Math.cos(phi), hy = 66 - 26 * Math.sin(phi);
    fig.append(el('path', { d: `M96 66 L${hx.toFixed(1)} ${hy.toFixed(1)}` }));
    if (typeof angle === 'number') {
      const tx = hx + 62 * Math.cos(phi), ty = hy - 62 * Math.sin(phi);
      fig.append(el('path', { class: 'blade', d: `M${hx.toFixed(1)} ${hy.toFixed(1)} L${tx.toFixed(1)} ${ty.toFixed(1)}` }));
      if (on) fig.append(el('rect', { class: 'hitbox', x: (tx - 16).toFixed(1), y: (ty - 16).toFixed(1), width: 32, height: 32 }));
    }
    svg.append(fig);
    const phase = get('phase');
    const text = p.k !== 'value' ? 'no value: the swing is over' : `phase: ${phase[1]} · angle: ${angle}${on ? ' · hitbox: on' : ''}`;
    $('rig-desc').textContent = `Figure posed from the reading: ${text}.`;
  }

  function renderScene() {
    for (const b of document.querySelectorAll('.scene-tab')) {
      if (Number(b.dataset.scene) === state.scene) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    }
    for (const b of document.querySelectorAll('.env-tree [data-goto]')) {
      if (Number(b.dataset.goto) === state.scene) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
    const s = scene();
    $('env-path').textContent = s.panel ? 'packages /' : document.querySelector(`.study-sheet[data-sheet="${series().sheet}"] .crumbs`).textContent.replace(/\s+/g, ' ').trim();
    for (const t of document.querySelectorAll('.scene-text')) t.hidden = Number(t.dataset.scene) !== state.scene;
    $('prev').disabled = state.scene === 0;
    $('next').disabled = state.scene === data.scenes.length - 1;
  }

  function render() {
    renderScene();
    renderSheet();
    renderPlot();
    renderReading();
    renderPreview();
  }

  const sheetName = () => document.querySelector(`.study-sheet[data-sheet="${series().sheet}"] .crumbs strong`)?.textContent ?? '';

  function goScene(n, { scroll = false } = {}) {
    if (n < 0 || n >= data.scenes.length || n === state.scene) return;
    state.scene = n;
    const s = scene();
    if (s.series) {
      state.view = s.view;
      state.i = nearest(series().t, s.t);
    }
    render();
    record(`Scene ${n + 1}${s.panel ? ': packages (concept)' : `: ${sheetName()}${state.view === 'orbit' ? ' · View: Orbit' : ''}`}`);
    if (scroll) {
      const top = $('scene').getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.6) $('scene').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function readEntry() {
    const sr = series();
    const row = sr.rows[0], p = row.points[state.i];
    const q = sr.t.length === 1 ? row.label : label(row, sr.t[state.i]);
    if (p.k !== 'value') return `Read ${q}: no value`;
    if (p.e) return `Read ${q}`;
    const text = num(p).text;
    return `Read ${q} ${text.startsWith('≈') ? text : `= ${text}`}`;
  }

  function setIndex(i, ease = false) {
    const sr = series();
    i = Math.max(0, Math.min(sr.t.length - 1, i));
    if (i === state.i) return false;
    state.i = i;
    renderSheet();
    renderPlot(ease);
    renderReading();
    renderPreview();
    return true;
  }

  // ——— Input: range input for keyboard, the plot for pointer and touch.
  let moved = false;
  let rangePressed = false;
  $('scrub').addEventListener('pointerdown', () => { rangePressed = true; });
  for (const type of ['pointerup', 'pointercancel', 'blur']) {
    $('scrub').addEventListener(type, () => { rangePressed = false; });
  }
  $('scrub').addEventListener('input', (e) => { if (setIndex(Number(e.target.value), !rangePressed)) moved = true; });
  $('scrub').addEventListener('change', () => { if (moved) record(readEntry(), { read: true }); moved = false; });

  const svg = $('plot');
  const toIndex = (ev) => {
    const box = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const px = ((ev.clientX - box.left) / box.width) * vb.width;
    const py = ((ev.clientY - box.top) / box.height) * vb.height;
    return nearest(series().t, geometry.t(px, py));
  };
  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    if (!geometry || ev.button !== 0 || !ev.isPrimary || ev.target.closest('text')) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, live: ev.pointerType !== 'touch' };
    if (!drag.live) return;
    svg.setPointerCapture(ev.pointerId);
    ev.preventDefault();
    if (setIndex(toIndex(ev))) moved = true;
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!geometry || !drag || ev.pointerId !== drag.id) return;
    if (!drag.live) {
      const dx = Math.abs(ev.clientX - drag.x), dy = Math.abs(ev.clientY - drag.y);
      if (dy > 8 && dy > dx) { drag = null; return; }
      if (dx <= 6 || dx <= dy) return;
      drag.live = true;
      svg.setPointerCapture(ev.pointerId);
    }
    if (setIndex(toIndex(ev))) moved = true;
  });
  const release = (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.live && ev.type === 'pointerup' && setIndex(toIndex(ev), true)) moved = true;
    if (moved) record(readEntry(), { read: true });
    moved = false;
    drag = null;
    if (svg.hasPointerCapture(ev.pointerId)) svg.releasePointerCapture(ev.pointerId);
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);

  $('view-pick').addEventListener('change', (e) => {
    state.view = e.target.value;
    renderPlot();
    record(`View: ${state.view === 'orbit' ? 'Orbit' : 'Lanes'}`);
  });
  $('fork').addEventListener('click', () => {
    const t = series().t[state.i];
    state.forked = true;
    state.i = nearest(series().t, t);
    render();
    record(`Edit line 3: ${data.sheets.ballFork.forkLabel}`, { fork: true });
    $('unfork').focus();
  });
  $('unfork').addEventListener('click', () => {
    const t = series().t[state.i];
    state.forked = false;
    state.i = nearest(series().t, t);
    render();
    record('Back to the original sheet, r: 1/2');
    $('fork').focus();
  });
  document.querySelector('.scenes').addEventListener('click', (ev) => {
    const b = ev.target.closest('.scene-tab');
    if (b) goScene(Number(b.dataset.scene), { scroll: true });
  });
  $('env').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-goto]');
    if (b) goScene(Number(b.dataset.goto));
  });
  $('prev').addEventListener('click', () => goScene(state.scene - 1));
  $('next').addEventListener('click', () => goScene(state.scene + 1));

  state.i = nearest(series().t, scene().t);
  state.view = scene().view;
  render();
  record(`Opened ${sheetName()}`);
  let drawnAt = W;
  new ResizeObserver(() => {
    const w = Math.round(Math.min(640, Math.max(320, $('plot').getBoundingClientRect().width || 640)));
    if (Math.abs(w - drawnAt) > 24) { drawnAt = w; renderPlot(); }
  }).observe($('plot-wrap'));
}
