// Public project status, checked against the project repositories and the
// core README and roadmap. The reader used for site examples is pinned
// separately in isn-rev; project status can be newer than that reader.
import { nt } from '../lib/render.mjs';

const GITHUB = 'https://github.com/isn-lang';

export const PROJECTS = [
  {
    name: 'ISN', repo: 'isn',
    what: 'The specification, its grammar and the reference implementation: a Rust library and the command-line tool.',
    state: `Built: the grammar, reader, ${nt('isn check')}, ${nt('isn json')} and ${nt('isn lsp')}. Some warnings exist; further warnings, hints, info and queries remain planned. Published Lean proofs check a model of the semantics, not the Rust reader or parser; four statements remain unchecked.`,
  },
  {
    name: 'VISN', repo: 'visn',
    what: 'Views written in ISN’s own syntax.',
    state: `Built: the vocabulary of keys and marks, ${nt('visn scene')}, the scene format and the Lanes and Orbit views. The core roadmap still leaves the broader built-in views item unchecked. Planned: edits flowing back to text and drags through known inverses.`,
  },
  {
    name: 'The workbench', repo: 'isn-workbench',
    what: 'An editor and inspector: Flutter over the Rust core.',
    state: 'An incomplete prototype is public on the wb-fluid branch. No app is released or deployed; a web build at /workbench is planned.',
  },
  {
    name: 'Editor support', repo: 'vscode-isn',
    what: 'The extension for Visual Studio Code: highlighting and a language-server client.',
    state: `Built: the TextMate grammar and a client for ${nt('isn lsp')}. Diagnostics and other language-aware features depend on the installed server's capabilities; cross-editor and workbench integration remain open.`,
  },
];

export function statusTable() {
  const rows = PROJECTS.map((p) => `<tr role="row"><th scope="row" role="rowheader">${p.name}<br><a href="${GITHUB}/${p.repo}">isn-lang/${p.repo}</a></th><td role="cell">${p.what}</td><td role="cell">${p.state}</td></tr>`).join('\n');
  return `<table class="status" role="table">
<caption>The projects and their state</caption>
<thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Project</th><th scope="col" role="columnheader">What it is</th><th scope="col" role="columnheader">State</th></tr></thead>
<tbody role="rowgroup">
${rows}
</tbody>
</table>`;
}
