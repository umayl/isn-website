// Where each project stands, from section XI of the README and ROADMAP.md in
// umayl/isn, at the revision in isn-rev. Something counts as built only when
// both say so; the roadmap ticks an item only once it is implemented and a
// test reproduces it. Everything else is described as planned.
import { nt } from '../lib/render.mjs';

const GITHUB = 'https://github.com/umayl';

export const PROJECTS = [
  {
    name: 'ISN', repo: 'isn',
    what: 'The specification, its grammar and the reference implementation: a Rust library and the command-line tool.',
    state: `Built at the pinned public revision: the grammar, the reader, ${nt('isn check')} and ${nt('isn json')}. Planned: warnings, hints and info; the queries; proofs in Lean. Local, unmerged work machine-checks the model; the Rust reader and parser are not verified, and four statements remain unchecked.`,
  },
  {
    name: 'VISN', repo: 'visn',
    what: 'Views written in ISN’s own syntax.',
    state: `Built: the vocabulary of keys and marks, ${nt('visn scene')} and the scene format, tested on every example in its documentation. Planned: edits on the drawing that flow back to the text, the built-in views Lanes and Orbit, and drags that write back through known inverses.`,
  },
  {
    name: 'The workbench', repo: 'isn-workbench',
    what: 'An editor and inspector: Flutter over the Rust core.',
    state: 'Planned, with its web build at /workbench on this site.',
  },
  {
    name: 'Editor support', repo: 'vscode-isn',
    what: 'The extension for Visual Studio Code: highlighting first, then a language server.',
    state: `Built: the TextMate grammar and highlighting, tested on every program in the README. Planned: semantic tokens and hovers from the core, then ${nt('isn lsp')} over the same boundary as ${nt('isn json')}.`,
  },
];

export function statusTable() {
  const rows = PROJECTS.map((p) => `<tr role="row"><th scope="row" role="rowheader">${p.name}<br><a href="${GITHUB}/${p.repo}">umayl/${p.repo}</a></th><td role="cell">${p.what}</td><td role="cell">${p.state}</td></tr>`).join('\n');
  return `<table class="status" role="table">
<caption>The projects and their state</caption>
<thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Project</th><th scope="col" role="columnheader">What it is</th><th scope="col" role="columnheader">State</th></tr></thead>
<tbody role="rowgroup">
${rows}
</tbody>
</table>`;
}
