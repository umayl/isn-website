// HTML pieces shared by the pages: code, timelines, readings. Structure only:
// positions are inline, and nothing here decides how anything looks.
import { fmtNumber } from './isn.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pct = (x) => `${Number((x * 100).toFixed(3))}%`;

// Notation typed in prose is always set as notation.
export const nt = (s) => `<code class="nt">${esc(s)}</code>`;

function tokens(line) {
  return line.map((t) => (t.role ? `<span class="tok-${t.role}">${esc(t.text)}</span>` : esc(t.text))).join('');
}

// A source listing. Lines are numbered by the stylesheet from data-line, and
// the lines that supplied the current reading carry `is-won`.
export function code(hl, source, { won = [], label = null, file = null } = {}) {
  const body = hl.lines(source).map((l, i) => `<span class="ln${won.includes(i + 1) ? ' is-won' : ''}" data-line="${i + 1}">${tokens(l)}</span>`).join('\n');
  const attrs = [
    label ? ` aria-label="${esc(label)}"` : '',
    file ? ` data-file="${esc(file)}"` : '',
    hl.provisional ? ' data-highlight="none"' : '',
  ].join('');
  return `<pre class="code"${attrs} tabindex="0"><code>${body}</code></pre>`;
}

export const inline = (hl, text) => `<code class="nt">${tokens(hl.lines(text)[0])}</code>`;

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

// Scopes in the order written, then the reading key by key, on one axis.
export function timeline(hl, a, ex, frameIndex) {
  const f = a.frames[frameIndex];
  const active = new Set(f.keys.map((k) => k.entry));
  const scopes = a.entries.map((e) => `<li class="row${active.has(e.index) ? ' is-active' : ''}" data-entry="${e.index}"><span class="row-label"><span class="line-no">${e.line}</span> ${inline(hl, e.scopeText)}</span><span class="track">${e.runs.map((r) => span(r, 'bar')).join('')}</span></li>`).join('\n');
  const keys = a.rows.map((row) => `<li class="row"${row.name ? ` data-key="${esc(row.name)}"` : ''}><span class="row-label">${esc(row.name ?? 'value')}</span><span class="track">${row.segs.filter((s) => s.kind !== 'absent').map((s) => {
    const attrs = `${s.entry >= 0 ? ` data-entry="${s.entry}"` : ''} data-kind="${s.kind}"`;
    return span(s, 'seg', attrs, s.kind === 'gap' ? '' : `<span>${esc(s.text)}</span>`);
  }).join('')}</span></li>`).join('\n');
  const ticks = a.axis.ticks.map((t) => `<i class="tick${t.label ? ' major' : ''}" style="left:${pct(t.x)}"></i>`).join('');
  const ends = a.axis.endpoints.map((e) => `<i class="endpoint" style="left:${pct(e.x)}"></i>`).join('');
  const labels = a.axis.ticks.filter((t) => t.label).map((t) => `<span style="left:${pct(t.x)}">${esc(t.label)}</span>`).join('');
  return `<div class="timeline" role="img" aria-label="${esc(describe(a, ex))}">
<p class="timeline-label">Scopes, in the order written</p>
<ol class="rows scopes">${scopes}</ol>
<p class="timeline-label">Reading of ${inline(hl, ex.shown)}</p>
<ol class="rows keys">${keys}</ol>
<div class="axis-labels"><span class="axis-name"><i>t</i></span>${labels}</div>
<div class="overlay">${ticks}${ends}<i class="cursor"><b class="nt">${esc(f.label)}ₜ</b></i></div>
</div>`;
}

// The reading at the cursor, and the line behind each key.
export function readoutRows(f) {
  if (f.kind === 'gap') return [{ k: null, v: 'no value', l: 'no scope covers t' }];
  return f.keys.map((k) => ({ k: k.name, v: k.display, l: k.line ? `line ${k.line}` : k.kind === 'gap' ? 'no scope' : '' }));
}

export function readout(ex, f) {
  const rows = readoutRows(f).map((r) => `<div${r.k ? ` data-key="${esc(r.k)}"` : ''}><dt>${esc(r.k ?? (f.kind === 'gap' ? 'reading' : 'value'))}</dt><dd><code class="nt">${esc(r.v)}</code> <small>${esc(r.l)}</small></dd></div>`).join('');
  return `<p><code class="nt">${esc(ex.shown)}</code> at <span class="coordinate"><span data-t>${esc(f.label)}</span><span class="nt">ₜ</span></span></p><dl>${rows}</dl>`;
}

export function valueText(f) {
  const rows = readoutRows(f).map((r) => `${r.k ? `${r.k} ` : ''}${r.v}${r.l ? `, ${r.l}` : ''}`).join('; ');
  return `t = ${f.label}: ${rows}`;
}

export function frameData(a, ex, start) {
  return {
    start, shown: ex.shown,
    frames: a.frames.map((f) => ({
      t: f.label, x: Number(xOf(a, f.t).toFixed(4)), won: f.lines, gap: f.kind === 'gap',
      e: [...new Set(f.keys.map((k) => k.entry).filter((e) => e >= 0))],
      rows: readoutRows(f),
    })),
  };
}

export function readingsTable(ex, { caption = null, cols = ['lines'] } = {}) {
  const sameQuery = ex.readings.every((r) => r.query === ex.query);
  const cell = {
    lines: (r) => Object.entries(r.lines).filter(([, l]) => l).map(([k, l]) => (k === '_' ? `line ${l}` : `${esc(k)}: line ${l}`)).join(', ') || '—',
    key: (r) => `<code class="nt">${esc(r.reading?.value?.key ?? '')}</code>`,
    note: (r) => esc(r.note ?? ''),
  };
  const head = { lines: 'Supplied by', key: 'Exact value', note: 'Phase' };
  const rows = ex.readings.map((r) => `<tr><td><code class="nt">${esc(sameQuery ? r.at : r.query)}</code></td><td><code class="nt">${esc(r.got)}</code></td>${cols.map((c) => `<td>${cell[c](r)}</td>`).join('')}</tr>`).join('');
  const heads = [sameQuery ? '<i>t</i>' : 'Query', 'Reading', ...cols.map((c) => head[c])];
  return `<table class="readings">${caption ? `<caption>${caption}</caption>` : ''}<thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}

// A whole instrument: the source, the timeline, the reading at the cursor and
// a native slider that moves the cursor. Every frame was read ahead of time.
export function instrument(hl, a, ex, { id, rev, caption = null }) {
  const start = a.frames.findIndex((f) => Math.abs(f.t - Number(ex.start)) < 1e-9);
  if (start < 0) throw new Error(`${ex.id}: start ${ex.start} is not a sampled coordinate`);
  const f = a.frames[start];
  const data = frameData(a, ex, start);
  return `<figure class="instrument" id="${id}" data-instrument>
<p class="instrument-head"><code>${esc(ex.file)}</code>, read as ${inline(hl, ex.shown)} by the reference reader at <code>${esc(rev.slice(0, 7))}</code></p>
<div class="instrument-body" style="--x:${xOf(a, f.t).toFixed(4)}">
${code(hl, ex.source, { won: f.lines, label: `${ex.file}, the source`, file: ex.file })}
<div class="observation">
${timeline(hl, a, ex, start)}
<div class="scrub" hidden><label for="${id}-t">Move <i>t</i></label> <input type="range" id="${id}-t" min="0" max="${a.frames.length - 1}" step="1" value="${start}" aria-valuetext="${esc(valueText(f))}"> <span class="nt">${esc(fmtNumber(a.axis.min))} to ${esc(fmtNumber(a.axis.max))}</span></div>
<output class="readout" for="${id}-t" aria-live="off">${readout(ex, f)}</output>
</div>
</div>
${caption ? `<figcaption>${caption}</figcaption>` : ''}
<script type="application/json" data-frames>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</figure>`;
}

// Terminal output, as the reader printed it.
export function terminal(commands, output) {
  const cmds = commands.map((c) => `<span class="prompt" aria-hidden="true">$ </span><kbd>${esc(c)}</kbd>`).join('\n');
  return `<pre class="terminal" tabindex="0"><code>${cmds}${output ? `\n<samp>${esc(output)}</samp>` : ''}</code></pre>`;
}
