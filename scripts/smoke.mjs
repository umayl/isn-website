// Serves the built site the way Cloudflare will and checks that it works.
//
//   npm test                          (builds, then runs this)
//   node scripts/smoke.mjs            (after node build.mjs)
//   BROWSER=chrome node scripts/smoke.mjs
//
// Over plain HTTP: every page in dist/ answers 200, every file a page or the
// stylesheet refers to answers 200, a folder without its slash redirects, the
// headers from dist/_headers are sent, and a missing path answers 404 with the
// 404 page. Text is sent gzipped, as Cloudflare sends it. Then in a real
// browser: nothing logs an error or breaks the
// Content-Security-Policy, the site's faces load, and every slider changes
// its reading using the keyboard.
//
// The server stands in for Cloudflare's static assets with
// html_handling "auto-trailing-slash" and not_found_handling "404-page".
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { walk } from '../src/lib/checks.mjs';
import { FACE, TEXT_FACES } from '../src/lib/fonts.mjs';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml' };
const MISSING = ['/no-such-page', '/learn/no-such-page/', '/assets/no-such-file.css'];

if (!existsSync(join(DIST, '404.html'))) {
  console.error('dist/ has no 404.html: run node build.mjs first.');
  process.exit(1);
}

function rules() {
  const out = [];
  let rule = null;
  for (const line of readFileSync(join(DIST, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const at = line.indexOf(':');
      rule.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
    } else {
      rule = { re: new RegExp(`^${line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`), headers: [] };
      out.push(rule);
    }
  }
  return out;
}

function serve() {
  const headerRules = rules();
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(DIST, path));
    let status = 200;
    if (!file.startsWith(DIST) || path.endsWith('/_headers')) file = null;
    else if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(307, { Location: `${path}/` }).end(); return; }
      file = join(file, 'index.html');
    }
    if (!file || !existsSync(file)) { file = join(DIST, '404.html'); status = 404; }
    for (const r of headerRules) if (r.re.test(path)) for (const [k, v] of r.headers) res.setHeader(k, v);
    // Cloudflare compresses text on the way out; so does this.
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    let body = readFileSync(file);
    if (/^(text|application\/xml|image\/svg)/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      body = gzipSync(body);
      res.setHeader('Content-Encoding', 'gzip');
    }
    res.writeHead(status, { 'Content-Type': type });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Every page in dist/, by the path it is served at. 404.html is only served
// for missing paths.
const files = walk(DIST).map((f) => relative(DIST, f).split(sep).join('/'));
const pages = files.filter((f) => f.endsWith('.html') && f !== '404.html')
  .map((f) => `/${f.replace(/(^|\/)index\.html$/, '$1')}`).sort();
const notFound = readFileSync(join(DIST, '404.html'), 'utf8');

const server = await serve();
const origin = `http://127.0.0.1:${server.address().port}`;
const problems = [];
const get = (path) => fetch(origin + path, { redirect: 'manual' });

// 1. Plain HTTP.
const assets = new Set();
for (const path of pages) {
  const res = await get(path);
  const html = await res.text();
  if (res.status !== 200) problems.push(`${path}: status ${res.status}, expected 200`);
  if (!res.headers.get('content-security-policy')) problems.push(`${path}: no Content-Security-Policy header`);
  for (const m of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)"/g)) if (!m[1].endsWith('/')) assets.add(m[1]);
}
for (const css of files.filter((f) => f.endsWith('.css'))) {
  for (const m of readFileSync(join(DIST, css), 'utf8').matchAll(/url\(\s*["']?([^"')]+)/g)) {
    if (!m[1].startsWith('data:')) assets.add(new URL(m[1], `${origin}/${css}`).pathname);
  }
}
for (const path of assets) {
  const res = await get(path);
  await res.arrayBuffer();
  if (res.status !== 200) problems.push(`${path}: status ${res.status}, expected 200`);
  else if (path.startsWith('/assets/') && !/immutable/.test(res.headers.get('cache-control') ?? '')) problems.push(`${path}: not cached as immutable`);
}
for (const path of MISSING) {
  const res = await get(path);
  const body = await res.text();
  if (res.status !== 404) problems.push(`${path}: status ${res.status}, expected 404`);
  if (body !== notFound) problems.push(`${path}: the body is not the 404 page`);
}
for (const path of pages.filter((p) => p !== '/')) {
  const res = await get(path.replace(/\/$/, ''));
  await res.arrayBuffer();
  if (res.status !== 307 || res.headers.get('location') !== path) problems.push(`${path.replace(/\/$/, '')}: expected a redirect to ${path}, got ${res.status} ${res.headers.get('location') ?? ''}`);
}
const hidden = await get('/_headers');
await hidden.arrayBuffer();
if (hidden.status !== 404) problems.push(`/_headers: status ${hidden.status}, expected 404`);

// 2. In a browser.
const channel = process.env.BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome');
// DevTools' "Slow 4G" preset: 150 ms round trip × 3.75, 1.6 Mbit/s down and
// 750 kbit/s up, each × 0.9.
const SLOW_4G = { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1e6 / 8) * 0.9, uploadThroughput: (750 * 1e3 / 8) * 0.9 };
const LCP_MAX = 2500, CLS_MAX = 0.1;
const VIEWPORTS = [[390, 844], [1440, 900]];
const vitals = [];
let sliders = 0;
const browser = await chromium.launch({ channel });
try {
  for (const path of [...pages, MISSING[0]]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => errors.push(`${r.url()} failed: ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() !== 'document') errors.push(`${r.url()} answered ${r.status()}`); });
    const res = await page.goto(origin + path, { waitUntil: 'networkidle' });
    const want = MISSING.includes(path) ? 404 : 200;
    if (res.status() !== want) problems.push(`${path}: status ${res.status()}, expected ${want}`);
    if (!(await page.locator('h1').count())) problems.push(`${path}: no h1`);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts]
      .filter((face) => face.status === 'loaded').map((face) => face.family.replaceAll('"', '')));
    for (const family of TEXT_FACES.map((f) => f.family)) {
      if (!loaded.includes(family)) problems.push(`${path}: ${family} did not load`);
    }
    if (await page.locator('code, pre').count()) {
      const face = await page.evaluate((family) => ({
        loaded: document.fonts.check(`16px "${family}"`, '⇒ₜ'),
        used: getComputedStyle(document.querySelector('code, pre')).fontFamily.includes(family),
      }), FACE.family);
      if (!face.loaded) problems.push(`${path}: the notation face did not load`);
      if (!face.used) problems.push(`${path}: code is not set in the notation face`);
    }

    for (const fig of await page.locator('[data-instrument]').all()) {
      const id = await fig.getAttribute('id');
      const input = fig.locator('.scrub input');
      if (!(await input.isVisible())) { problems.push(`${path}#${id}: the slider is hidden`); continue; }
      const before = { text: await fig.locator('.readout').innerText(), x: await fig.evaluate((e) => e.style.getPropertyValue('--x')) };
      await input.focus();
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
      if (!(await input.evaluate((e) => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none'))) {
        problems.push(`${path}#${id}: the slider has no visible keyboard focus`);
      }
      await page.keyboard.press('End');
      const after = { text: await fig.locator('.readout').innerText(), x: await fig.evaluate((e) => e.style.getPropertyValue('--x')) };
      if (before.text === after.text) problems.push(`${path}#${id}: the reading did not change when t moved`);
      if (before.x === after.x) problems.push(`${path}#${id}: the cursor did not move`);
      if (!(await input.getAttribute('aria-valuetext'))?.startsWith('t = ')) problems.push(`${path}#${id}: no aria-valuetext`);
      sliders++;
    }
    for (const e of errors) problems.push(`${path}: ${e}`);
    await page.close();
  }

  // 3. Core Web Vitals, on every page from a cold cache over DevTools' Slow
  // 4G: the gate for speed. Weight is only reported by the build.
  const measure = async (path, vw, vh) => {
    const context = await browser.newContext({ viewport: { width: vw, height: vh } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
    await page.addInitScript(() => {
      window.__cwv = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cwv.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      // CLS is the largest session window: shifts less than 1 s apart, at
      // most 5 s long, not caused by input.
      let win = 0, first = 0, last = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (e.hadRecentInput) continue;
          if (win && e.startTime - last < 1000 && e.startTime - first < 5000) win += e.value;
          else { win = e.value; first = e.startTime; }
          last = e.startTime;
          window.__cwv.cls = Math.max(window.__cwv.cls, win);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(origin + path, { waitUntil: 'load', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => window.__cwv);
    await context.close();
    return m;
  };
  // One cold load is noisy on a busy machine: a page over either limit is
  // loaded twice more and judged on the median of the three.
  for (const [vw, vh] of VIEWPORTS) {
    for (const path of pages) {
      let m = await measure(path, vw, vh);
      if (m.lcp > LCP_MAX || m.cls > CLS_MAX) {
        const runs = [m, await measure(path, vw, vh), await measure(path, vw, vh)];
        const mid = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[1];
        m = { lcp: mid('lcp'), cls: mid('cls') };
      }
      vitals.push({ path, viewport: `${vw}×${vh}`, ...m });
      if (m.lcp > LCP_MAX) problems.push(`${path} at ${vw}×${vh}: LCP ${(m.lcp / 1000).toFixed(2)} s on Slow 4G, over ${LCP_MAX / 1000} s`);
      if (m.cls > CLS_MAX) problems.push(`${path} at ${vw}×${vh}: CLS ${m.cls.toFixed(3)}, over ${CLS_MAX}`);
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\nCore Web Vitals, Slow 4G, cold cache (LCP ≤ ${LCP_MAX / 1000} s, CLS ≤ ${CLS_MAX}):`);
for (const m of vitals) console.log(`  ${m.path.padEnd(14)}${m.viewport.padEnd(11)}LCP ${(m.lcp / 1000).toFixed(2)} s   CLS ${m.cls.toFixed(3)}`);
if (problems.length) {
  console.error(`Smoke test failed:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`Smoke test passed: ${pages.length} pages (${pages.join(', ')}), ${assets.size} assets, ${MISSING.length} missing paths answered with the 404 page; in ${channel}, ${sliders} sliders moved.`);
