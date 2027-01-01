// /study/: the workbench concept study. The sheets are ISN read by the build;
// the page script only moves between readings that are already here.
import { packages, scenes, series, sheets, tree } from '../content/study.mjs';
import { code, esc } from '../lib/render.mjs';
import { earlierStudies, latestStudy } from '../lib/studies.mjs';

// Scene text: `code` in backticks is set as notation.
const prose = (s) => esc(s).replace(/`([^`]+)`/g, '<code class="nt">$1</code>');

function sheetMarkup(hl, id, s) {
  const crumbs = s.path.map((p, i) => (i === s.path.length - 1 ? `<strong>${esc(p)}</strong>` : `${esc(p)} <span aria-hidden="true">/</span> `)).join('');
  const status = s.status === 'concept' ? '<span class="tag tag-concept">Concept sheet</span>' : '<span class="tag">Example</span>';
  const ro = s.readOnly ? ' <span class="tag">Read-only</span>' : '';
  const fork = s.forkOf ? ` <span class="tag tag-fork">Fork: ${esc(s.forkLabel)}</span>` : '';
  return `<div class="study-sheet" data-sheet="${id}"${id === 'ball' ? '' : ' hidden'}>
<p class="sheet-bar"><span class="crumbs">${crumbs}</span> ${status}${ro}${fork}</p>
${code(hl, s.source, { file: s.path.at(-1) })}
</div>`;
}

const memo = `<section class="memo" id="memo" aria-labelledby="memo-title">
<p class="kicker">Design memo · concept</p>
<h2 id="memo-title" class="no-anchor">What the workbench is for</h2>
<p class="memo-lead">Tools split a changing system across places that do not talk to each other: smooth physics in one, discrete events in another, requirements in a third, and the interface in code no one reads. ISN writes smooth and sudden change in one notation. The workbench idea is to make that notation the place where a system is read, drawn and changed, with every mark traceable to the line that made it.</p>
<h3 class="no-anchor">What exists today</h3>
<ul>
<li>The reference reader: <code class="nt">isn check</code>, <code class="nt">isn read</code>, <code class="nt">isn json</code> and <code class="nt">isn lsp</code>, with exact rationals and free names.</li>
<li>Lean proofs of a model of the core semantics, and a Visual Studio Code extension.</li>
<li>VISN, with views such as Lanes and Orbit drawn from scenes.</li>
<li>Library code written as ordinary ISN, such as <code class="nt">abs</code>, <code class="nt">min</code>, <code class="nt">max</code> and <code class="nt">clamp</code>.</li>
</ul>
<h3 class="no-anchor">Ideas this study explores</h3>
<ul>
<li><strong>Provenance everywhere.</strong> Every reading, and eventually every drawn mark, names its source line.</li>
<li><strong>Visible gaps.</strong> Where nothing is written, nothing is shown.</li>
<li><strong>A trail with forks.</strong> A record of what you did, where an edit branches instead of overwriting.</li>
<li><strong>Views chosen outside the sheet.</strong> In this study a view is picked in the view picker, and the sheet does not change.</li>
<li><strong>Package previews.</strong> A domain package could draw its own preview beside a reading.</li>
<li><strong>A self-hosted cascade.</strong> The workbench’s own settings and layers as sheets you can read.</li>
<li><strong>Site to workbench.</strong> A diagram on this site could open in the workbench as it is.</li>
</ul>
<h3 class="no-anchor">Design directions under consideration</h3>
<p>These are proposals awaiting a decision, not rules of the language:</p>
<ul>
<li><strong>Quoted text as a character stream.</strong> Quoted text could become a stream of characters that records its own length, so joining, slicing, comparing and measuring text are ordinary ISN library functions. A shared preprocessing step, <code class="nt">isn-str</code>, would do the conversion, and ISN itself would not change. Not implemented.</li>
<li><strong>No dot access.</strong> Whether to avoid forms such as <code class="nt">settings.theme</code> in favour of reading blocks key by key.</li>
<li><strong>Cross-file overrides through <code class="nt">config/</code>.</strong> Whether a sheet in a <code class="nt">config/</code> folder could override another file’s values, later wins, with the override visible in the trail.</li>
<li><strong><code class="nt">.visn</code> is drawn, <code class="nt">.isn</code> is data.</strong> Whether visual choices belong only in <code class="nt">.visn</code> files, so models export cleanly through <code class="nt">isn json</code>.</li>
<li><strong>Library as files.</strong> How much of the standard library should live as visible <code class="nt">.isn</code> files rather than inside the reader.</li>
</ul>
<h3 class="no-anchor">Editing the workbench itself (concept)</h3>
<p>System sheets would be read-only, and editing one would fork it into your project. A <code class="nt">dev_mode: on</code> setting could allow editing them in place. The safety model: a compiled-in base layer the workbench falls back to if an edit breaks it, and the trail to step back to any earlier state.</p>
<h3 class="no-anchor">Possible domains</h3>
<p>Fields where smooth and sudden change meet, listed as possibilities, not users:</p>
<ul class="domains">
<li><strong>Games and animation:</strong> combat phases, cooldowns, animation curves.</li>
<li><strong>Requirements and safety:</strong> monitors that hold over a window of time.</li>
<li><strong>Robotics and control:</strong> modes, limits and switching.</li>
<li><strong>Audio:</strong> envelopes and sequences.</li>
<li><strong>Technical writing:</strong> diagrams a reader can move through.</li>
</ul>
<p>The plan for the workbench, and what is under way, is on the <a href="{{base}}roadmap/#workbench">roadmap</a>.</p>
</section>`;

export default function studyPage(c) {
  const { hl, base, study } = c;
  const data = {
    rev: c.rev.slice(0, 7),
    scenes: scenes.map(({ body, built, concept, ...s }) => s),
    series: study.readings,
    sheets: Object.fromEntries(Object.entries(sheets).map(([id, s]) => [id, { forkOf: s.forkOf ?? null, forkLine: s.forkLine ?? null, forkLabel: s.forkLabel ?? null }])),
    grids: Object.fromEntries(Object.entries(series).map(([id, s]) => [id, s.grid])),
  };
  const nav = scenes.map((s, i) => `<li><button type="button" class="scene-tab" data-scene="${i}" aria-controls="scene"${i === 0 ? ' aria-current="step"' : ''}><span class="scene-no">${i + 1}</span> ${esc(s.title)}</button></li>`).join('\n');
  const texts = scenes.map((s, i) => `<div class="scene-text" data-scene="${i}"${i === 0 ? '' : ' hidden'}>
<p class="kicker">Scene ${i + 1} of ${scenes.length}</p>
<h2 class="no-anchor">${esc(s.title)}</h2>
<p>${prose(s.body)}</p>
<dl class="study-status">
<div><dt>Built</dt><dd>${prose(s.built)}</dd></div>
<div><dt>Concept</dt><dd>${prose(s.concept)}</dd></div>
</dl>
</div>`).join('\n');
  const pkgs = packages.map((p) => `<li><h3 class="no-anchor">${esc(p.name)}</h3><p>${esc(p.what)}</p><p class="could">Could be: ${esc(p.could)}</p></li>`).join('\n');
  const body = `<div class="study">
<header class="study-intro">
<p class="kicker">Design studies · not a released application</p>
<h1>The ISN workbench, in motion</h1>
<p class="lede">The latest direction first, followed by earlier explorations. These are studies of the intended interface, not finished software.</p>
<p class="intro-links"><a href="#latest-study">Watch V3</a> <a href="#earlier-studies">Earlier studies</a> <a href="${base}roadmap/#workbench">Workbench on the roadmap</a></p>
</header>
${latestStudy(base)}
${earlierStudies(base)}
<section class="earlier-interactive" id="earlier-interactive" aria-labelledby="earlier-interactive-title">
<h2 id="earlier-interactive-title">Earlier interactive concept</h2>
<p>This reader-backed study explores the architecture, not the latest visual direction. Its seven scenes retain real ISN sheets: every reading below was produced by the reference reader at <code class="nt">${esc(data.rev)}</code> when the site was built.</p>
<p><a href="#memo">Read its design memo</a></p>
<nav class="scenes" aria-label="Scenes"><ol>
${nav}
</ol></nav>
<section class="scene" id="scene" aria-label="Scene">
${texts}
<details class="env" id="env">
<summary>Files: <span id="env-path" class="nt"></span></summary>
<ul class="env-tree">
${tree.map((f) => `<li><span class="env-folder">${esc(f.folder)}/</span>${f.note ? ` <span class="env-note">${esc(f.note)}</span>` : ''}<ul>${f.files.map(([name, scene]) => `<li><button type="button" data-goto="${scene}">${esc(name)}</button></li>`).join('')}</ul></li>`).join('\n')}
</ul>
</details>
<div class="bench" data-panel="bench">
<div class="sheets">
${Object.entries(sheets).map(([id, s]) => sheetMarkup(hl, id, s)).join('\n')}
<div class="sheet-actions">
<button type="button" class="button quiet" id="fork" hidden>Fork: try r: 3/4</button>
<button type="button" class="button quiet" id="unfork" hidden>Back to r: 1/2</button>
</div>
</div>
<div class="view-panel">
<p class="view-bar"><label for="view-pick">View:</label> <select id="view-pick"><option value="lanes">Lanes</option><option value="orbit">Orbit</option></select> <span class="view-note" id="view-note"></span></p>
<div class="plot" id="plot-wrap"><svg id="plot" role="img" aria-labelledby="plot-desc" viewBox="0 0 640 300"></svg><p id="plot-desc" class="vh"></p></div>
<p class="study-scrub"><label for="scrub">Move along t</label> <input type="range" id="scrub" min="0" max="1" step="1" value="0"> <output id="scrub-out" for="scrub" class="nt"></output></p>
<div class="reading">
<div id="reading" aria-live="polite"></div>
<div class="preview" id="preview" hidden>
<p class="preview-bar"><span>Preview</span> <span class="tag tag-concept">Concept: a package could draw this</span></p>
<svg id="rig" viewBox="0 0 240 150" role="img" aria-labelledby="rig-desc"></svg><p id="rig-desc" class="vh"></p>
</div>
</div>
<p class="unfold" id="unfold" hidden><button type="button" class="button quiet" disabled>Open in the workbench</button> <span class="tag tag-concept">Planned</span></p>
</div>
</div>
<div class="packages-panel" data-panel="packages" hidden>
<p class="sheet-bar"><span class="crumbs">packages <span aria-hidden="true">/</span> </span> <span class="tag tag-concept">Concept listing, not ISN</span></p>
<ul class="packages">
${pkgs}
</ul>
<p class="note">No store exists. Nothing here can be bought, and no prices have been set.</p>
</div>
<div class="scene-nav">
<button type="button" class="button quiet" id="prev">← Previous scene</button>
<button type="button" class="button" id="next">Next scene →</button>
</div>
</section>
<section class="trail" aria-labelledby="trail-title">
<h2 id="trail-title" class="no-anchor">Trail</h2>
<p class="note">Only what you did on this page, in order. Choose an entry to go back to it; an edit starts a fork.</p>
<ol id="trail-list"></ol>
</section>
${memo.replaceAll('{{base}}', base)}
</section>
</div>
<script type="application/json" id="study-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  return {
    path: '/study/',
    title: 'Workbench design studies',
    description: 'The latest V3 ISN workbench motion study, with descriptions and archived Instrument, Orbit, Notation and interactive explorations.',
    noindex: true,
    og: 'roadmap',
    extra: 'study',
    body,
  };
}
