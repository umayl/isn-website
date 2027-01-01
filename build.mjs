// Builds isn-lang.org into dist/. Every sample is read by the reference reader
// first; the build stops if any sample, reading or link is wrong.
//
//   ISN_BIN     the reader to run (default: `isn` on PATH)
//   ISN_REPO    a checkout of isn-lang/isn holding the pinned revision
//               (default: ../isn). README.md is read from it at that revision,
//               or else from GitHub, to check sample section names.
//   ISN_README  README.md to check against instead
//   BASE_PATH   the path the site is served under (default: /)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { examples } from './src/content/examples.mjs';
import { statusTable } from './src/content/status.mjs';
import { GITHUB, ORIGIN, shell } from './src/layout.mjs';
import { checkSite, githubAnchors, walk, weights } from './src/lib/checks.mjs';
import { buildFont, buildTextFonts } from './src/lib/fonts.mjs';
import { communityLibrary } from './src/lib/community.mjs';
import { createHighlighter } from './src/lib/highlight.mjs';
import { analyse, fmtNumber } from './src/lib/isn.mjs';
import { createReader } from './src/lib/reader.mjs';
import { readStudy } from './src/lib/study.mjs';
import { tokensCss } from './src/lib/tokens.mjs';
import { verify } from './src/lib/verify.mjs';
import ecosystem from './src/pages/ecosystem.mjs';
import changelog from './src/pages/changelog.mjs';
import home from './src/pages/home.mjs';
import install from './src/pages/install.mjs';
import learn from './src/pages/learn.mjs';
import library from './src/pages/library.mjs';
import notFound from './src/pages/notfound.mjs';
import roadmap from './src/pages/roadmap.mjs';
import study from './src/pages/study.mjs';
import visn, { readBallPreview } from './src/pages/visn.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PAGES = [home, learn, install, ecosystem, visn, library, roadmap, changelog, study, notFound];

const started = Date.now();
const log = (s) => console.log(s);
function stop(title, problems) {
  console.error(`\n${title}:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

const bin = /[\\/]/.test(process.env.ISN_BIN ?? '') ? resolve(process.env.ISN_BIN) : process.env.ISN_BIN || 'isn';
const base = `/${(process.env.BASE_PATH ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
const rev = readFileSync(join(ROOT, 'isn-rev'), 'utf8').split('\n').map((l) => l.trim()).find((l) => /^[0-9a-f]{40}$/.test(l));
if (!rev) stop('isn-rev', ['has no 40-character revision of isn-lang/isn']);

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });

// The README at the reader's revision, used to check sample section names.
// Read it from ISN_README, a local checkout, or GitHub.
async function atRev(file) {
  if (file === 'README.md' && process.env.ISN_README) return { text: readFileSync(process.env.ISN_README, 'utf8'), from: process.env.ISN_README };
  const repo = resolve(process.env.ISN_REPO ?? join(ROOT, '..', 'isn'));
  try {
    return { text: git(repo, 'show', `${rev}:${file}`), from: `${repo} at ${rev.slice(0, 7)}` };
  } catch { /* no local checkout with that revision */ }
  const url = `https://raw.githubusercontent.com/isn-lang/isn/${rev}/${file}`;
  try {
    const res = await fetch(url);
    if (res.ok) return { text: await res.text(), from: url };
  } catch { /* offline */ }
  stop(`${file} of isn-lang/isn`, [`not found at ${rev.slice(0, 7)} in ${repo} (ISN_REPO), ISN_README or on GitHub`]);
}

const spec = await atRev('README.md');
log(`Sample section names are checked against README.md from ${spec.from}.`);
const unknown = Object.entries(examples).filter(([, ex]) => ex.readme && !githubAnchors(spec.text).has(ex.readme));
if (unknown.length) stop('Samples that name a section the README does not have', unknown.map(([id, ex]) => `${id}: #${ex.readme}`));

// A reader built in a checkout of isn-lang/isn should be built from the pinned
// revision.
if (existsSync(bin)) {
  let top = null, built = null;
  try {
    top = git(dirname(resolve(bin)), 'rev-parse', '--show-toplevel').trim();
    built = git(top, 'rev-parse', 'HEAD').trim();
  } catch { /* not in a checkout */ }
  if (top && existsSync(join(top, 'isn.ebnf')) && built !== rev) log(`Warning: ${bin} is in a checkout at ${built.slice(0, 7)}, but isn-rev pins ${rev.slice(0, 7)}.`);
}

// 1. Every sample, through the reader.
const reader = createReader({ bin, cacheDir: join(ROOT, '.cache', 'isn') });
const bareT = await reader.read({ source: '', query: 't', at: '2' });
const explicitCoordinate = await reader.read({
  source: 'sensor(time_t) { [=>] : 20 + 2*time, }\n',
  query: 'sensor((2)_t)',
  at: '2',
});
if (bareT.reading?.kind !== 'value' || bareT.reading.value?.type !== 'expression' || bareT.reading.value.key !== 't') {
  stop('ISN reader semantics', [`${bin} must treat bare \`t\` as a free name, not the coordinate being read.`]);
}
if (explicitCoordinate.diagnostics.some((d) => d.severity === 'error') || explicitCoordinate.display !== '24') {
  stop('ISN reader semantics', [`${bin} must read the explicitly supplied coordinate input (expected 24, got \`${explicitCoordinate.display}\`).`]);
}
log(`Reader semantics checked: bare \`t\` stays free; explicit coordinate inputs work.`);
const { verified: v, problems: wrong, warnings } = await verify(reader, Object.fromEntries(Object.entries(examples).map(([id, ex]) => [id, { ...ex, id }])), { bin, workDir: join(ROOT, '.cache', 'check') });
reader.save();
for (const w of warnings) log(`reader: ${w}`);
if (wrong.length) stop('Samples that disagree with the reference reader', wrong);

// 2. Every coordinate on every slider, read ahead of time.
const a = {};
await Promise.all(Object.entries(v).filter(([, ex]) => ex.axis && !ex.sameAs).map(async ([id, ex]) => { a[id] = await analyse(reader, ex); }));
const scenePath = join(ROOT, 'src/content/visn-scene.json');
const visnScene = existsSync(scenePath) ? JSON.parse(readFileSync(scenePath, 'utf8')) : null;
const ballPreview = visnScene ? await readBallPreview(reader, visnScene, a.ballView.frames, v.ballView) : null;
// The request and answer shown under Install, read now so they cannot drift.
const jsonRequest = { source: v.signal.source, query: v.signal.query, at: '3' };
const jsonResponse = await reader.read(jsonRequest);
// The concept study at /study/: every reading it shows, read now.
const studyRead = await readStudy(reader);
reader.save();
if (studyRead.problems.length) stop('Concept study sheets the reader refuses', studyRead.problems);

const hl = await createHighlighter();
if (hl.provisional) log('grammar/isn.tmLanguage.json is missing: samples are not highlighted (npm run sync-grammar).');

const ctx = {
  hl, v, a, base, rev, study: studyRead,
  community: communityLibrary(JSON.parse(readFileSync(join(ROOT, 'static', 'community-index.json'), 'utf8'))),
  fmt: fmtNumber,
  spec: `${GITHUB}/isn`,
  readme: (_anchor) => `${GITHUB}/isn`,
  jsonDoc: `${GITHUB}/isn`,
  roadmap: `${GITHUB}/isn`,
  statusTable,
  json: { request: jsonRequest, response: jsonResponse },
  install: `cargo install --locked --git ${GITHUB}/isn --rev ${rev} isn`,
  visnScene, ballPreview,
};

const pages = PAGES.map((page) => page(ctx));
const fileFor = (p) => p.file ?? `${p.path.replace(/^\//, '')}index.html`;
const render = (assets) => pages.map((p) => ({ file: fileFor(p), html: shell({ ...p, base, assets, spec: ctx.spec }) }));

// 3. Assets, named by their content so they can be cached for good.
const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);
const named = (name, data) => name.replace(/(\.[a-z0-9]+)$/, `.${hash(data)}$1`);

const fontDir = new URL('./fonts/', import.meta.url);
const fontPages = render({ css: '', js: '', font: '' }).map((p) => p.html);
const font = await buildFont(fontPages, fontDir);
if (font.missing.length) stop('Characters the notation face cannot draw', font.missing);
const faces = [font, ...await buildTextFonts(fontPages, fontDir)]
  .map((face) => ({ ...face, filename: named(face.name, face.data) }));
// The theme comes from one token file shared with the workbench (§78); the
// motion layer is optional, so the site is complete without it.
const optional = (rel) => (existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel), 'utf8') : '');
const css = [
  ...faces.map((face) => face.css.replace('{{font}}', face.filename)),
  tokensCss(join(ROOT, 'tokens/theme.json')),
  readFileSync(join(ROOT, 'src/css/site.css'), 'utf8'),
  optional('src/css/motion.css'),
].join('\n');
const js = [readFileSync(join(ROOT, 'src/js/site.js'), 'utf8'), optional('src/js/motion.js')].join('\n');
// The concept study's own stylesheet and script, loaded on /study/ only.
const studyCss = readFileSync(join(ROOT, 'src/css/study.css'), 'utf8');
const studyJs = readFileSync(join(ROOT, 'src/js/study.js'), 'utf8');
const assets = { extra: { study: { css: `assets/${named('study.css', studyCss)}`, js: `assets/${named('study.js', studyJs)}` } }, font: `assets/${faces[0].filename}`, css: `assets/${named('site.css', css)}`, js: `assets/${named('site.js', js)}` };

// 4. Write the site.
rmSync(DIST, { recursive: true, force: true });
const write = (rel, data) => {
  const path = join(DIST, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
};
for (const p of render(assets)) write(p.file, p.html);
for (const face of faces) {
  write(`assets/${face.filename}`, face.data);
  if (face.licence) write(`assets/${face.licence.name}`, face.licence.data);
}
write(assets.css, css);
write(assets.js, js);
write(assets.extra.study.css, studyCss);
write(assets.extra.study.js, studyJs);
for (const [file, bytes] of ctx.community.assets) write(file, bytes);

// Favicons and social cards, copied as they are.
const STATIC = join(ROOT, 'static');
if (existsSync(STATIC)) for (const f of walk(STATIC)) write(relative(STATIC, f), readFileSync(f));

const listed = pages.filter((p) => p.path !== '/404' && !p.noindex);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${listed.map((p) => `<url><loc>${ORIGIN}${base}${p.path.replace(/^\//, '')}</loc></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}${base}sitemap.xml\n`);

// Read by Cloudflare. Paths are case-sensitive there, so each page also
// answers in title and upper case; /vision/ was this page's first name, and
// /workbench/ is kept for the web build of the workbench.
const redirects = [
  [`${base}vision`, `${base}roadmap/`, 301], [`${base}vision/`, `${base}roadmap/`, 301],
  [`${base}workbench`, `${base}roadmap/#workbench`, 302], [`${base}workbench/`, `${base}roadmap/#workbench`, 302],
];
for (const p of listed) {
  const seg = p.path.replace(/^\/|\/$/g, '');
  if (!seg) continue;
  const variants = new Set([seg[0].toUpperCase() + seg.slice(1), seg.toUpperCase()]);
  variants.delete(seg);
  for (const s of variants) for (const tail of ['', '/']) redirects.push([`${base}${s}${tail}`, `${base}${seg}/`, 301]);
}
write('_redirects', `${redirects.map((r) => r.join(' ')).join('\n')}\n`);

// Read by Cloudflare when the assets are deployed, and not served itself.
// Inline style attributes carry positions on the timelines; the JSON blocks
// that hold the slider frames are data and never run.
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "style-src-attr 'unsafe-inline'",
  "img-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');
// Cloudflare applies every matching rule in byte order of the pattern, so
// `*` runs first; the narrower rules detach its Cache-Control and set their
// own. `no-transform` keeps the edge from injecting the Web Analytics beacon,
// which the CSP would block: the site loads nothing from another origin.
write('_headers', `${base}*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
  Content-Security-Policy: ${CSP}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

${base}assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable, no-transform

${base}community-index.json
  ! Cache-Control
  Content-Type: application/json; charset=utf-8
  Cache-Control: public, max-age=300, no-transform
  Access-Control-Allow-Origin: *
`);

// 5. Check what was written. Weight is reported, not budgeted: the gate is
// Core Web Vitals under Slow 4G in the smoke test.
const { problems, pages: built } = checkSite(DIST, { base, communityFiles: ctx.community.views.map((view) => view.fileURL) });
const pageWeights = weights(DIST, built);
if (problems.length) stop('Problems in the built site', problems);

const WEIGHTS = join(ROOT, '.cache', 'weights.json');
const last = existsSync(WEIGHTS) ? JSON.parse(readFileSync(WEIGHTS, 'utf8')) : {};
const kb = (n) => `${(n / 1024).toFixed(1)} kB`.padStart(9);
const delta = (w) => (last[w.page] === undefined ? '      new' : `${w.total >= last[w.page] ? '+' : '−'}${(Math.abs(w.total - last[w.page]) / 1024).toFixed(1)} kB`.padStart(10));
log(`\n${'page'.padEnd(24)}${'html'.padStart(9)}${'css+js'.padStart(9)}${'font'.padStart(9)}${'total'.padStart(9)}${'change'.padStart(10)}  (gzip; font as woff2; informational)`);
for (const w of pageWeights) log(`${w.page.padEnd(24)}${kb(w.html)}${kb(w.assets)}${kb(w.fonts)}${kb(w.total)}${delta(w)}`);
mkdirSync(dirname(WEIGHTS), { recursive: true });
writeFileSync(WEIGHTS, JSON.stringify(Object.fromEntries(pageWeights.map((w) => [w.page, w.total]))));
const s = reader.stats;
log(`\n${Object.keys(v).length} samples verified with the reader at ${rev.slice(0, 7)}; ${s.requests} readings (${s.spawned} run, ${s.cached} cached).`);
const grammarRev = existsSync(join(ROOT, 'grammar', 'SOURCE')) ? readFileSync(join(ROOT, 'grammar', 'SOURCE'), 'utf8').match(/\b[0-9a-f]{40}\b/)?.[0] : null;
log(`${font.count} characters in the notation face. ${hl.provisional ? 'No highlighting.' : `Highlighted with the vscode-isn grammar ${grammarRev ? `at ${grammarRev.slice(0, 7)}` : 'from an unrecorded commit'}.`}`);
log(`Built ${built.size} pages into dist/ in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
