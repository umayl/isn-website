import { inline, instrument, nt, readingsTable, terminal, code } from '../lib/render.mjs';

export default function home(c) {
  const { hl, v, a, base } = c;
  const at2 = v.ball.readings.find((r) => r.at === '2').lines;
  return {
    path: '/',
    title: null,
    description: 'ISN, Interval-Scoped Notation: a declarative notation for streams that change both continuously and in discrete steps, and a strict language derived from it.',
    body: `
<section aria-labelledby="intro">
<h1 id="intro">Change, placed on one axis.</h1>
<p>ISN, Interval-Scoped Notation, is a declarative notation for streams that change both continuously and in discrete steps, and a strict language derived from it. A value lives in a scope on one axis, <i>t</i>: a span such as ${nt('[0ₜ ⇒ 5ₜ]')} or a single point such as ${nt('[3ₜ]')}. Where scopes overlap, the one written later wins, separately for each key, so every reading can name the line that supplied it.</p>
<ul>
<li><a href="${base}learn/">Learn ISN in six steps</a></li>
<li><a href="${c.spec}">Read the specification</a></li>
<li><a href="#install">Install the reader</a></li>
</ul>
</section>

<section aria-labelledby="first">
<h2 id="first">A first stream</h2>
<p>A ball falls for two units of <i>t</i>, strikes the ground, and moves on. Each bar is where a line applies; where bars overlap, the line written later wins. Move <i>t</i> to read the stream at any coordinate.</p>
${instrument(hl, a.ball, v.ball, { id: 'ball', rev: c.rev })}
<details>
<summary>The readings shown, as a table</summary>
${readingsTable(v.ball)}
</details>
<ul>
<li><strong>One construct for both kinds of change.</strong> ${inline(hl, '[xₜ ⇒ xₜ + 2ₜ]')} is a continuous span. ${inline(hl, '[xₜ + 2ₜ]')} drops the arrow and becomes a single instant: the impact.</li>
<li><strong>Later wins, key by key.</strong> Three scopes meet at <i>t</i> = 2. The impact is written last, so line ${at2.velocity} wins ${nt('velocity')}. It says nothing about ${nt('mass')}, which still comes from line ${at2.mass}.</li>
<li><strong>A terminal sink.</strong> ${inline(hl, '[xₜ + 2ₜ ⇒]')} omits its end, so it runs to ${nt('∞ₜ')}. After its last change, the ball stays defined.</li>
<li><strong>Abstract states.</strong> ${nt('falling')}, ${nt('speed')}, ${nt('stopped')} and ${nt('empty')} are defined nowhere. They are free names: a reading keeps them as symbols until something binds them.</li>
</ul>
<p>Section I of the specification, <a href="${c.readme('i-a-first-stream')}">A first stream</a>, reads the same ball.</p>
</section>

<section aria-labelledby="questions">
<h2 id="questions">Three questions</h2>
<p>Three questions frame the project, one for each layer. Each layer builds only on the ones before it.</p>
<ol>
<li>
<h3>ISN</h3>
<p>What if continuous and discrete change could be expressed through the same notational structure?</p>
<p><a href="${base}learn/">Learn the notation</a></p>
</li>
<li>
<h3>VISN</h3>
<p>What if that structure already contained nearly everything necessary to observe, inspect, and interact with the system it describes?</p>
<p><a href="${base}visn/">What VISN is planned to add</a></p>
</li>
<li>
<h3>The workbench</h3>
<p>What if visualization, verification, and interaction are not additional features of a language, but different queries over the same mathematical object?</p>
<p><a href="${base}workbench/">What the workbench is planned to do</a></p>
</li>
</ol>
</section>

<section aria-labelledby="install">
<h2 id="install">Install the reader</h2>
<p>The reference implementation is a Rust library and the command-line tool ${nt('isn')}. With Rust and Cargo installed:</p>
${terminal(['cargo install --locked --git https://github.com/umayl/isn isn'])}
<p>${nt('isn check FILE')} prints nothing and exits with 0 when a file has no errors. Otherwise it prints each error with its line and, where one exists, a fix, and exits with 1. This file, from the specification, multiplies by juxtaposition, which belongs to the notation but not to the language:</p>
${code(hl, v.juxtaposition.source, { label: v.juxtaposition.file, file: v.juxtaposition.file })}
${terminal([`isn check ${v.juxtaposition.file}`], v.juxtaposition.check.output)}
<p>${nt('isn json')} answers one request on standard input: a source, a query and a coordinate go in; a reading comes out with its provenance, the place in the source that supplied each value. Every reading on this site came from it when the site was built. <a href="${c.jsonDoc}">The JSON interface</a> is documented in the repository.</p>
<p>The reader is early. It reads every example on this site, and each program in the specification that a test reads links to that test. Today it reports errors only: warnings, hints and info and the queries of <a href="${c.readme('viif-queries')}">VII.F</a> are specified and not built yet, and the proofs of <a href="${c.readme('viii-formal-proofs')}">VIII</a> are on paper, with a Lean 4 version planned. <a href="${c.roadmap}">The roadmap</a> ticks an item only when it is implemented and a test reproduces it.</p>
</section>

<section aria-labelledby="status">
<h2 id="status">Where things stand</h2>
${c.statusTable()}
<p><a href="${base}ecosystem/">More about each project</a></p>
</section>
`,
  };
}
