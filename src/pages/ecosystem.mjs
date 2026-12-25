import { nt } from '../lib/render.mjs';

const ext = '<span class="ext" aria-hidden="true">↗</span>';
const list = (kind, items) => `<p class="state-head">${kind === 'built' ? 'Built' : 'Planned'}</p>
<ul class="state-list ${kind}">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

// The hub: one section per project, each with what is built and what is
// planned. The status table and the evidence live on /roadmap/.
export default function ecosystem(c) {
  const gh = (repo) => `https://github.com/umayl/${repo}`;
  const project = (id, name, repo, lede, built, planned, more = '') => `<section class="section project" data-motion="section" aria-labelledby="${id}">
<p class="kicker"><a href="${gh(repo)}">umayl/${repo}${ext}</a></p>
<h2 id="${id}">${name}</h2>
<p class="lede">${lede}</p>
<div class="lists">
<div>${list('built', built)}</div>
<div>${list('planned', planned)}</div>
</div>
${more}
</section>`;
  return {
    path: '/ecosystem/',
    title: 'Ecosystem',
    description: 'The projects built on ISN: the specification and reference reader, VISN, the editor extension and the planned workbench.',
    body: `
<header class="page-head">
<p class="kicker">Ecosystem</p>
<h1>One core, and what is built on it</h1>
<p class="lede">ISN is the base of four repositories and this site, and each depends only on the ones before it. Every reading is a choice of winner, so questions about a program are questions about winners, and each project asks them of the same core.</p>
<p><a href="${base(c)}roadmap/#status">The status of every project</a> and <a href="${base(c)}roadmap/#evidence">the harder demonstrations</a> are on the roadmap.</p>
</header>

${project('isn', 'The reader', 'isn', 'The specification, its grammar in W3C EBNF, and the reference implementation: a Rust library and the command ' + nt('isn') + '. The README is the specification.', [
    `the grammar, in ${nt('isn.ebnf')}`,
    'the reader, which gives every reading with its <em>provenance</em>: the line that supplied each value',
    `${nt('isn check FILE')}, which prints every error found before a read, each with its line and, where one exists, a fix`,
    `${nt('isn json')}, the boundary for other programs (<a href="${c.jsonDoc}">the JSON interface${ext}</a>). This site reads every sample through it.`,
  ], [
    'warnings, hints and info',
    'the queries, such as tracing a reading back through its dependencies',
    'a formatter, and a standard library written in ISN',
    'benchmarks; until they exist, the project makes no claim about speed',
    'proofs in Lean',
  ], `<p><a href="${c.base}install/">Install the reader</a></p>`)}

${project('visn', 'VISN', 'visn', `A view is an ISN stream whose keys are visual, so VISN adds a vocabulary, not syntax.`, [
    'the vocabulary of keys and marks, tested on every example in its documentation',
    `${nt('visn scene')}, which reads a view at a coordinate and writes a scene that a renderer draws without knowing ISN`,
  ], [
    'edits on the drawing that flow back to the text',
    'the built-in views Lanes and Orbit',
    'drags that write back through known inverses',
  ], `<p><a href="${c.base}visn/">What VISN adds, with a scene it drew</a></p>`)}

${project('vscode', 'Editor support', 'vscode-isn', 'An extension for Visual Studio Code. This site highlights samples with the same grammar, copied from a commit of umayl/vscode-isn.', [
    'the TextMate grammar, which highlights both spellings; its tests run it over every program in the README',
  ], [
    'semantic tokens and hovers from the core, through its JSON boundary',
    `${nt('isn lsp')}, which will only translate the Language Server Protocol to that boundary, so every squiggle and hover comes from the Rust core and an editor shows exactly what ${nt('isn check')} prints`,
  ], `<p>A grammar sees only tokens, so it cannot tell a free name from an input where they are used, or report an error. <a href="${c.base}install/#editor">Install the extension</a></p>`)}

${project('workbench', 'The workbench <span class="badge">planned</span>', 'isn-workbench', 'A Flutter application for desktop and the web over the Rust core: scrub along the axis, see which line won each value, and revisit a trail of choices.', [
    'nothing released yet',
  ], [
    'the editor and inspector, and a web build on this site',
  ], `<p><a href="${c.base}roadmap/#workbench">The workbench plan</a></p>`)}

<section class="section project" data-motion="section" aria-labelledby="site">
<p class="kicker"><a href="${gh('isn-website')}">umayl/isn-website${ext}</a></p>
<h2 id="site">This site</h2>
<p>Static pages, built ahead of time. The build sends every sample to the reference reader at revision <code>${c.rev.slice(0, 7)}</code> and stops if a sample that should read fails, if one that should fail does not, if any reading on these pages differs from the reader's, or if a link into the specification names a section it does not have. The sliders show readings taken at build time; nothing on this site evaluates ISN in the browser.</p>
</section>
`,
  };
}

const base = (c) => c.base;
