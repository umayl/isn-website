// Behaviour for isn-lang.org. Every page is complete without this script:
// each instrument shows its reading at one coordinate, commands can be
// selected and copied by hand, and the menus are native popovers. Every
// reading shown here was taken by the reference reader at build time.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');

function valueText(f) {
  const rows = f.rows.map((r) => `${r.k ? `${r.k} ` : ''}${r.v}${r.exact !== r.v ? ` (approximately ${r.v.replace(/^≈/, '')}; exact ${r.exact})` : ''}${r.l ? `, ${r.l}` : ''}`).join('; ');
  return `t = ${f.t}: ${f.query} at ${f.t}ₜ; ${rows}`;
}

function readoutRow(f, r, fig) {
  const div = document.createElement('div');
  if (r.k) div.dataset.key = r.k;
  const dt = document.createElement('dt');
  dt.textContent = r.k ?? (f.gap ? 'reading' : 'value');
  const dd = document.createElement('dd');
  const v = document.createElement('code');
  v.className = 'nt';
  v.dataset.motion = 'numeral';
  v.textContent = r.v;
  if (r.v.startsWith('≈')) v.setAttribute('aria-label', `approximately ${r.v.slice(1).trim()}`);
  const sourceLine = /^line (\d+)$/.exec(r.l);
  const l = sourceLine ? document.createElement('button') : document.createElement('small');
  if (sourceLine) {
    const id = `${fig.id}-line-${sourceLine[1]}`;
    l.type = 'button';
    l.className = 'source-ref';
    l.textContent = r.l;
    l.setAttribute('aria-label', `Show source line ${sourceLine[1]}${r.k ? ` for ${r.k}` : ''}`);
    l.setAttribute('aria-controls', id);
    l.addEventListener('click', () => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
      target.focus({ preventScroll: true });
    });
  } else {
    l.textContent = r.l;
  }
  if (r.exact !== r.v) {
    const details = document.createElement('details');
    details.className = 'exact-value';
    const summary = document.createElement('summary');
    summary.textContent = 'Exact value';
    const exact = document.createElement('code');
    exact.className = 'nt';
    exact.textContent = r.exact;
    details.append(summary, exact);
    dd.append(v, details, ' ', l);
  } else dd.append(v, ' ', l);
  div.append(dt, dd);
  return div;
}

// Where each instrument stands is kept in the history entry, so Back returns
// to the same t even when the page is not restored from the cache (§79).
const saved = () => (history.state && typeof history.state === 'object' ? history.state : {});
const remember = (id, t) => {
  try { history.replaceState({ ...saved(), [`t:${id}`]: t }, ''); } catch { /* history unavailable */ }
};

// A label that does not fit its segment is hidden; the title still names it.
function fitLabels(root) {
  for (const seg of root.querySelectorAll('.seg:not(.point)')) {
    const span = seg.firstElementChild;
    if (span) seg.classList.toggle('is-clipped', span.scrollWidth > seg.clientWidth + 1);
  }
}

// Code and terminals scroll in their own box only when they must; only then
// are they a named, focusable region for native scrolling.
function fitScroller(el) {
  const over = el.scrollWidth > el.clientWidth + 1;
  el.classList.toggle('is-scrollable', over);
  if (over) {
    el.tabIndex = 0;
    el.setAttribute('role', 'region');
    if (el.dataset.label) el.setAttribute('aria-label', el.dataset.label);
  } else {
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
  }
}

function sourceExplorer(fig, data, currentFrame) {
  const panel = fig.querySelector('[data-source-explorer]');
  if (!panel) return () => {};
  const code = fig.querySelector('pre.code');
  const lines = [...code.querySelectorAll('.ln')];
  const scopes = [...fig.querySelectorAll('.scopes .row')];
  const hint = panel.querySelector('[data-source-hint]');
  const status = panel.querySelector('[data-source-status]');
  const clear = panel.querySelector('[data-source-clear]');
  const copy = panel.querySelector('[data-source-copy]');
  const fallback = panel.querySelector('[data-source-fallback]');
  const selected = new Set();
  let preview = null;
  let anchor = null;
  const text = (line) => [...line.childNodes].slice(1).map((node) => node.textContent).join('');
  const updateSelection = () => {
    for (const line of lines) {
      const on = selected.has(Number(line.dataset.line));
      line.classList.toggle('is-selected', on);
      line.setAttribute('aria-checked', String(on));
    }
    status.textContent = selected.size ? `${selected.size} ${selected.size === 1 ? 'line' : 'lines'} selected` : 'No lines selected';
    clear.disabled = copy.disabled = selected.size === 0;
    fallback.hidden = true;
  };
  const inspect = (line) => {
    preview = line;
    const number = line ? Number(line.dataset.line) : null;
    const entries = line ? data.entries.filter((e) => number >= e.line && number <= e.endLine) : [];
    for (const item of lines) item.classList.toggle('is-inspecting', item === line);
    for (const row of scopes) row.classList.toggle('is-inspecting', entries.some((entry) => Number(row.dataset.entry) === entry.index));
    if (!line) {
      hint.textContent = 'Hover or focus a line. Click or press Space to select; Shift selects a range.';
      return;
    }
    const frame = currentFrame();
    const supplied = frame.rows.filter((row) => row.l === `line ${number}`).map((row) => row.k ?? 'the value');
    const relation = supplied.length
      ? `Supplies ${supplied.join(', ')} at t = ${frame.t}.`
      : `Not listed as a direct source of a displayed value at t = ${frame.t}.`;
    const scope = entries.length === 1 ? `Scope ${entries[0].scopeText}. `
      : entries.length ? `Scopes on this line: ${entries.map((entry) => entry.scopeText).join(', ')}. ` : '';
    hint.textContent = `Line ${number}. ${scope}${relation}`;
  };
  const choose = (line, range) => {
    const number = Number(line.dataset.line);
    if (range && anchor !== null) {
      for (let i = Math.min(anchor, number); i <= Math.max(anchor, number); i++) selected.add(i);
    } else {
      if (selected.has(number)) selected.delete(number);
      else selected.add(number);
      anchor = number;
    }
    updateSelection();
  };
  for (const [index, line] of lines.entries()) {
    line.setAttribute('role', 'checkbox');
    line.setAttribute('aria-checked', 'false');
    line.setAttribute('aria-label', `Line ${line.dataset.line}: ${text(line).trim()}`);
    line.setAttribute('aria-describedby', hint.id);
    line.tabIndex = index === 0 ? 0 : -1;
    line.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') inspect(line); });
    line.addEventListener('pointerleave', () => inspect(lines.includes(document.activeElement) ? document.activeElement : null));
    line.addEventListener('focus', () => {
      for (const item of lines) item.tabIndex = item === line ? 0 : -1;
      inspect(line);
    });
    line.addEventListener('blur', () => inspect(null));
    line.addEventListener('click', (event) => {
      line.focus({ preventScroll: true });
      choose(line, event.shiftKey);
    });
    line.addEventListener('keydown', (event) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        choose(line, event.shiftKey);
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? lines.length - 1
          : Math.max(0, Math.min(lines.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
        if (event.shiftKey) {
          if (anchor === null) anchor = Number(line.dataset.line);
          choose(lines[next], true);
        }
        lines[next].focus();
      }
    });
  }
  clear.addEventListener('click', () => {
    selected.clear();
    anchor = null;
    updateSelection();
  });
  copy.addEventListener('click', async () => {
    const value = lines.filter((line) => selected.has(Number(line.dataset.line))).map(text).join('\n');
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Selected lines copied';
      fallback.hidden = true;
    } catch {
      fallback.querySelector('textarea').value = value;
      fallback.hidden = false;
      status.textContent = 'Copy unavailable. Use the field below to copy manually.';
    }
  });
  code.dataset.explorable = '';
  panel.hidden = false;
  return () => inspect(preview);
}

const sized = 'ResizeObserver' in window ? new ResizeObserver((entries) => {
  for (const en of entries) {
    const el = en.target;
    if (el.matches('pre')) fitScroller(el);
    else fitLabels(el);
  }
}) : null;
for (const el of document.querySelectorAll('pre.code, pre.terminal, .table-scroll')) {
  if (el.matches('pre')) { fitScroller(el); sized?.observe(el); }
}

for (const fig of document.querySelectorAll('[data-instrument]')) {
  const data = JSON.parse(fig.querySelector('script[data-frames]').textContent);
  const n = data.frames.length;
  const input = fig.querySelector('.scrub input');
  const chart = fig.querySelector('.chart');
  const overlay = fig.querySelector('.overlay');
  const out = fig.querySelector('.readout');
  const cursor = fig.querySelector('.cursor b');
  const lines = [...fig.querySelectorAll('.code .ln')];
  const scopes = [...fig.querySelectorAll('.scopes .row')];
  const keySegments = [...fig.querySelectorAll('.keys .seg[data-entry]')];
  const play = fig.querySelector('[data-play]');
  const preview = fig.querySelector('[data-visn-preview]');
  const previewFrames = preview ? JSON.parse(preview.querySelector('script').textContent) : null;
  const previewDot = preview?.querySelector('circle');
  const previewLabel = preview?.querySelector('[data-preview-label]');
  for (const line of lines) {
    line.id = `${fig.id}-line-${line.dataset.line}`;
    line.tabIndex = -1;
  }
  // Frames that read differently from the one before: where "Next change" stops.
  const sig = data.frames.map((f) => JSON.stringify([f.rows, f.won, f.gap]));
  const changes = sig.map((s, i) => i > 0 && s !== sig[i - 1]);

  // The readout keeps the height of its tallest frame, so moving t never
  // shifts the page around it.
  const dl = out.querySelector('dl');
  const distinct = [...new Map(data.frames.map((f) => [JSON.stringify(f.rows), f])).values()];
  const reserve = () => {
    const probe = dl.cloneNode(false);
    probe.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${dl.getBoundingClientRect().width}px`;
    out.append(probe);
    let max = 0;
    for (const f of distinct) {
      probe.replaceChildren(...f.rows.map((r) => readoutRow(f, r, fig)));
      max = Math.max(max, probe.getBoundingClientRect().height);
    }
    probe.remove();
    dl.style.minHeight = `${Math.ceil(max)}px`;
  };
  reserve();
  document.fonts?.ready.then(reserve);
  if ('ResizeObserver' in window) {
    let width = 0;
    new ResizeObserver(([en]) => { if (en.contentRect.width !== width) { width = en.contentRect.width; reserve(); } }).observe(dl);
  }

  // On the home page, leaders run from each line that won to the key it
  // supplied. They are drawn over the layout, so they never move it.
  const svg = fig.querySelector('svg.leaders');
  const code = fig.querySelector('pre.code');
  let lastLead = '';
  const lead = (animate = false) => {
    if (!svg || !code) return;
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const right = code.getBoundingClientRect().right - box.left;
    const nodes = [];
    const signature = [];
    const ns = 'http://www.w3.org/2000/svg';
    [...out.querySelectorAll('dl > div')].forEach((row, i) => {
      const badge = row.querySelector('small, .source-ref');
      const n = /line (\d+)/.exec(badge?.textContent ?? '')?.[1];
      const ln = n && lines.find((l) => l.dataset.line === n);
      if (!ln) return;
      const a = ln.getBoundingClientRect(), b = badge.getBoundingClientRect();
      const ay = Math.round(a.top + a.height / 2 - box.top) + .5, by = Math.round(b.top + b.height / 2 - box.top) + .5;
      const bx = b.right - box.left, x = Math.round(Math.max(right, bx) + 14 + 10 * i) + .5;
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', `M${right} ${ay}H${x}V${by}H${bx}`);
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', String(right));
      dot.setAttribute('cy', String(ay));
      dot.setAttribute('r', '2.5');
      nodes.push(path, dot);
      signature.push(`${n}:${right}:${ay}:${x}:${by}:${bx}`);
    });
    const next = signature.join('|');
    if (next === lastLead) return;
    lastLead = next;
    svg.replaceChildren(...nodes);
    if (animate !== true) return;
    const style = getComputedStyle(document.documentElement);
    const duration = parseFloat(style.getPropertyValue(reduced.matches ? '--motion-reduced' : '--motion-fade')) || (reduced.matches ? 160 : 180);
    for (const el of nodes) {
      if (reduced.matches || el.localName === 'circle') {
        el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration, easing: 'linear' });
      } else {
        const length = el.getTotalLength();
        el.style.strokeDasharray = String(length);
        el.style.strokeDashoffset = String(length);
        const animation = el.animate(
          [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
          { duration, easing: style.getPropertyValue('--motion-ease-draw').trim() || 'ease-out' },
        );
        animation.onfinish = () => {
          el.style.removeProperty('stroke-dasharray');
          el.style.removeProperty('stroke-dashoffset');
        };
      }
    }
  };
  if (svg && code) {
    document.fonts?.ready.then(() => lead());
    if ('ResizeObserver' in window) new ResizeObserver(() => lead()).observe(svg.parentElement);
  }

  let at = -1;
  let previousWinners = '';
  let refreshExplorer = () => {};
  const show = (i, { user = false } = {}) => {
    i = Math.max(0, Math.min(n - 1, i));
    const moved = i !== at;
    at = i;
    const f = data.frames[i];
    const winners = JSON.stringify(f.won);
    const sourceChanged = previousWinners !== winners;
    if (String(i) !== input.value) input.value = String(i);
    fig.style.setProperty('--x', String(f.x));
    cursor.textContent = `${f.t}ₜ`;
    for (const el of fig.querySelectorAll('[data-t]')) el.textContent = f.t;
    if (previewFrames) {
      const { cy, fill, label } = previewFrames[i];
      previewDot.setAttribute('cy', String(cy));
      previewDot.setAttribute('fill', fill);
      previewLabel.textContent = label;
    }
    out.querySelector('[data-query]').textContent = f.query;
    out.querySelector('dl').replaceChildren(...f.rows.map((r) => readoutRow(f, r, fig)));
    for (const l of lines) l.classList.toggle('is-won', f.won.includes(Number(l.dataset.line)));
    for (const r of scopes) r.classList.toggle('is-active', f.e.includes(Number(r.dataset.entry)));
    for (const seg of keySegments) {
      const left = parseFloat(seg.style.left) / 100;
      const point = seg.classList.contains('point');
      const width = parseFloat(seg.style.width) / 100;
      const atSegment = point
        ? Math.abs(f.x - left) <= 0.001
        : f.x >= left - 0.001 && f.x <= left + width + 0.001;
      seg.classList.toggle('is-active', f.e.includes(Number(seg.dataset.entry)) && atSegment);
    }
    fig.toggleAttribute('data-gap', f.gap);
    refreshExplorer();
    lead(moved && sourceChanged && user !== 'init' && !fig.hasAttribute('data-dragging') && !input.matches(':active'));
    previousWinners = winners;
    input.setAttribute('aria-valuetext', valueText(f));
    if ((user === true || user === 'input') && moved) remember(fig.id, f.t);
    // Tells listeners (motion.js) that the reading changed, as a slider would.
    if (moved && user !== 'input' && user !== 'init') fig.dispatchEvent(new Event('input', { bubbles: true }));
  };

  input.addEventListener('input', () => { stop(); show(Number(input.value), { user: 'input' }); });
  input.addEventListener('pointerdown', () => fig.setAttribute('data-dragging', ''));
  for (const type of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(type, () => fig.removeAttribute('data-dragging'));

  // Touch waits for a tap or sideways drag, so scrolling over either the
  // chart or the native range does not immediately change the reading.
  const indexAt = (clientX, snap = true) => {
    const chartLeft = chart.getBoundingClientRect().left;
    const style = getComputedStyle(overlay);
    const left = chartLeft + parseFloat(style.left);
    const width = parseFloat(style.width);
    if (!(width > 0)) return Math.max(0, at);
    const px = Math.max(0, Math.min(width, clientX - left));
    if (snap) for (const m of data.instants) if (Math.abs(m.x * width - px) <= (coarse.matches ? 14 : 8)) return m.i;
    return Math.round((px / width) * (n - 1));
  };
  let drag = null;
  const begin = (e) => {
    if (e.button !== 0 || e.target === input) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', live: e.pointerType !== 'touch' };
    if (drag.live) {
      stop();
      if (e.currentTarget.classList.contains('scrub')) {
        e.preventDefault();
        input.focus({ preventScroll: true });
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      fig.setAttribute('data-dragging', '');
      show(indexAt(e.clientX), { user: true });
    }
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.live) {
      const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
      if (dy > 8 && dy > dx) { drag = null; return; }
      if (dx > 6 && dx > dy) { stop(); drag.live = true; fig.setAttribute('data-dragging', ''); }
    }
    if (drag.live) show(indexAt(e.clientX, !drag.touch), { user: true });
  };
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'pointerup' && drag.touch && !drag.live) {
      stop();
      show(indexAt(e.clientX), { user: true });
    }
    drag = null;
    fig.removeAttribute('data-dragging');
  };
  chart.addEventListener('selectstart', (e) => e.preventDefault());
  for (const target of [chart, fig.querySelector('.scrub')]) {
    target.addEventListener('pointerdown', begin);
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  // Steps, the next change, and the named instants.
  const controls = fig.querySelector('.controls');
  controls.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b === play) return;
    stop();
    if (b.dataset.step) show(at + Number(b.dataset.step), { user: true });
    else if (b.hasAttribute('data-next')) {
      let i = changes.indexOf(true, at + 1);
      if (i < 0) i = changes.indexOf(true);
      show(i < 0 ? 0 : i, { user: true });
    } else if (b.dataset.jump) show(Number(b.dataset.jump), { user: true });
  });

  // Playback is user-initiated; each reading remains a precomputed sample.
  let timer = 0, playing = false;
  const perStep = data.frames.length > 1 ? 1000 / (0.9 / Math.abs(Number(data.frames[1].t.replace('−', '-')) - Number(data.frames[0].t.replace('−', '-')))) : 1000;
  const label = () => {
    if (!play) return;
    play.setAttribute('aria-pressed', String(playing));
    play.querySelector('.play-label').textContent = playing ? 'Pause t' : 'Play t';
    fig.toggleAttribute('data-playing', playing);
  };
  const tick = () => {
    timer = 0;
    if (!playing) return;
    const started = performance.now();
    show(at >= n - 1 ? 0 : at + 1);
    timer = setTimeout(tick, Math.max(0, perStep - (performance.now() - started)));
  };
  function start() {
    if (!play || playing) return;
    playing = true;
    label();
    if (!timer) timer = setTimeout(tick, perStep);
  }
  function stop() {
    if (!playing) return;
    playing = false;
    clearTimeout(timer);
    timer = 0;
    label();
  }
  if (play) {
    play.addEventListener('click', () => (playing ? stop() : start()));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { if (!en.isIntersecting) stop(); }).observe(fig);
    }
  }

  // Back and Forward: a page restored from the cache keeps the slider's
  // value, and a page loaded again finds its t in the history entry.
  const keptIndex = () => {
    const kept = saved()[`t:${fig.id}`];
    if (typeof kept === 'string') {
      const index = data.frames.findIndex((f) => f.t === kept);
      return index < 0 ? null : index;
    }
    if (!Number.isInteger(kept)) return null;
    // The earlier ball slider stored indexes for -1..5 in 0.1 steps.
    if (fig.id === 'ball' && n === 241 && kept >= 0 && kept <= 60) {
      const t = -1 + kept / 10;
      const index = data.frames.findIndex((f) => Math.abs(Number(f.t.replace('−', '-')) - t) < 1e-9);
      return index < 0 ? null : index;
    }
    return kept;
  };
  const restore = () => {
    show(keptIndex() ?? Number(input.value), { user: 'init' });
  };
  addEventListener('pageshow', (e) => { if (e.persisted) { stop(); restore(); } });
  show(keptIndex() ?? Number(input.value), { user: 'init' });
  refreshExplorer = sourceExplorer(fig, data, () => data.frames[at]);
  fig.querySelector('.scrub').hidden = false;
  controls.hidden = false;
  fitLabels(fig);
  sized?.observe(chart);
  label();
}

// Copy buttons. The text stays on the page to select by hand.
for (const b of document.querySelectorAll('button[data-copy]')) {
  b.hidden = false;
  const text = b.textContent;
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Select and copy';
    }
    setTimeout(() => { b.textContent = text; }, 1600);
  });
}

// Menus are native popovers; the script places the ecosystem menu under its
// button and reports whether each one is open.
for (const panel of document.querySelectorAll('[popover]')) {
  const button = document.querySelector(`[popovertarget="${panel.id}"]`);
  if (!button) continue;
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', panel.id);
  panel.addEventListener('toggle', (e) => {
    const open = e.newState === 'open';
    button.setAttribute('aria-expanded', String(open));
    if (open && panel.classList.contains('menu-panel')) {
      const r = button.closest('li').getBoundingClientRect();
      panel.style.setProperty('--menu-top', `${Math.round(r.bottom + 6)}px`);
      panel.style.setProperty('--menu-left', `${Math.round(Math.min(r.left, innerWidth - panel.offsetWidth - 16))}px`);
    }
  });
}

// Learn: the step in view is marked in the tracker.
const tracker = document.querySelector('[data-tracker]');
if (tracker && 'IntersectionObserver' in window) {
  const links = new Map([...tracker.querySelectorAll('a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]));
  const count = tracker.querySelector('[data-step-now]');
  const steps = [...links.keys()].map((id) => document.getElementById(id)?.closest('section')).filter(Boolean);
  const seen = new Map();
  const mark = () => {
    let best = null;
    for (const s of steps) if (seen.get(s) && (!best || s.getBoundingClientRect().top < best.getBoundingClientRect().top)) best = s;
    if (!best) return;
    const id = best.getAttribute('aria-labelledby');
    links.forEach((a, key) => (key === id ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
    if (count) count.textContent = String(steps.indexOf(best) + 1);
  };
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) seen.set(en.target, en.isIntersecting);
    mark();
  }, { rootMargin: '-30% 0px -60% 0px' });
  for (const s of steps) io.observe(s);
}
