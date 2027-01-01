import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { examples } from '../src/content/examples.mjs';
import { chapters, evidence, evidenceTests, horizon, limits, next, now, readmeAt, roadmapAt, scale, support, workbench } from '../src/content/roadmap.mjs';
import { projects } from '../src/content/changelog.mjs';
import { PROJECTS } from '../src/content/status.mjs';
import { shell } from '../src/layout.mjs';
import { createHighlighter } from '../src/lib/highlight.mjs';
import { coordinateText, coordinates, formatValue, queryFor, shownQueryFor } from '../src/lib/isn.mjs';
import { isGitHubFileView } from '../src/lib/checks.mjs';
import { code, frameData, inline, readout, readoutRows, readingsTable, valueMarkup, valueText } from '../src/lib/render.mjs';
import changelogPage from '../src/pages/changelog.mjs';
import ecosystemPage from '../src/pages/ecosystem.mjs';
import roadmapPage from '../src/pages/roadmap.mjs';
import studyPage from '../src/pages/study.mjs';

const exactDrop = examples.drop.readings.find((reading) => reading.at === '2.999').key;

test('inline scope fragments use entry context without hiding malformed syntax', async () => {
  const hl = await createHighlighter();
  for (const source of [
    '[xₜ ⇒ xₜ + 2ₜ]',
    '[xₜ + 2ₜ ⇒]',
    '[a ⇒ b]',
    '[a ⇒]',
    '[⇒ b]',
    '[⇒]',
    '[0_t => 5_t]',
    '[1ₜ ⇒] : { velocity: speed }',
    '[3ₜ ⇒ 4ₜ] : undefined',
    '[xₜ + 60ₜ ⇒] : light(xₜ + 60ₜ)',
    '[3ₜ ⇒] : 0',
    '[3ₜ ⇒ rₜ] : sick',
    '[0_t => 5_t] : 1',
  ]) {
    const markup = inline(hl, source);
    assert.match(markup, /<span class="tok-scope">[^<]*(?:⇒|=&gt;)[^<]*<\/span>/, source);
    assert.doesNotMatch(markup, /tok-invalid/, source);
  }
  assert.match(inline(hl, '[=>] 1'), /tok-invalid/);
});

test('entry context applies only to inline fragments, not complete listings or invalid values', async () => {
  const hl = await createHighlighter();
  const source = '[0_t => 1_t]: 1';
  assert.match(inline(hl, source), /<span class="tok-scope">=&gt;<\/span>/);
  assert.doesNotMatch(inline(hl, source), /tok-invalid/);
  assert.match(code(hl, source), /<span class="tok-invalid">=&gt;<\/span>/);
  assert.match(inline(hl, '[0_t => 1_t]: =>'), /:\s*<span class="tok-invalid">=&gt;<\/span>/);
});

test('inline and code rendering still work without the grammar', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    fs.existsSync = () => false;
    syncBuiltinESMExports();
    const { createHighlighter } = await import('./src/lib/highlight.mjs');
    const { inline, code } = await import('./src/lib/render.mjs');
    const hl = await createHighlighter();
    assert.equal(hl.provisional, true);
    assert.equal(inline(hl, '[0_t => 1_t]: 1'), '<code class="nt">[0_t =&gt; 1_t]: 1</code>');
    assert.match(code(hl, '[0_t => 1_t]: 1'), /data-highlight="none"/);
    assert.doesNotMatch(code(hl, '[0_t => 1_t]: 1'), /tok-/);
  `], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

test('long exact rationals get compact, labelled displays without losing their exact form', () => {
  const formatted = formatValue(exactDrop);
  assert.equal(formatted.display, '≈1.0946e-7');
  assert.equal(formatted.exact, exactDrop);
  assert.equal(formatted.approximate, true);
  assert.equal(formatValue('147/40').display, '3.675');
  assert.equal(formatValue('147/40').approximate, false);
  assert.equal(formatValue('-1/3').display, '≈-0.333333');
  assert.equal(formatValue('1234567890123456').display, '≈1.23457e+15');
  assert.equal(formatValue('0.0000000001').display, '1e-10');
  assert.equal(formatValue('1/0').display, '1/0');
});

test('coordinate-dependent examples pass explicit coordinates and never rely on bare t', () => {
  for (const [id, expected] of [
    ['sensor', 'sensor((2)_t)'],
    ['drop', 'drop((2)_t)'],
    ['ballView', 'ball_view(0_t, (2)_t)'],
  ]) {
    const example = examples[id];
    assert.equal(queryFor(example, '2'), expected, `${id} query at 2`);
    assert.match(example.source, /timeₜ/, `${id} declares an explicit coordinate input`);
  }
  for (const [id, example] of Object.entries(examples)) {
    assert.doesNotMatch(example.source, /\bt\b/, `${id} contains no bare t`);
  }
  assert.equal(examples.patient.queryAt, undefined, 'the free-name example remains a free-name example');

  const scene = JSON.parse(readFileSync(new URL('../src/content/visn-scene.json', import.meta.url), 'utf8'));
  assert.match(scene.source, /height\(timeₜ\)/);
  assert.doesNotMatch(scene.source, /\bt\b/);
  assert.equal(scene.query, 'ball_view(0_t, 0_t)');
  assert.deepEqual(scene.frames.map((frame) => frame.query), [
    'ball_view(0_t, (0)_t)',
    'ball_view(0_t, (1)_t)',
    'ball_view(0_t, (2)_t)',
    'ball_view(0_t, (3)_t)',
    'ball_view(0_t, (4)_t)',
  ]);
  assert.deepEqual(scene.frames.map((frame) => frame.marks[0].y.key), ['10', '9', '8', '7', '6']);
});

test('frame query labels preserve exact coordinate identity and static arguments', () => {
  const [zero, third] = coordinates({ min: 0, max: 1, den: 3 });
  assert.equal(third.at, '1/3');
  assert.equal(third.label, '(1/3)');
  assert.equal(coordinateText('1/1024'), '0.0009765625');
  assert.equal(shownQueryFor(examples.sensor, third.at), 'sensor((1/3)ₜ)');
  assert.equal(shownQueryFor(examples.sensor, '2'), 'sensor(2ₜ)');
  assert.equal(shownQueryFor(examples.ballView, '9/4'), 'ball_view(0ₜ, 2.25ₜ)');
  assert.equal(shownQueryFor(examples.ball, '2'), 'ball(0ₜ)');

  const makeFrame = (c) => ({ ...c, kind: 'value', lines: [2], keys: [{ name: null, display: '20', line: 2, entry: 0 }] });
  const frame = makeFrame(third);
  const html = readout(examples.sensor, frame);
  assert.match(html, /data-query>sensor\(\(1\/3\)ₜ\)/);
  assert.match(valueText(frame, shownQueryFor(examples.sensor, frame.at)), /sensor\(\(1\/3\)ₜ\) at \(1\/3\)ₜ/);
  const data = frameData({ frames: [makeFrame(zero), frame], entries: [], axis: { min: 0, max: 1 } }, examples.sensor, 0);
  assert.deepEqual(data.frames.map((f) => f.query), ['sensor(0ₜ)', 'sensor((1/3)ₜ)']);
});

test('varying-query reading tables show both the actual query and read coordinate', () => {
  const ex = {
    ...examples.drop,
    readings: [{ ...examples.drop.readings[0], query: queryFor(examples.drop, '0.5'), got: '3.675', reading: {}, lines: {} }],
  };
  const table = readingsTable(ex, { cols: [] });
  assert.match(table, /<th scope="col">Query<\/th><th scope="col"><i>t<\/i><\/th>/);
  assert.match(table, /drop\(0\.5ₜ\).*0\.5.*3\.675/);
  const override = readingsTable({ ...ex, readings: [{ ...ex.readings[0], query: 'drop(7_t)' }] }, { cols: [] });
  assert.match(override, /drop\(7_t\).*0\.5.*3\.675/);
});

test('readouts and reading tables expose the compact value and exact value access', () => {
  const frame = {
    kind: 'value',
    label: '2.999',
    keys: [{ name: 'height', display: exactDrop, line: 4 }],
  };
  const rows = readoutRows(frame);
  assert.equal(rows[0].v, '≈1.0946e-7');
  assert.equal(rows[0].exact, exactDrop);
  assert.match(valueMarkup(exactDrop), /aria-label="approximately 1\.0946e-7"/);
  assert.match(valueMarkup(exactDrop), /<summary>Exact value<\/summary>/);
  assert.match(readout({ shown: 'drop' }, frame), /8967\/81920000000/);
  assert.match(valueText(frame), /exact 8967\/81920000000/);

  const reading = examples.drop.readings.find((item) => item.at === '2.999');
  const table = readingsTable({
    ...examples.drop,
    readings: [{ ...reading, query: 'drop', got: reading.display, reading: { value: { key: exactDrop } } }],
  }, { cols: ['key'] });
  assert.match(table, /≈1\.0946e-7/);
  assert.match(table, /8967\/81920000000/);
});

test('roadmap tiers describe status, not executable ISN entries or time operators', () => {
  const tiers = chapters.find((chapter) => chapter.id === 'tiers');
  const copy = `${tiers.lede} ${tiers.body.join(' ')}`;
  assert.match(copy, /not ISN time operators/);
  assert.match(copy, /not complete executable ISN entries/);
  assert.ok(copy.includes('[a ⇒]` has an omitted end of ∞ₜ, clipped by any parent'));
  assert.ok(copy.includes('[⇒]` covers the parent, or the whole axis at top level'));
  assert.match(copy, /: value/);

  const css = readFileSync(new URL('../src/css/site.css', import.meta.url), 'utf8');
  assert.match(css, /\.tier-group\[data-tier="horizon"\] \.bracket-label::before \{ content: "\[⇒ "/);
  assert.match(css, /\.tier-group\[data-tier="horizon"\] \.bracket-label::after \{ content: "\]"/);
});

test('roadmap evidence preserves its source tick and labels the scope clarification', () => {
  const page = roadmapPage({
    base: '/',
    statusTable: () => '',
    hl: { lines: (text) => [[{ text, role: null }]] },
  });
  assert.match(page.body, /\[⇒\]<\/code> never does/);
  assert.match(page.body, /Clarification: <code class="nt">\[⇒\]<\/code> denotes the enclosing span, not inherently infinity/);
});

test('roadmap groups status without repeated item labels and keeps evidence accessible', () => {
  const { body } = roadmapPage({
    base: '/',
    statusTable: () => '',
    hl: { lines: (text) => [[{ text, role: null }]] },
  });
  assert.match(body, /<h3 class="sub">Now: built and tested<\/h3>/);
  assert.doesNotMatch(body, /id="evidence-two-counters"[^>]*>\s*<span class="tier/);
  assert.match(body, /id="evidence-two-counters"[\s\S]*?<summary>Test names<\/summary>[\s\S]*?two_counters_halting_machine/);
  assert.match(body, /id="horizon-medical"[\s\S]*?<p class="caveat">No clinical validation exists or is claimed\.<\/p>\s*<details>/);
  assert.match(body, /id="next-workbench"[^>]*>\s*<p class="target-context">Next:/);
  assert.match(body, /class="bracket-label" aria-hidden="true"/);
  assert.match(body, /id="now-lean"[\s\S]*?Published Lean 4 proofs/);
  assert.doesNotMatch(body, /Next: local and unmerged/);
  assert.equal(evidenceTests, 'https://github.com/isn-lang/isn');
  assert.equal((body.match(/href="mailto:contact@isn-lang\.org"/g) ?? []).length, 1);
  assert.equal((body.match(/href="mailto:grants@isn-lang\.org"/g) ?? []).length, 1);
  assert.doesNotMatch(body, /proton\.me/);
});

test('workbench pages distinguish the latest film from described archives without eager video downloads', () => {
  const context = {
    base: '/preview/',
    statusTable: () => '',
    hl: { lines: (text) => [[{ text, role: null }]] },
    rev: '5cd2337',
    study: { readings: {} },
  };
  for (const { body } of [roadmapPage(context), studyPage(context)]) {
    assert.match(body, /Latest study · V3/);
    assert.match(body, /Scripted design concept, not a recording of a released application/);
    assert.ok(body.indexOf('id="latest-study"') < body.indexOf('id="earlier-studies"'));
    assert.match(body, /Archived explorations, not the current design or a specification/);
    assert.match(body, /largely been set aside/);
    assert.match(body, /poster="\/preview\/media\/workbench-v3-study\.webp"/);
    assert.match(body, /src="\/preview\/media\/workbench-v3-revised\.mp4"/);
    for (const direction of ['a', 'b', 'c']) {
      for (const theme of ['dark', 'light']) {
        assert.ok(body.includes(`/preview/media/workbench-${direction}-${theme}.mp4`));
      }
    }
    const videos = [...body.matchAll(/<video\b([^>]*)>/g)];
    assert.equal(videos.length, 7);
    for (const [, attributes] of videos) {
      assert.match(attributes, /\bcontrols\b/);
      assert.match(attributes, /preload="none"/);
      assert.doesNotMatch(attributes, /\bautoplay\b/);
    }
    assert.doesNotMatch(body, /elements from all three studies together/);
  }
});

test('public status reflects the tested demonstrations and their limits', () => {
  assert.deepEqual(evidence.map((item) => item.id), ['two-counters']);
  const demo = evidence[0];
  assert.match(demo.text, /Collatz.*1 through 1,000.*no proof.*beyond/);
  assert.match(demo.text, /FRET.*enumerated short traces up to length three/);
  assert.ok(demo.tests.includes('collatz_every_start_up_to_the_horizon_reaches_one'));
  assert.ok(demo.tests.includes('fret_fsm_monitors_agree_with_fret_on_every_short_trace'));
  assert.ok(!next.some((item) => item.id === 'demos-migration'));
  assert.doesNotMatch(chapters.find((chapter) => chapter.id === 'evidence').lede, /unchecked|reconsideration/);
  assert.match(horizon.find((item) => item.id === 'assurance').how, /FRET.*compared with FRET formulas in tests/);
  const history = projects.find((project) => project.repo === 'isn').releases.find((item) => item.title === 'Hard demonstrations: two counters, Collatz and NASA FRET');
  assert.ok(history.entries.some((item) => /now ticks them again/.test(item.text) && item.commits.includes('84c75880d41d9f03c4c6f75ece657c9f36d94115')));
  assert.ok(history.entries.every((item) => !/current roadmap leaves.*unchecked/.test(item.text)));
  assert.ok(now.some((item) => item.id === 'lean' && !item.pending));
  assert.ok(!now.some((item) => item.id === 'exact'));
  assert.match(now.find((item) => item.id === 'spec-as-tests').text, /section II examples.*tested.*coverage remains unchecked/);
  assert.ok(now.find((item) => item.id === 'spec-as-tests').backing.some((item) => item.section === 'I.G' && item.tick.startsWith('II:')));
  assert.match(PROJECTS.find((item) => item.name === 'VISN').state, /Lanes and Orbit/);
  assert.match(PROJECTS.find((item) => item.name === 'Editor support').state, /client/);
  for (const [repo, title] of [['isn', 'Proofs in Lean, and the next optimisations planned'], ['visn', 'Lanes and Orbit']]) {
    const release = projects.find((project) => project.repo === repo).releases.find((item) => item.title === title);
    assert.equal(release.state, 'merged');
    assert.ok(release.entries.every((entry) => entry.commits?.every((hash) => /^[0-9a-f]{40}$/.test(hash))));
  }
});

test('editor status distinguishes existing quick fixes from remaining coverage', () => {
  const { body } = ecosystemPage({ base: '/', rev: '5792e35', jsonDoc: 'https://github.com/isn-lang/isn' });
  const editor = body.match(/<section class="section project"[^>]*aria-labelledby="vscode">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(editor);
  assert.match(editor, /class="state-list built">[\s\S]*?quick fixes from .*?diagnostics that provide them.*?versioned edits/);
  assert.match(editor, /class="state-list planned">[\s\S]*?broader diagnostic and quick-fix coverage/);
  assert.doesNotMatch(editor, /server-side quick fixes, and Marketplace publication/);
});

test('diagnostic and benchmark status distinguishes existing work from plans', () => {
  const state = PROJECTS.find((item) => item.name === 'ISN').state;
  assert.match(state, /Some warnings exist; further warnings, hints, info and queries remain planned/);
  assert.ok(limits.some((item) => /Some warnings exist; further warnings, hints, info/.test(item)));
  const { body } = ecosystemPage({ base: '/', rev: '5792e35', jsonDoc: 'https://github.com/isn-lang/isn' });
  assert.match(body, /partial probes exist, but the project makes no claim about speed/);
  assert.match(next.find((item) => item.id === 'benchmarks').text, /Partial probes.*do not establish overall speed or scale/);
  assert.match(scale.caveat, /Partial benchmark probes exist.*do not establish overall speed/);
  assert.match(next.find((item) => item.id === 'diagnostics').text, /likely-typo warnings are already built/);
  assert.doesNotMatch(support.why.join(' '), /Next items.*the language server/);
});

test('VISN animation describes explicit inputs, not value-position paths', () => {
  const item = now.find((entry) => entry.id === 'visn');
  assert.match(item.text, /explicit inputs animate keys/);
  assert.ok(item.backing.every((entry) => !/Paths inside values/.test(entry.tick)));
  assert.match(horizon.find((entry) => entry.id === 'media').how, /explicit inputs to animate keys/);
});

test('workbench status distinguishes a public branch from a released app', () => {
  const state = PROJECTS.find((item) => item.name === 'The workbench').state;
  assert.match(state, /public on the wb-fluid branch.*No app is released or deployed/);
  assert.match(workbench.state, /public on the wb-fluid branch.*no app is released or deployed/);
  assert.match(workbench.progress, /older core.*do not demonstrate current ISN semantics/);
  assert.match(next.find((item) => item.id === 'workbench').progress, /public on the wb-fluid branch.*No app is released or deployed/);
  for (const id of ['twins', 'education']) {
    assert.ok(horizon.find((item) => item.id === id).unresolved.some((item) => /public on wb-fluid.*no app is released or deployed/.test(item)));
  }
  const release = projects.find((project) => project.repo === 'isn-workbench').releases.find((item) => item.title === 'A first runnable slice');
  assert.equal(release.state, 'committed');
  assert.ok(release.entries.every((entry) => entry.commits?.every((hash) => /^[0-9a-f]{40}$/.test(hash))));
  const history = changelogPage().body;
  assert.match(history, /Published branch/);
  assert.match(history, /https:\/\/github\.com\/isn-lang\/isn-workbench\/commit\/a46f5db4f30a765ff988451009733b4cc31903d4/);
  assert.doesNotMatch(history, /Committed locally; not yet on GitHub/);
});

test('GitHub documentation links land on repository home pages', () => {
  const repository = 'https://github.com/isn-lang/isn';
  assert.equal(readmeAt('viii-formal-proofs'), repository);
  assert.equal(roadmapAt('ib-read'), repository);
  assert.ok(evidence.flatMap((item) => item.files ?? []).every((file) => file.href === repository));
  assert.equal(support.ways.find((way) => way.title === 'Contribute').href, repository);
  assert.equal(isGitHubFileView(repository), false);
  assert.equal(isGitHubFileView('https://github.com/isn-lang/isn/blob/main/README.md'), true);
  assert.equal(isGitHubFileView('https://github.com/isn-lang/isn/tree/main/examples'), true);
});

test('the shared footer keeps the requested lowercase-handle byline', () => {
  const html = shell({
    base: '/',
    path: '/',
    title: 'Home',
    description: 'ISN',
    body: '<p>Content</p>',
    assets: { css: 'assets/site.css', js: 'assets/site.js', font: 'assets/font.woff2' },
    spec: 'https://github.com/isn-lang/isn',
  });
  assert.match(html, /Written by Oladapo Oyelaja — “umayl”/);
});

test('ecosystem menu rows stretch to the full available hover target', () => {
  const css = readFileSync(new URL('../src/css/site.css', import.meta.url), 'utf8');
  assert.match(css, /\.menu-panel li \{ display: block; \}/);
  assert.match(css, /\.menu-panel a \{ display: grid; width: 100%;/);
});
