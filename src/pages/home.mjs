import { esc, inline, instrumentParts, nt, readingsTable, terminal } from '../lib/render.mjs';

// The home page: the problem in plain words, then the ball on its
// axis, which is the hero's object. Status lives on /roadmap/; this page
// carries one line that links there.
export default function home(c) {
  const { hl, v, a, base } = c;
  const at2 = v.ball.readings.find((r) => r.at === '2').lines;
  const p = instrumentParts(hl, a.ball, v.ball, { id: 'ball', rev: c.rev, playback: true, explore: true });
  return {
    path: '/',
    title: null,
    description: 'ISN, Interval-Scoped Notation, writes smooth change and sudden change the same way, as values placed on one axis, and every value it reads names the line that supplied it.',
    body: `
<section class="hero" ${p.attrs} aria-labelledby="intro">
<div class="hero-text">
<p class="kicker"><b>ISN</b> · Interval-Scoped Notation</p>
<h1 id="intro" class="no-anchor">One notation for smooth and sudden change.</h1>
<p class="lede">A ball falls smoothly, then stops in an instant. Most tools describe those two kinds of change in two different ways. ISN writes both as values placed on one axis, and every value it reads names the line that supplied it.</p>
<p>ISN is a declarative notation for streams that change both continuously and in discrete steps, and a strict language derived from it. A value lives in a <em>scope</em> on the axis <i>t</i>: a span such as ${nt('[0ₜ ⇒ 5ₜ]')} or a single instant such as ${nt('[3ₜ]')}. Where scopes overlap, the line written later wins, key by key.</p>
<p class="use-for"><strong>Use it for</strong> simulations, requirement monitors and state machines.</p>
<div class="hero-actions">
<a class="button" href="${base}learn/">Learn ISN in seven steps</a>
<a href="${base}install/">Install the reader</a>
</div>
</div>
<div class="hero-source">
${p.head}
${p.code}
<div class="source-explorer" data-source-explorer hidden>
<p id="ball-source-hint" data-source-hint>Hover or focus a line. Click or press Space to select; Shift selects a range.</p>
<div class="source-actions"><span data-source-status aria-live="polite">No lines selected</span><button type="button" data-source-clear disabled>Clear</button><button type="button" data-source-copy disabled>Copy selected</button></div>
<label data-source-fallback hidden>Copy manually<textarea readonly aria-label="Selected source lines"></textarea></label>
</div>
${p.readout}
<svg class="leaders" aria-hidden="true"></svg>
</div>
<div class="hero-band">
${p.controls}
${p.timeline}
${p.numeral}
</div>
<div class="hero-notes">
<p class="hint">Type ${nt('_t')} or ${nt('ₜ')}, ${nt('=>')} or ${nt('⇒')}: the reader accepts both spellings.</p>
<ol>
<li><strong>One construct for both kinds of change.</strong> ${inline(hl, '[xₜ ⇒ xₜ + 2ₜ]')} is a continuous span. ${inline(hl, '[xₜ + 2ₜ]')} drops the arrow and becomes a single instant: the impact.</li>
<li><strong>Later wins, key by key.</strong> Three scopes meet at <i>t</i> = 2. The impact is written last, so line ${at2.velocity} wins ${nt('velocity')}. It says nothing about ${nt('mass')}, which still comes from line ${at2.mass}.</li>
<li><strong>A terminal sink.</strong> ${inline(hl, '[xₜ + 2ₜ ⇒]')} omits its end, so it runs on to ${nt('∞ₜ')}: the last scope, which holds the ball's final state for good.</li>
<li><strong>Free names.</strong> ${nt('falling')}, ${nt('speed')}, ${nt('stopped')} and ${nt('empty')} are defined nowhere. A reading keeps such names as symbols until something binds them.</li>
</ol>
<details>
<summary>The readings shown, as a table</summary>
<p>These are results from the ISN reference reader at revision <code>${esc(c.rev.slice(0, 7))}</code>.</p>
${readingsTable(v.ball)}
</details>
<p>Section I of the specification, <a href="${c.readme('i-a-first-stream')}">A first stream<span class="ext" aria-hidden="true">↗</span></a>, reads the same ball.</p>
</div>
${p.legend}
${p.workbench}
${p.data}
</section>

<section class="section start" data-motion="section" aria-labelledby="install">
<div>
<p class="kicker">Install</p>
<h2 id="install">Install the reader</h2>
<p>Build the reference reader, ${nt('isn')}, with Rust and Cargo at the revision used for every example on this site, or get <a href="https://github.com/isn-lang/isn/releases">a prebuilt release<span class="ext" aria-hidden="true">↗</span></a>.</p>
${terminal([c.install], null, { label: 'Install command' })}
<p><a href="${base}install/">Then check and read a first file</a></p>
<p>What is built and what comes next is on <a href="${base}roadmap/#status">the roadmap</a>.</p>
</div>
</section>
`,
  };
}
