import { nt } from '../lib/render.mjs';

export default function ecosystem(c) {
  const gh = (repo) => `https://github.com/umayl/${repo}`;
  return {
    path: '/ecosystem/',
    title: 'Ecosystem',
    description: 'The projects built on ISN: the specification and reference reader, VISN, the workbench and the editor extension, and what state each is in.',
    body: `
<h1>The ecosystem</h1>
<p>ISN is the base of four repositories and this site, and each depends only on the ones before it. Because every reading is a choice of winner, questions about a program are questions about winners, and the projects built on it ask them of the same core. The <a href="${c.roadmap}">roadmap</a> lists every task and ticks one only when it is implemented and a test reproduces it.</p>

${c.statusTable()}

<section aria-labelledby="isn">
<h2 id="isn">ISN: <a href="${gh('isn')}">umayl/isn</a></h2>
<p>The specification, its grammar in W3C EBNF, and the reference implementation: a Rust library and the ${nt('isn')} command. The README is the specification.</p>
<p>Built:</p>
<ul>
<li>the grammar, in ${nt('isn.ebnf')};</li>
<li>the reader, which gives every reading with its provenance;</li>
<li>${nt('isn check FILE')}, which prints every error found before a read, each with its line and, where one exists, a fix;</li>
<li>${nt('isn json')}, the boundary for hosts (<a href="${c.jsonDoc}">documented here</a>). This site reads every sample through it; the workbench is planned to, and the editor extension to reach the same boundary through ${nt('isn lsp')}.</li>
</ul>
<p>Three harder demonstrations run as tests. The two-counter construction of <a href="${c.readme('viiii-two-counters')}">VIII.I</a> runs a machine that halts after 10 steps, and one that never halts: it matches a direct simulation for 100 steps, and a search for its halting step ends unfinished when the budget runs out, never with a wrong answer. The Collatz stream reaches 1 from every start from 1 to 1000; the longest, from 871, takes 178 steps, and beyond 1000 the answer is unproven. Monitors for the 13 requirements of the finite-state-machine case study in NASA’s FRET agree with the past-time formulas FRET generates for them, checked in the three ways <a href="${c.readme('vh-requirement-monitors')}">V.H</a> describes.</p>
<p>Planned and not built yet: warnings, hints and info; the queries, such as tracing a reading back through its dependencies; a formatter; a standard library written in ISN; benchmarks; and proofs in Lean. Until benchmarks exist, the project makes no claim about speed.</p>
</section>

<section aria-labelledby="visn">
<h2 id="visn">VISN: <a href="${gh('visn')}">umayl/visn</a></h2>
<p>A view is an ISN stream whose keys are visual, and VISN adds a vocabulary, not syntax. Built, and tested on every example in its documentation: the vocabulary of keys and marks, and ${nt('visn scene')}, which reads a view at a coordinate and writes a scene that a renderer draws without knowing ISN. Planned: edits on the drawing that flow back to the text, the built-in views Lanes and Orbit, and drags that write back through known inverses. <a href="${c.base}visn/">What VISN adds</a>.</p>
</section>

<section aria-labelledby="workbench">
<h2 id="workbench">The workbench: <a href="${gh('isn-workbench')}">umayl/isn-workbench</a></h2>
<p>Planned. A Flutter application for desktop and the web over the Rust core: an editor and inspector on which you will scrub along the axis, see which line won each value, and revisit a persistent trail of choices. Its web build is planned for this site, at <a href="${c.base}workbench/">/workbench</a>.</p>
</section>

<section aria-labelledby="vscode">
<h2 id="vscode">Editor support: <a href="${gh('vscode-isn')}">umayl/vscode-isn</a></h2>
<p>An extension for Visual Studio Code. Its TextMate grammar is built: it highlights both spellings, and its tests run it over every program in the README. This site highlights samples with the same grammar, copied from a commit of umayl/vscode-isn. A grammar sees only tokens, so it cannot tell a free name from an input where they are used, or report an error. The rest comes next and is not built yet: semantic tokens and hovers will go into the core’s JSON boundary, which the workbench’s editor will use too, and ${nt('isn lsp')} will only translate the Language Server Protocol to that boundary. Every squiggle and hover will come from the Rust core, so an editor shows exactly what ${nt('isn check')} prints.</p>
</section>

<section aria-labelledby="site">
<h2 id="site">This site: <a href="${gh('isn-website')}">umayl/isn-website</a></h2>
<p>Static pages, built ahead of time. The build sends every sample to the reference reader at revision <code>${c.rev.slice(0, 7)}</code> and stops if a sample that should read fails, if one that should fail does not, if any reading on these pages differs from the reader's, or if a link into the specification names a section it does not have. The sliders show readings taken at build time; nothing on this site evaluates ISN in the browser.</p>
</section>
`,
  };
}
