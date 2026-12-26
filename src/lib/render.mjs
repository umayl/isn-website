// HTML pieces shared by the pages: code, timelines, readings. Structure only:
// positions are inline, and nothing here decides how anything looks.
import { fmtNumber, formatValue, queryFor, shownQueryFor } from './isn.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pct = (x) => `${Number((x * 100).toFixed(3))}%`;

// Notation typed in prose is always set as notation.
export const nt = (s) => `<code class="nt">${esc(s)}</code>`;

export function valueMarkup(value, attrs = '') {
  const formatted = formatValue(value);
  const label = formatted.approximate
    ? ` aria-label="approximately ${esc(formatted.display.replace(/^≈/, ''))}"`
    : '';
  const exact = formatted.display === formatted.exact
    ? ''
    : `<details class="exact-value"><summary>Exact value</summary><code class="nt">${esc(formatted.exact)}</code></details>`;
  return `<code class="nt"${attrs ? ` ${attrs}` : ''}${label}>${esc(formatted.display)}</code>${exact}`;
}

function tokens(line) {
  return line.map((t) => (t.role ? `<span class="tok-${t.role}">${esc(t.text)}</span>` : esc(t.text))).join('');
}

// A source listing. Line numbers are hidden from assistive technology, and
// the lines that supplied the current reading carry `is-won`. A listing is
// made focusable by the script only when it overflows and has to scroll.
export function code(hl, source, { won = [], label = null, file = null } = {}) {
  const body = hl.lines(source).map((l, i) => `<span class="ln${won.includes(i + 1) ? ' is-won' : ''}" data-line="${i + 1}"><span class="no" aria-hidden="true">${i + 1}</span>${tokens(l)}</span>`).join('\n');
  const attrs = [
    label ? ` data-label="${esc(label)}"` : '',
    file ? ` data-file="${esc(file)}"` : '',
    hl.provisional ? ' data-highlight="none"' : '',
  ].join('');
  return `<pre class="code"${attrs}><code>${body}</code></pre>`;
}

export const inline = (hl, text) => `<code class="nt">${tokens(hl.lines(text, { inline: true })[0])}</code>`;

function describeRun(r) {
  if (r.point) return `the point ${fmtNumber(r.ta)}`;
  if (r.openStart && r.openEnd) return 'all of the view';
  if (r.openEnd) return `${fmtNumber(r.ta)} onward`;
  if (r.openStart) return `up to ${fmtNumber(r.tb)}`;
  return `${fmtNumber(r.ta)} to ${fmtNumber(r.tb)}`;
}

function segText(s) {
  if (s.kind === 'gap') return 'no value';
  return `${s.text}${s.line ? `, line ${s.line}` : ''}`;
}

// The timeline as a sentence, for anyone who cannot see it.
export function describe(a, ex) {
  const scopes = a.entries.map((e) => `line ${e.line} covers ${e.runs.map(describeRun).join(' and ') || 'nothing in view'}`).join('; ');
  const rows = a.rows.map((r) => `${r.name ?? 'value'}: ${r.segs.filter((s) => s.kind !== 'absent').map((s) => `${segText(s)} ${s.point ? `at ${fmtNumber(s.ta)}` : `from ${fmtNumber(s.ta)} to ${fmtNumber(s.tb)}`}`).join(', ')}`).join('. ');
  return `${ex.shown} along t from ${fmtNumber(a.axis.min)} to ${fmtNumber(a.axis.max)}. Scopes: ${scopes}. Reading, ${rows}.`;
}

function span(r, cls, attrs = '', inner = '') {
  const open = `${r.openStart ? ' open-start' : ''}${r.openEnd ? ' open-end' : ''}`;
  if (r.point) return `<i class="${cls} point"${attrs} style="left:${pct(r.a)}">${inner}</i>`;
  return `<i class="${cls}${open}"${attrs} style="left:${pct(r.a)};width:${pct(r.b - r.a)}">${inner}</i>`;
}

const xOf = (a, t) => (t - a.axis.min) / (a.axis.max - a.axis.min);

// The single instants on the axis: every point scope, with the name the copy
// gives it, if any, and the frame it falls on.
export function instants(a, ex) {
  const out = [];
  for (const e of a.entries) {
    for (const r of e.runs) {
      if (!r.point) continue;
      const index = a.frames.findIndex((f) => Math.abs(f.t - r.ta) < 1e-9);
      if (index < 0 || out.some((o) => o.index === index)) continue;
      out.push({ t: fmtNumber(r.ta), x: xOf(a, r.ta), index, line: e.line, name: ex.instants?.[String(r.ta)] ?? null });
    }
  }
  return out;
}

// Scopes in the order written, then the reading key by key, on one axis.
// The chart is one image to assistive technology; the slider over its axis
// stays a control of its own.
export function timeline(hl, a, ex, frameIndex, { id, scrub = '' } = {}) {
  const f = a.frames[frameIndex];
  const active = new Set(f.keys.map((k) => k.entry));
  const marks = instants(a, ex);
  const src = ex.source.split('\n');
  // Show the complete scoped entry; mobile places it above the first run.
  const laneText = (e, mobile = false) => {
    const r = e.runs[0];
    if (!r) return '';
    const entry = src.slice(e.line - 1, e.endLine).map((line) => line.trim()).join(' ').replace(/,\s*$/, '');
    const box = r.point || r.openEnd ? `left:${pct(r.a)};right:0` : `left:${pct(r.a)};width:${pct(r.b - r.a)}`;
    return `<span class="${mobile ? 'lane-mobile' : 'lane-text'}${r.point ? ' at-point' : ''}" aria-hidden="true"${mobile ? '' : ` style="${box}"`}>${inline(hl, entry)}</span>`;
  };
  const scopes = a.entries.map((e) => `<li class="row${active.has(e.index) ? ' is-active' : ''}" data-motion="scope" data-entry="${e.index}"><span class="row-label"><span class="line-no">${e.line}</span> <span class="row-scope">${inline(hl, e.scopeText)}</span></span>${laneText(e, true)}<span class="track">${e.runs.map((r) => span(r, 'bar')).join('')}${laneText(e)}</span></li>`).join('\n');
  const keys = a.rows.map((row) => `<li class="row" data-motion="scope"${row.name ? ` data-key="${esc(row.name)}"` : ''}><span class="row-label">${esc(row.name ?? 'value')}</span><span class="track">${row.segs.filter((s) => s.kind !== 'absent').map((s) => {
    const formatted = formatValue(s.text);
    const title = formatted.display === s.text
      ? segText(s)
      : `${formatted.display}; exact ${s.text}${s.line ? `, line ${s.line}` : ''}`;
    const attrs = `${s.entry >= 0 ? ` data-entry="${s.entry}"` : ''} data-kind="${s.kind}" title="${esc(title)}"`;
    return span(s, 'seg', attrs, s.kind === 'gap' ? '' : `<span>${esc(formatted.display)}</span>`);
  }).join('')}</span></li>`).join('\n');
  const ticks = a.axis.ticks.map((t) => `<i class="tick${t.label ? ' major' : ''}" style="left:${pct(t.x)}"></i>`).join('');
  const ends = a.axis.endpoints.map((e) => `<i class="endpoint" style="left:${pct(e.x)}"></i>`).join('');
  const pins = marks.map((m) => `<i class="instant" data-motion="instant" style="left:${pct(m.x)}"></i>`).join('');
  // Where no scope covers t: a gap, marked on the axis itself.
  const gaps = [];
  a.frames.forEach((fr, i) => {
    if (fr.kind !== 'gap') return;
    const x = xOf(a, fr.t), next = a.frames[i + 1] ? xOf(a, a.frames[i + 1].t) : x;
    const last = gaps.at(-1);
    if (last && i > 0 && a.frames[i - 1].kind === 'gap') last.b = next;
    else gaps.push({ a: x, b: next });
  });
  const gapMarks = gaps.map((g) => `<i class="gap-span" style="left:${pct(g.a)};width:${pct(g.b - g.a)}"></i>`).join('');
  const labels = a.axis.ticks.filter((t) => t.label).map((t) => {
    const instant = marks.some((mark) => a.frames[mark.index].t === t.t) ? ' data-instant' : '';
    return `<span data-tick="${esc(t.label)}"${instant} style="left:${pct(t.x)}">${esc(t.label)}</span>`;
  }).join('');
  return `<div class="timeline">
<div class="chart" role="img" aria-label="${esc(describe(a, ex))}">
<p class="timeline-label" aria-hidden="true"><span>Line</span><span>Scope, in the order written</span></p>
<ol class="rows scopes">${scopes}</ol>
<p class="timeline-label" aria-hidden="true"><span>Key</span><span>${ex.queryAt ? 'Readings' : `Reading of ${inline(hl, ex.shown)}`}</span></p>
<ol class="rows keys">${keys}</ol>
<div class="axis"><span class="axis-name"><i>t</i></span><span class="axis-labels">${labels}</span></div>
<div class="overlay" data-motion="axis">${ticks}${ends}${gapMarks}${gaps.length ? `<span class="gap-label" style="left:${pct(gaps[0].a)}">gap · no scope covers <i>t</i></span>` : ''}${pins}<i class="cursor"><b class="nt">${esc(f.label)}ₜ</b></i></div>
</div>
${scrub}
</div>`;
}

// The reading at the cursor, and the line behind each key.
export function readoutRows(f) {
  if (f.kind === 'gap') return [{ k: null, v: 'no value', exact: 'no value', l: 'no scope covers t' }];
  return f.keys.map((k) => {
    const formatted = formatValue(k.display);
    return { k: k.name, v: formatted.display, exact: formatted.exact, l: k.line ? `line ${k.line}` : k.kind === 'gap' ? 'no scope' : '' };
  });
}

export function readout(ex, f, rowsMax = 1, tLen = 1) {
  const rows = readoutRows(f).map((r) => `<div${r.k ? ` data-key="${esc(r.k)}"` : ''}><dt>${esc(r.k ?? (f.kind === 'gap' ? 'reading' : 'value'))}</dt><dd>${valueMarkup(r.exact, 'data-motion="numeral"')} <small>${esc(r.l)}</small></dd></div>`).join('');
  const query = f.queryShown ?? shownQueryFor(ex, f.at);
  return `<p class="readout-at"><code class="nt" data-query>${esc(query)}</code> at</p><p class="coordinate nt" style="--t-len:${tLen}"><span data-t data-motion="numeral">${esc(f.label)}</span><span class="unit">ₜ</span></p><dl style="--rows:${rowsMax}">${rows}</dl>`;
}

export function valueText(f, query = f.queryShown) {
  const rows = readoutRows(f).map((r) => `${r.k ? `${r.k} ` : ''}${r.v}${r.exact !== r.v ? ` (approximately ${r.v.replace(/^≈/, '')}; exact ${r.exact})` : ''}${r.l ? `, ${r.l}` : ''}`).join('; ');
  return `t = ${f.label}: ${query ? `${query} at ${f.label}ₜ; ` : ''}${rows}`;
}

export function frameData(a, ex, start) {
  return {
    start, shown: ex.shown,
    instants: instants(a, ex).map(({ index, x }) => ({ i: index, x: Number(x.toFixed(4)) })),
    frames: a.frames.map((f) => ({
      t: f.label, x: Number(xOf(a, f.t).toFixed(4)), won: f.lines, gap: f.kind === 'gap',
      query: shownQueryFor(ex, f.at),
      e: [...new Set(f.keys.map((k) => k.entry).filter((e) => e >= 0))],
      rows: readoutRows(f),
    })),
  };
}

export function readingsTable(ex, { caption = null, cols = ['lines'] } = {}) {
  const sameQuery = !ex.queryAt && ex.readings.every((r) => r.query === ex.query);
  const cell = {
    lines: (r) => Object.entries(r.lines).filter(([, l]) => l).map(([k, l]) => (k === '_' ? `line ${l}` : `${esc(k)}: line ${l}`)).join(', ') || '—',
    key: (r) => `<code class="nt">${esc(r.reading?.value?.key ?? '')}</code>`,
    note: (r) => esc(r.note ?? ''),
  };
  const head = { lines: 'Supplied by', key: 'Exact value', note: 'Phase' };
  const num = { key: ' class="num"' };
  const rows = ex.readings.map((r) => {
    const query = ex.queryAt && r.query === queryFor(ex, r.at) ? shownQueryFor(ex, r.at) : r.query;
    return `<tr>${sameQuery ? '' : `<td><code class="nt">${esc(query)}</code></td>`}<td class="num"><code class="nt">${esc(r.at)}</code></td><td>${valueMarkup(r.got)}</td>${cols.map((c) => `<td${num[c] ?? ''}>${cell[c](r)}</td>`).join('')}</tr>`;
  }).join('');
  const heads = [...(sameQuery ? [] : ['Query']), '<i>t</i>', 'Reading', ...cols.map((c) => head[c])];
  return `<div class="table-scroll"><table class="readings">${caption ? `<caption>${caption}</caption>` : ''}<thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

const LEGEND = `<ul class="legend" aria-label="How to read the chart">
<li><i class="key-bar" aria-hidden="true"></i>scope: where a line applies</li>
<li><i class="key-won" aria-hidden="true"></i>the line that wins at <i>t</i></li>
<li><i class="key-point" aria-hidden="true"></i>a single instant</li>
<li><i class="key-open" aria-hidden="true"></i>runs on past the view</li>
<li><i class="key-gap" aria-hidden="true"></i>no value</li>
</ul>`;

// The parts of an instrument, for a page that lays them out itself (the home
// hero). Whatever holds them needs the attributes in `attrs`.
export function instrumentParts(hl, a, ex, { id, rev, playback = false, explore = false }) {
  const start = a.frames.findIndex((f) => Math.abs(f.t - Number(ex.start)) < 1e-9);
  if (start < 0) throw new Error(`${ex.id}: start ${ex.start} is not a sampled coordinate`);
  const f = a.frames[start];
  const data = frameData(a, ex, start);
  if (explore) data.entries = a.entries.map(({ index, line, endLine, scopeText }) => ({ index, line, endLine, scopeText }));
  const rowsMax = Math.max(...data.frames.map((fr) => fr.rows.length));
  const tLen = Math.max(...data.frames.map((fr) => [...fr.t].length));
  const marks = instants(a, ex);
  const scrub = `<div class="scrub" hidden><label class="vh" for="${id}-t">Move <i>t</i> in ${esc(ex.file)}</label><input type="range" id="${id}-t" name="${id}-t" min="0" max="${a.frames.length - 1}" step="1" value="${start}" autocomplete="off" aria-valuetext="${esc(valueText(f, shownQueryFor(ex, f.at)))}"></div>`;
  const jumps = marks.map((m) => `<button type="button" class="jump" data-jump="${m.index}">t = ${esc(m.t)}${m.name ? ` · ${esc(m.name)}` : ''}<span class="jump-line">, line ${m.line}</span></button>`).join('');
  const controls = `<div class="controls" hidden role="group" aria-label="Step t in ${esc(ex.file)}">
${playback ? '<button type="button" class="play" data-play aria-pressed="false"><span class="play-icon" aria-hidden="true"></span><span class="play-label">Play t</span></button>' : ''}
<button type="button" class="step" data-step="-1" aria-label="Step t back">−</button><button type="button" class="step" data-step="1" aria-label="Step t forward">+</button>
<button type="button" class="next-change" data-next>Next change</button>
${jumps}
</div>`;
  return {
    start,
    attrs: `id="${id}" data-instrument data-motion="figure" data-example-id="${esc(`${rev.slice(0, 7)}:${ex.file}`)}" style="--x:${xOf(a, f.t).toFixed(4)}"`,
    head: `<p class="instrument-head"><code>${esc(ex.file)}</code><span>${ex.queryAt ? 'read' : `read as ${inline(hl, ex.shown)}`} by the reference reader at <code>${esc(rev.slice(0, 7))}</code></span></p>`,
    code: code(hl, ex.source, { won: f.lines, label: `${ex.file}, the source`, file: ex.file }),
    timeline: timeline(hl, a, ex, start, { id, scrub }),
    controls,
    readout: `<output class="readout" for="${id}-t" aria-live="off">${readout(ex, f, rowsMax, tLen)}</output>`,
    // The same t, set large under the axis and carried along it with the cursor.
    numeral: `<p class="big-t nt" aria-hidden="true" style="--t-len:${tLen}"><span class="big-t-at"><span data-t data-motion="numeral">${esc(f.label)}</span><small>ₜ</small></span></p>`,
    legend: LEGEND,
    // Hidden until the workbench ships: it opens this example at this t (§79).
    workbench: '<p class="open-workbench" hidden><a data-workbench-link>Open in workbench</a></p>',
    data: `<script type="application/json" data-frames>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  };
}

// A whole instrument: the source, the timeline, the reading at the cursor and
// a native slider over the axis. Every frame was read ahead of time.
export function instrument(hl, a, ex, { id, rev, caption = null }) {
  const p = instrumentParts(hl, a, ex, { id, rev });
  return `<figure class="instrument" ${p.attrs}>
${p.head}
<div class="instrument-body">
${p.code}
<div class="observation">
${p.timeline}
${p.controls}
${p.readout}
</div>
</div>
${p.legend}
${caption ? `<figcaption>${caption}</figcaption>` : ''}
${p.workbench}
${p.data}
</figure>`;
}

// Terminal output, as the reader printed it. Commands get a copy button,
// which the script reveals; without it the text is still there to select.
export function terminal(commands, output, { label = null } = {}) {
  const cmds = commands.map((c) => `<span class="prompt" aria-hidden="true">$ </span><kbd>${esc(c)}</kbd>`).join('\n');
  const copy = output ? '' : `<button type="button" class="copy" data-copy="${esc(commands.join('\n'))}" hidden>Copy</button>`;
  return `<div class="command"><pre class="terminal"${label ? ` data-label="${esc(label)}"` : ''}><code>${cmds}${output ? `\n<samp>${esc(output)}</samp>` : ''}</code></pre>${copy}</div>`;
}
