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
    state: `Built: the grammar, the reader, ${nt('isn check')} and ${nt('isn json')}. Planned: warnings, hints and info; the queries; proofs in Lean.`,
  },
  {
    name: 'VISN', repo: 'visn',
    what: 'Views written in ISN’s own syntax.',
    state: 'Planned.',
  },
  {
    name: 'The workbench', repo: 'isn-workbench',
    what: 'An editor and inspector: Flutter over the Rust core.',
    state: 'Planned, with its web build at /workbench on this site.',
  },
  {
    name: 'Editor support', repo: 'vscode-isn',
    what: 'The extension for Visual Studio Code: highlighting first, then a language server.',
    state: 'Built: the TextMate grammar and highlighting, tested on every program in the README. Planned, after the workbench: diagnostics, hovers and the language server.',
  },
];

export function statusTable() {
  const rows = PROJECTS.map((p) => `<tr><th scope="row">${p.name}<br><a href="${GITHUB}/${p.repo}">umayl/${p.repo}</a></th><td>${p.what}</td><td>${p.state}</td></tr>`).join('\n');
  return `<table class="status">
<caption>The projects and their state</caption>
<thead><tr><th scope="col">Project</th><th scope="col">What it is</th><th scope="col">State</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}
