import { inline, instrumentParts, nt, readingsTable, terminal } from '../lib/render.mjs';

// The home page: the problem in plain words, then the ball playing on its
// axis, which is the hero's object. Status lives on /roadmap/; this page
// carries one line that links there.
export default function home(c) {
  const { hl, v, a, base } = c;
  const at2 = v.ball.readings.find((r) => r.at === '2').lines;
  const p = instrumentParts(hl, a.ball, v.ball, { id: 'ball', rev: c.rev, autoplay: true });
  return {
    path: '/',
    title: null,
    description: 'ISN, Interval-Scoped Notation, writes smooth change and sudden change the same way, as values placed on one axis, and every value it reads names the line that supplied it.',
    body: `
<section class="hero" ${p.attrs} aria-labelledby="intro">
<div class="hero-text">
<p class="kicker">Interval-Scoped Notation</p>
<h1 id="intro" class="no-anchor">One notation for smooth and sudden change.</h1>
<p class="lede">A ball falls smoothly, then stops in an instant. Most tools describe those two kinds of change in two different ways. ISN writes both as values placed on one axis, and every value it reads names the line that supplied it.</p>
<p>ISN is a declarative notation for streams that change both continuously and in discrete steps, and a strict language derived from it. A value lives in a <em>scope</em> on the axis <i>t</i>: a span such as ${nt('[0ₜ ⇒ 5ₜ]')} or a single instant such as ${nt('[3ₜ]')}. Where scopes overlap, the line written later wins, key by key.</p>
<p class="use-for"><strong>Use it for</strong> simulations, requirement monitors and state machines.</p>
<div class="hero-actions">
<a class="button" href="${base}learn/">Learn ISN in seven steps</a>
<a href="${base}install/">Install the reader</a>
</div>
</div>
<div class="hero-reading">
${p.head}
${p.readout}
</div>
<div class="hero-band">
${p.timeline}
${p.controls}
</div>
<div class="hero-code">
${p.code}
<p class="hint">Type ${nt('_t')} or ${nt('ₜ')}, ${nt('=>')} or ${nt('⇒')}: the reader accepts both spellings.</p>
</div>
<div class="hero-notes">
<ol>
<li><strong>One construct for both kinds of change.</strong> ${inline(hl, '[xₜ ⇒ xₜ + 2ₜ]')} is a continuous span. ${inline(hl, '[xₜ + 2ₜ]')} drops the arrow and becomes a single instant: the impact.</li>
<li><strong>Later wins, key by key.</strong> Three scopes meet at <i>t</i> = 2. The impact is written last, so line ${at2.velocity} wins ${nt('velocity')}. It says nothing about ${nt('mass')}, which still comes from line ${at2.mass}.</li>
<li><strong>A terminal sink.</strong> ${inline(hl, '[xₜ + 2ₜ ⇒]')} omits its end, so it runs on to ${nt('∞ₜ')}: the last scope, which holds the ball's final state for good.</li>
<li><strong>Free names.</strong> ${nt('falling')}, ${nt('speed')}, ${nt('stopped')} and ${nt('empty')} are defined nowhere. A reading keeps such names as symbols until something binds them.</li>
</ol>
<details>
<summary>The readings shown, as a table</summary>
${readingsTable(v.ball)}
</details>
<p>Section I of the specification, <a href="${c.readme('i-a-first-stream')}">A first stream<span class="ext" aria-hidden="true">↗</span></a>, reads the same ball.</p>
</div>
${p.legend}
${p.workbench}
${p.data}
</section>

<section class="section start" aria-labelledby="install">
<div>
<p class="kicker">Install</p>
<h2 id="install">Install the reader</h2>
<p>The reference reader, ${nt('isn')}, builds from source with Rust and Cargo, pinned to the revision that read every example on this site. There are no prebuilt binaries yet.</p>
${terminal([c.install], null, { label: 'Install command' })}
<p><a href="${base}install/">Then check and read a first file</a></p>
</div>
<div class="status-strip" aria-labelledby="where">
<p class="kicker" id="where">Where things stand</p>
<dl>
<div><dt>Built</dt><dd>The notation and its grammar, the reader with ${nt('isn check')} and ${nt('isn json')}, VISN scenes, and editor highlighting.</dd></div>
<div><dt>Next</dt><dd>Warnings and queries, the workbench, and a language server.</dd></div>
</dl>
<p><a href="${base}roadmap/#status">The full status, on the roadmap</a></p>
</div>
</section>
`,
  };
}
