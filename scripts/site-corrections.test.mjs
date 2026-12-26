import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { examples } from '../src/content/examples.mjs';
import { chapters, evidence, evidenceTests, readmeAt, roadmapAt, support } from '../src/content/roadmap.mjs';
import { shell } from '../src/layout.mjs';
import { coordinateText, coordinates, formatValue, queryFor, shownQueryFor } from '../src/lib/isn.mjs';
import { isGitHubFileView } from '../src/lib/checks.mjs';
import { frameData, readout, readoutRows, readingsTable, valueMarkup, valueText } from '../src/lib/render.mjs';
import roadmapPage from '../src/pages/roadmap.mjs';

const exactDrop = examples.drop.readings.find((reading) => reading.at === '2.999').key;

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
  assert.ok(copy.includes('means the enclosing span, not inherently infinity'));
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
  assert.match(body, /id="now-lean"[\s\S]*?not yet merged to the pinned public revision/);
  assert.equal(evidenceTests, 'https://github.com/umayl/isn');
  assert.equal((body.match(/href="mailto:oladapo\.oye@proton\.me"/g) ?? []).length, 1);
});

test('GitHub documentation links land on repository home pages', () => {
  const repository = 'https://github.com/umayl/isn';
  assert.equal(readmeAt('viii-formal-proofs'), repository);
  assert.equal(roadmapAt('ib-read'), repository);
  assert.ok(evidence.flatMap((item) => item.files ?? []).every((file) => file.href === repository));
  assert.equal(support.ways.find((way) => way.title === 'Contribute').href, repository);
  assert.equal(isGitHubFileView(repository), false);
  assert.equal(isGitHubFileView('https://github.com/umayl/isn/blob/main/README.md'), true);
  assert.equal(isGitHubFileView('https://github.com/umayl/isn/tree/main/examples'), true);
});

test('the shared footer keeps the requested lowercase-handle byline', () => {
  const html = shell({
    base: '/',
    path: '/',
    title: 'Home',
    description: 'ISN',
    body: '<p>Content</p>',
    assets: { css: 'assets/site.css', js: 'assets/site.js', font: 'assets/font.woff2' },
    spec: 'https://github.com/umayl/isn',
  });
  assert.match(html, /Written by Oladapo Oyelaja — “umayl”/);
});

test('ecosystem menu rows stretch to the full available hover target', () => {
  const css = readFileSync(new URL('../src/css/site.css', import.meta.url), 'utf8');
  assert.match(css, /\.menu-panel li \{ display: block; \}/);
  assert.match(css, /\.menu-panel a \{ display: grid; width: 100%;/);
});
