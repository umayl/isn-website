// Builds isn-lang.org into dist/. Every sample is read by the reference reader
// first; the build stops if any sample, reading, link or page weight is wrong.
//
//   ISN_BIN     the reader to run (default: `isn` on PATH)
//   ISN_REPO    a checkout of umayl/isn holding the pinned revision
//               (default: ../isn). README.md and ROADMAP.md are read from it
//               at that revision, or else from GitHub, and every link into
//               them is checked against their headings.
//   ISN_README  README.md to check against instead
//   BASE_PATH   the path the site is served under (default: /)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { examples } from './src/content/examples.mjs';
import { statusTable } from './src/content/status.mjs';
import { GITHUB, shell } from './src/layout.mjs';
import { PAGE_BUDGET, checkSite, githubAnchors, weights } from './src/lib/checks.mjs';
import { buildEditorialFonts, buildFont } from './src/lib/fonts.mjs';
import { createHighlighter } from './src/lib/highlight.mjs';
import { analyse, fmtNumber } from './src/lib/isn.mjs';
import { createReader } from './src/lib/reader.mjs';
import { verify } from './src/lib/verify.mjs';
import ecosystem from './src/pages/ecosystem.mjs';
import home from './src/pages/home.mjs';
import learn from './src/pages/learn.mjs';
import notFound from './src/pages/notfound.mjs';
import visn from './src/pages/visn.mjs';
import workbench from './src/pages/workbench.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PAGES = [home, learn, ecosystem, workbench, visn, notFound];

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
if (!rev) stop('isn-rev', ['has no 40-character revision of umayl/isn']);

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });

// A document of umayl/isn at the same revision as the reader, for checking the
// links into it: from ISN_README (README.md only), from a local checkout with
// git, or from GitHub.
async function atRev(file) {
  if (file === 'README.md' && process.env.ISN_README) return { text: readFileSync(process.env.ISN_README, 'utf8'), from: process.env.ISN_README };
  const repo = resolve(process.env.ISN_REPO ?? join(ROOT, '..', 'isn'));
  try {
    return { text: git(repo, 'show', `${rev}:${file}`), from: `${repo} at ${rev.slice(0, 7)}` };
  } catch { /* no local checkout with that revision */ }
  const url = `https://raw.githubusercontent.com/umayl/isn/${rev}/${file}`;
  try {
    const res = await fetch(url);
    if (res.ok) return { text: await res.text(), from: url };
  } catch { /* offline */ }
  stop(`${file} of umayl/isn`, [`not found at ${rev.slice(0, 7)} in ${repo} (ISN_REPO), ISN_README or on GitHub`]);
}

const README = `${GITHUB}/isn/blob/main/README.md`;
const ROADMAP = `${GITHUB}/isn/blob/main/ROADMAP.md`;
const spec = await atRev('README.md');
const docs = [
  { name: 'README.md', url: README, anchors: githubAnchors(spec.text) },
  { name: 'ROADMAP.md', url: ROADMAP, anchors: githubAnchors((await atRev('ROADMAP.md')).text) },
];
log(`Links into umayl/isn are checked against README.md and ROADMAP.md from ${spec.from}.`);
const unknown = Object.entries(examples).filter(([, ex]) => ex.readme && !docs[0].anchors.has(ex.readme));
if (unknown.length) stop('Samples that name a section the README does not have', unknown.map(([id, ex]) => `${id}: #${ex.readme}`));

// A reader built in a checkout of umayl/isn should be built from the pinned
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
const { verified: v, problems: wrong, warnings } = await verify(reader, Object.fromEntries(Object.entries(examples).map(([id, ex]) => [id, { ...ex, id }])), { bin, workDir: join(ROOT, '.cache', 'check') });
reader.save();
for (const w of warnings) log(`reader: ${w}`);
if (wrong.length) stop('Samples that disagree with the reference reader', wrong);

// 2. Every coordinate on every slider, read ahead of time.
const a = {};
await Promise.all(Object.entries(v).filter(([, ex]) => ex.axis && !ex.sameAs).map(async ([id, ex]) => { a[id] = await analyse(reader, ex); }));
reader.save();

const hl = await createHighlighter();
if (hl.provisional) log('grammar/isn.tmLanguage.json is missing: samples are not highlighted (npm run sync-grammar).');

const ctx = {
  hl, v, a, base, rev,
  fmt: fmtNumber,
  spec: README,
  readme: (anchor) => `${README}#${anchor}`,
  jsonDoc: `${GITHUB}/isn/blob/main/docs/json.md`,
  roadmap: ROADMAP,
  statusTable,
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
const faces = [font, ...await buildEditorialFonts(fontPages, fontDir)]
  .map((face) => ({ ...face, filename: named(face.name, face.data) }));
const css = [
  ...faces.map((face) => face.css.replace('{{font}}', face.filename)),
  readFileSync(join(ROOT, 'src/css/site.css'), 'utf8'),
].join('\n');
const js = readFileSync(join(ROOT, 'src/js/site.js'), 'utf8');
const assets = { font: `assets/${faces[0].filename}`, css: `assets/${named('site.css', css)}`, js: `assets/${named('site.js', js)}` };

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

// Read by Cloudflare when the assets are deployed, and not served itself.
// Inline style attributes carry positions on the timelines; the JSON blocks
// that hold the slider frames are data and never run.
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "style-src-attr 'unsafe-inline'",
  "img-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');
write('_headers', `${base}assets/*
  Cache-Control: public, max-age=31536000, immutable

${base}*
  Content-Security-Policy: ${CSP}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);

// 5. Check what was written.
const { problems, pages: built } = checkSite(DIST, { base, docs });
const pageWeights = weights(DIST, built);
for (const w of pageWeights) {
  if (w.total > PAGE_BUDGET) problems.push(`${w.page}: a first visit downloads ${(w.total / 1024).toFixed(1)} kB, over the budget of ${PAGE_BUDGET / 1024} kB`);
}
if (problems.length) stop('Problems in the built site', problems);

const kb = (n) => `${(n / 1024).toFixed(1)} kB`.padStart(9);
log(`\n${'page'.padEnd(24)}${'html'.padStart(9)}${'css+js'.padStart(9)}${'font'.padStart(9)}${'total'.padStart(9)}  (gzip; font as woff2; budget ${PAGE_BUDGET / 1024} kB)`);
for (const w of pageWeights) log(`${w.page.padEnd(24)}${kb(w.html)}${kb(w.assets)}${kb(w.fonts)}${kb(w.total)}`);
const s = reader.stats;
log(`\n${Object.keys(v).length} samples verified with the reader at ${rev.slice(0, 7)}; ${s.requests} readings (${s.spawned} run, ${s.cached} cached).`);
const grammarRev = existsSync(join(ROOT, 'grammar', 'SOURCE')) ? readFileSync(join(ROOT, 'grammar', 'SOURCE'), 'utf8').match(/\b[0-9a-f]{40}\b/)?.[0] : null;
log(`${font.count} characters in the notation face. ${hl.provisional ? 'No highlighting.' : `Highlighted with the vscode-isn grammar ${grammarRev ? `at ${grammarRev.slice(0, 7)}` : 'from an unrecorded commit'}.`}`);
log(`Built ${built.size} pages into dist/ in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
