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
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml' };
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
      if (line.trim().startsWith('! ')) { rule.detach.push(line.trim().slice(2).trim()); continue; }
      const at = line.indexOf(':');
      rule.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
    } else {
      rule = { pattern: line.trim(), re: new RegExp(`^${line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`), headers: [], detach: [] };
      out.push(rule);
    }
  }
  // As Cloudflare does: rules run in byte order of their pattern, detaching
  // before assigning, and a header set twice is joined with a comma.
  return out.sort((a, b) => Buffer.compare(Buffer.from(a.pattern), Buffer.from(b.pattern)));
}

function headersFor(headerRules, path) {
  const h = new Map();
  for (const r of headerRules) {
    if (!r.re.test(path)) continue;
    for (const k of r.detach) h.delete(k.toLowerCase());
    for (const [k, v] of r.headers) {
      const key = k.toLowerCase();
      h.set(key, h.has(key) ? `${h.get(key)}, ${v}` : v);
    }
  }
  return h;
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
    for (const [k, v] of headersFor(headerRules, path)) res.setHeader(k, v);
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
const ico = readFileSync(join(DIST, 'favicon.ico'));
const iconSizes = [];
if (ico.length >= 6 && ico.readUInt16LE(0) === 0 && ico.readUInt16LE(2) === 1) {
  const count = ico.readUInt16LE(4);
  for (let i = 0; i < count && 6 + (i + 1) * 16 <= ico.length; i++) {
    const offset = 6 + i * 16;
    const size = ico.readUInt32LE(offset + 8), start = ico.readUInt32LE(offset + 12);
    if (size && start >= 6 + count * 16 && start + size <= ico.length) iconSizes.push(`${ico[offset] || 256}x${ico[offset + 1] || 256}`);
  }
}
for (const size of ['16x16', '32x32']) if (!iconSizes.includes(size)) problems.push(`favicon.ico: missing valid ${size} image`);
const assets = new Set();
for (const path of pages) {
  const res = await get(path);
  const html = await res.text();
  if (res.status !== 200) problems.push(`${path}: status ${res.status}, expected 200`);
  if (!res.headers.get('content-security-policy')) problems.push(`${path}: no Content-Security-Policy header`);
  // Without no-transform, Cloudflare injects its analytics beacon, which the CSP blocks.
  const cache = res.headers.get('cache-control') ?? '';
  if (!/\bno-transform\b/.test(cache) || (cache.match(/max-age=/g) ?? []).length !== 1) problems.push(`${path}: Cache-Control is "${cache}", expected one max-age and no-transform`);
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
  else if (path.startsWith('/assets/') && (!/immutable/.test(res.headers.get('cache-control') ?? '') || /max-age=0/.test(res.headers.get('cache-control') ?? ''))) problems.push(`${path}: not cached as immutable`);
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
  const iconPage = await browser.newPage();
  await iconPage.goto(origin);
  try {
    // The site is light-only, independently of the browser's color scheme.
    for (const scheme of ['light', 'dark']) {
      await iconPage.emulateMedia({ colorScheme: scheme });
      for (const size of [16, 32]) {
        const difference = await iconPage.evaluate(async (size) => {
          async function pixels(url) {
            const image = new Image();
            image.src = url;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = size;
            const context = canvas.getContext('2d');
            context.drawImage(image, 0, 0, size, size);
            return context.getImageData(0, 0, size, size).data;
          }
          const svg = await pixels('/favicon.svg'), fallback = await pixels('/favicon.ico');
          return svg.reduce((sum, value, i) => sum + Math.abs(value - fallback[i]), 0) / svg.length;
        }, size);
        if (difference > 5) problems.push(`favicon.ico: differs from favicon.svg at ${size}px in ${scheme} mode (mean channel error ${difference.toFixed(2)})`);
      }
    }
    const themePage = await browser.newPage();
    const themed = await themePage.evaluate(async (text) => {
      const svg = document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);
      for (const [name, value] of Object.entries({
        '--isn-icon-surface': '#112233', '--isn-icon-ink': '#445566',
        '--isn-icon-current-wash': '#778899', '--isn-icon-current': '#aabbcc',
      })) svg.style.setProperty(name, value);
      document.body.append(svg);
      const [axis, scope, cursor, marker] = svg.querySelectorAll('path');
      const colors = [getComputedStyle(svg.querySelector('rect')).fill, getComputedStyle(axis).stroke,
        getComputedStyle(scope).fill, getComputedStyle(scope).stroke,
        getComputedStyle(cursor).stroke, getComputedStyle(marker).fill];
      const image = new Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const sample = (x, y) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3).join(',');
      const samples = [[4, 4], [6, 22], [10, 10], [20, 22]].map(([x, y]) => sample(x, y));
      svg.remove();
      return { colors, samples };
    }, readFileSync(join(DIST, 'favicon.svg'), 'utf8'));
    await themePage.close();
    const expected = ['rgb(17, 34, 51)', 'rgb(68, 85, 102)', 'rgb(119, 136, 153)',
      'rgb(170, 187, 204)', 'rgb(170, 187, 204)', 'rgb(170, 187, 204)'];
    if (themed.colors.some((color, i) => color !== expected[i]) ||
        themed.samples.join('|') !== '17,34,51|68,85,102|119,136,153|170,187,204') {
      problems.push('favicon.svg: theme colors do not apply to the expected shapes');
    }
  } catch (error) {
    problems.push(`favicon: rendering or theme check failed: ${error.message}`);
  }
  await iconPage.close();
  for (const path of [...pages, MISSING[0]]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => {
      const error = r.failure()?.errorText;
      // Browsers may stop fetching media after reading its metadata; HTTP availability is checked above.
      if (r.resourceType() === 'media' && error === 'net::ERR_ABORTED') return;
      errors.push(`${r.url()} failed: ${error}`);
    });
    page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() !== 'document') errors.push(`${r.url()} answered ${r.status()}`); });
    const res = await page.goto(origin + path, { waitUntil: 'networkidle' });
    const want = MISSING.includes(path) ? 404 : 200;
    if (res.status() !== want) problems.push(`${path}: status ${res.status()}, expected ${want}`);
    if (!(await page.locator('h1').count())) problems.push(`${path}: no h1`);
    const appearance = [];
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      appearance.push(await page.evaluate(() => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        background: getComputedStyle(document.documentElement).backgroundColor,
        foreground: getComputedStyle(document.body).color,
      })));
    }
    if (appearance.some((a) => a.scheme !== 'light') ||
        appearance[0].background !== appearance[1].background ||
        appearance[0].foreground !== appearance[1].foreground) {
      problems.push(`${path}: site appearance changes with the system color scheme`);
    }
    await page.emulateMedia({ colorScheme: 'light' });
    const byline = await page.locator('.footer-name').innerText();
    if (!byline.includes('Written by Oladapo Oyelaja — “umayl”')) problems.push(`${path}: the lowercase-handle byline is missing`);
    const fileViews = await page.locator('a[href^="https://github.com/"]').evaluateAll((links) => links
      .map((link) => link.href)
      .filter((href) => /^https:\/\/github\.com\/[^/?#]+\/[^/?#]+\/(?:blob|tree)\//i.test(href)));
    for (const href of fileViews) problems.push(`${path}: user-facing GitHub link targets a file view: ${href}`);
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

    if (path === '/study/') {
      const first = await page.locator('#reading').innerText();
      for (const want of ['0.30625', 'line 7', 'bounce(2ₜ, 2.45, 2.25ₜ)', '[2ₜ ⇒ 2.5ₜ]']) {
        if (!first.includes(want)) problems.push(`/study/: the first reading does not show ${want}`);
      }
      await page.locator('#next').click();
      if (!(await page.locator('#reading').innerText()).includes('no value')) problems.push('/study/: scene 2 does not show the gap in seen');
      await page.locator('#fork').click();
      if (!(await page.locator('.study-sheet[data-sheet="ballFork"]').isVisible())) problems.push('/study/: the fork did not open the edited sheet');
      if (await page.locator('#trail-list li').count() < 3) problems.push('/study/: the trail did not record the visitor’s steps');
    }

    if (path === '/ecosystem/') {
      await page.locator('.menu-toggle').click();
      const menuLink = page.locator('.menu-panel a').nth(2);
      await menuLink.hover();
      const menuFit = await menuLink.evaluate((link) => {
        const row = link.closest('li').getBoundingClientRect();
        const anchor = link.getBoundingClientRect();
        return { row: row.width, anchor: anchor.width, background: getComputedStyle(link).backgroundColor };
      });
      if (Math.abs(menuFit.row - menuFit.anchor) > 1 || menuFit.background === 'rgba(0, 0, 0, 0)') {
        problems.push('/ecosystem/: hovered menu fill does not cover the full row');
      }
    }

    if (path === '/learn/') {
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 });
        const overflowing = await page.locator('.pull code').evaluateAll((codes) => codes
          .filter((code) => code.scrollWidth > code.clientWidth + 1)
          .map((code) => code.textContent));
        if (overflowing.length) problems.push(`/learn/ at ${width}px: pull notation overflows: ${overflowing.join('; ')}`);
      }
      await page.setViewportSize({ width: 1280, height: 900 });
      const row = page.locator('table.readings tbody tr').filter({ hasText: '2.999' });
      if (!(await row.innerText()).includes('≈1.0946e-7')) problems.push('/learn/: the long exact reading has no compact approximation');
      const exact = row.locator('details.exact-value');
      const summary = exact.locator('summary');
      await summary.scrollIntoViewIfNeeded();
      await summary.click();
      if (!(await exact.evaluate((el) => el.open)) || !(await exact.locator('code').innerText()).includes('8967/81920000000')) {
        problems.push('/learn/: the exact rational is not available from the reading disclosure');
      }
      const continuation = await page.locator('#signal').evaluate((fig) => {
        const run = fig.querySelector('.open-start.open-end');
        const legend = fig.querySelector('.key-open');
        if (!run || !legend) return null;
        const narrow = document.createElement('i');
        narrow.className = 'bar open-start open-end';
        narrow.style.width = '6px';
        fig.querySelector('.track').append(narrow);
        const result = {
          mask: getComputedStyle(run).maskImage,
          left: getComputedStyle(run, '::before').borderInlineStartStyle,
          right: getComputedStyle(run, '::after').borderInlineEndStyle,
          narrowWidth: narrow.offsetWidth,
          narrowLeft: getComputedStyle(narrow, '::before').borderInlineStartStyle,
          narrowRight: getComputedStyle(narrow, '::after').borderInlineEndStyle,
          legendImage: getComputedStyle(legend).backgroundImage,
          legendLeft: getComputedStyle(legend).borderInlineStartStyle,
          legendRight: getComputedStyle(legend).borderInlineEndStyle,
        };
        narrow.remove();
        return result;
      });
      if (!continuation || continuation.mask !== 'none' || continuation.left !== 'dotted' ||
          continuation.right !== 'dotted' || continuation.narrowWidth !== 6 ||
          continuation.narrowLeft !== 'dotted' || continuation.narrowRight !== 'dotted' ||
          continuation.legendImage !== 'none' || continuation.legendLeft !== 'dotted' ||
          continuation.legendRight !== 'dotted') {
        problems.push(`/learn/#signal: continuation marks or their legend are missing or faded: ${JSON.stringify(continuation)}`);
      }
    }

    if (path === '/roadmap/') {
      await page.locator('#tiers-chapter .chapter-note summary').click();
      const chapter = page.locator('#tiers-chapter');
      const copy = await chapter.innerText();
      const explanation = await chapter.locator('.chapter-note p').innerText();
      const required = [
        '[a ⇒ b] marks a closed span',
        '[a ⇒] has an omitted end of ∞ₜ, clipped by any parent',
        '[⇒] covers the parent, or the whole axis at top level',
        'schematic shapes, not complete executable ISN entries',
        'Here they label project status only',
      ];
      if (!copy.includes('not ISN time operators')) problems.push('/roadmap/: status must not be described as ISN time operators');
      for (const text of required) {
        if (!explanation.includes(text)) problems.push(`/roadmap/: status-shape explanation is missing "${text}"`);
      }
      const block = page.locator('.tier-group[data-tier="horizon"] .bracket-label').first();
      const brackets = await block.evaluate((el) => ({
        before: getComputedStyle(el, '::before').content,
        after: getComputedStyle(el, '::after').content,
      }));
      if (!brackets.before.includes('[⇒') || !brackets.after.includes(']')) {
        problems.push('/roadmap/: Horizon item titles are not bracketed consistently');
      }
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
      const linked = await fig.evaluate((el) => {
        const frames = JSON.parse(el.querySelector('script[data-frames]').textContent).frames;
        const frame = frames[Number(el.querySelector('.scrub input').value)];
        const sorted = (items) => [...new Set(items)].sort((a, b) => a - b);
        const contains = (seg) => {
          const left = parseFloat(seg.style.left) / 100;
          if (seg.classList.contains('point')) return Math.abs(frame.x - left) <= 0.001;
          const width = parseFloat(seg.style.width) / 100;
          return frame.x >= left - 0.001 && frame.x <= left + width + 0.001;
        };
        const segmentKey = (seg) => `${seg.dataset.entry}:${seg.style.left}:${seg.style.width}`;
        const expectedSegments = [...el.querySelectorAll('.keys .seg[data-entry]')]
          .filter((seg) => frame.e.includes(Number(seg.dataset.entry)) && contains(seg))
          .map(segmentKey).sort();
        const refs = [...el.querySelectorAll('.source-ref')].map((button) => {
          const target = document.getElementById(button.getAttribute('aria-controls'));
          return { target: !!target, won: !!target?.classList.contains('is-won') };
        });
        return {
          expectedWinners: sorted(frame.won),
          winners: sorted([...el.querySelectorAll('.code .ln.is-won')].map((line) => Number(line.dataset.line))),
          expectedEntries: sorted(frame.e),
          scopes: sorted([...el.querySelectorAll('.scopes .row.is-active')].map((row) => Number(row.dataset.entry))),
          segments: sorted([...el.querySelectorAll('.keys .seg.is-active')].map((seg) => Number(seg.dataset.entry))),
          expectedSegments,
          actualSegments: [...el.querySelectorAll('.keys .seg.is-active')].map(segmentKey).sort(),
          refs,
        };
      });
      if (JSON.stringify(linked.expectedWinners) !== JSON.stringify(linked.winners)) problems.push(`${path}#${id}: highlighted source lines differ from the selected reader frame`);
      if (JSON.stringify(linked.expectedEntries) !== JSON.stringify(linked.scopes)) problems.push(`${path}#${id}: active scopes differ from the selected reader frame`);
      if (JSON.stringify(linked.expectedEntries) !== JSON.stringify(linked.segments)) problems.push(`${path}#${id}: active reading segments differ from the selected reader frame`);
      if (JSON.stringify(linked.expectedSegments) !== JSON.stringify(linked.actualSegments)) problems.push(`${path}#${id}: highlighted key segments do not match the exact selected coordinate`);
      if (linked.refs.some((ref) => !ref.target || !ref.won)) problems.push(`${path}#${id}: a source reference does not point to a winning code line`);
      const source = fig.locator('.source-ref').first();
      if (await source.count()) {
        const targetId = await source.getAttribute('aria-controls');
        await source.click();
        if (await page.evaluate(() => document.activeElement.id) !== targetId) problems.push(`${path}#${id}: activating a source reference did not focus its code line`);
      }
      if (path === '/learn/' && id === 'signal') {
        await input.focus();
        await page.keyboard.press('Home');
        const first = await fig.evaluate((el) => ({
          t: JSON.parse(el.querySelector('script[data-frames]').textContent).frames[Number(el.querySelector('.scrub input').value)].t,
          text: el.querySelector('.readout').innerText,
          valueText: el.querySelector('.scrub input').getAttribute('aria-valuetext'),
          ticks: [...el.querySelectorAll('.axis-labels span')].map((span) => span.textContent),
        }));
        if (first.t !== '−2' || !first.text.includes('0') || !first.valueText.includes('t = −2')) problems.push(`${path}#signal: Home did not read the precomputed -2 endpoint`);
        if (!first.ticks.includes('−2') || !first.ticks.includes('7')) problems.push(`${path}#signal: displayed axis endpoints do not match its sampled range`);
        if (!(await page.locator('.range-note').innerText()).includes('not a boundary in ISN')) problems.push(`${path}#signal: the finite displayed range is not explained`);
        const point = await fig.evaluate((el) => JSON.parse(el.querySelector('script[data-frames]').textContent).frames.findIndex((frame) => frame.t === '4.5'));
        for (let i = 0; i < point; i++) await page.keyboard.press('ArrowRight');
        const selected = await fig.evaluate((el) => ({
          t: el.querySelector('.scrub input').getAttribute('aria-valuetext'),
          active: el.querySelectorAll('.keys .seg.is-active').length,
        }));
        if (!selected.t.includes('t = 4.5') || selected.active !== 1) problems.push(`${path}#signal: the selected segment does not follow t = 4.5 exactly`);
      }
      sliders++;
    }
    for (const e of errors) problems.push(`${path}: ${e}`);
    await page.close();
  }

  // Playback cadence, linked-source animation, pointer dragging and touch
  // input use the same precomputed frames as the keyboard slider.
  const interactionContext = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'no-preference',
  });
  const interactionPage = await interactionContext.newPage();
  await interactionPage.goto(origin + '/', { waitUntil: 'networkidle' });
  await interactionPage.evaluate(() => document.fonts.ready);
  const playbackInput = interactionPage.locator('#ball .scrub input');
  const playButton = interactionPage.locator('#ball [data-play]');
  const idleStart = await playbackInput.inputValue();
  await interactionPage.waitForTimeout(500);
  if (await playbackInput.inputValue() !== idleStart ||
      await playButton.getAttribute('aria-pressed') !== 'false' ||
      await playButton.innerText() !== 'Play t') {
    problems.push('/#ball: the example changed without user input');
  }
  const explorerPage = await interactionContext.newPage();
  await explorerPage.goto(origin + '/', { waitUntil: 'networkidle' });
  const explorer = explorerPage.locator('#ball');
  const initialT = await explorer.locator('.scrub input').inputValue();
  const line = (n) => explorer.locator(`.code .ln[data-line="${n}"]`);
  await line(10).hover();
  if (!(await explorer.locator('[data-source-hint]').innerText()).includes('Supplies velocity at t = 2.') ||
      !(await explorer.locator('.scopes .row[data-entry="2"]').evaluate((el) => el.classList.contains('is-inspecting'))) ||
      await explorer.locator('.scrub input').inputValue() !== initialT) {
    problems.push('/#ball: hovering a source line did not show its actual scope and reading without moving t');
  }
  await line(6).hover();
  if (!(await explorer.locator('[data-source-hint]').innerText()).includes('Not listed as a direct source of a displayed value at t = 2.')) {
    problems.push('/#ball: the source hint overstates what the displayed attribution shows');
  }
  await line(7).click();
  await line(10).click({ modifiers: ['Shift'] });
  const chosen = await explorer.locator('.code .ln[aria-checked="true"]').evaluateAll((els) => els.map((el) => Number(el.dataset.line)));
  if (chosen.join(',') !== '7,8,9,10' || await explorer.locator('.scrub input').inputValue() !== initialT) {
    problems.push('/#ball: selecting a range changed t or selected the wrong source lines');
  }
  await explorerPage.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('clipboard denied'); } } });
  });
  await explorer.locator('[data-source-copy]').click();
  const manual = explorer.locator('[data-source-fallback] textarea');
  if (!(await manual.isVisible()) || !(await manual.inputValue()).includes('mass: empty,')) {
    problems.push('/#ball: clipboard failure did not offer the selected source for manual copying');
  }
  await explorer.locator('[data-source-clear]').click();
  await line(2).focus();
  await explorerPage.keyboard.press('Space');
  await explorerPage.keyboard.press('Shift+ArrowDown');
  if (await line(2).getAttribute('aria-checked') !== 'true' || await line(3).getAttribute('aria-checked') !== 'true' ||
      await line(3).evaluate((el) => el !== document.activeElement)) {
    problems.push('/#ball: keyboard selection or range navigation failed');
  }
  if (await explorer.locator('pre.code').evaluate((el) => getComputedStyle(el).userSelect) !== 'none') {
    problems.push('/#ball: the interactive source permits native text selection');
  }
  await explorerPage.close();
  const noScriptContext = await browser.newContext({ javaScriptEnabled: false });
  const noScriptPage = await noScriptContext.newPage();
  await noScriptPage.goto(origin + '/');
  if (await noScriptPage.locator('#ball pre.code').evaluate((el) => getComputedStyle(el).userSelect) === 'none' ||
      await noScriptPage.locator('#ball [data-source-explorer]').isVisible()) {
    problems.push('/#ball: the no-script source is not normally selectable');
  }
  await noScriptContext.close();
  const historyPage = await interactionContext.newPage();
  await historyPage.goto(origin + '/', { waitUntil: 'networkidle' });
  await historyPage.evaluate(() => history.replaceState({ ...history.state, 't:ball': 25 }, ''));
  await historyPage.reload({ waitUntil: 'networkidle' });
  const historyInput = historyPage.locator('#ball .scrub input');
  if (!(await historyInput.getAttribute('aria-valuetext'))?.startsWith('t = 1.5:')) {
    problems.push('/#ball: a legacy saved index restored the wrong coordinate');
  }
  await historyInput.focus();
  await historyPage.keyboard.press('ArrowRight');
  if (await historyPage.evaluate(() => history.state['t:ball']) !== '1.525') {
    problems.push('/#ball: the updated coordinate was not stored in history');
  }
  await historyPage.reload({ waitUntil: 'networkidle' });
  if (!(await historyInput.getAttribute('aria-valuetext'))?.startsWith('t = 1.525:')) {
    problems.push('/#ball: the saved coordinate did not survive reload');
  }
  await historyPage.close();
  await playButton.click();
  if (await playButton.getAttribute('aria-pressed') !== 'true' || await playButton.innerText() !== 'Pause t') {
    problems.push('/#ball: pointer playback did not display its playing state');
  }
  try {
    await interactionPage.waitForFunction((initial) => document.querySelector('#ball .scrub input').value !== initial, idleStart, { timeout: 2000 });
  } catch {
    problems.push('/#ball: pointer playback did not advance while the pointer remained over the control');
  }
  await playButton.click();
  const pausedAt = await playbackInput.inputValue();
  await interactionPage.waitForTimeout(200);
  if (await playButton.getAttribute('aria-pressed') !== 'false' || await playButton.innerText() !== 'Play t' ||
      await playbackInput.inputValue() !== pausedAt) {
    problems.push('/#ball: pointer pause did not stop playback');
  }
  const playStart = await interactionPage.evaluate(() => {
    const fig = document.querySelector('#ball');
    const input = fig.querySelector('.scrub input');
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    const start = frames.findIndex((f) => f.t === '1.9');
    window.__playbackSamples = [];
    fig.addEventListener('input', (event) => {
      if (event.target !== fig) return;
      const index = Number(input.value);
      const frame = frames[index];
      const paths = [...fig.querySelectorAll('svg.leaders path')];
      const rows = [...fig.querySelector('.readout dl').children].map((row) => [
        row.querySelector('dt')?.textContent ?? '',
        row.querySelector('dd code')?.textContent ?? '',
        row.querySelector('dd .source-ref, dd > small')?.textContent ?? '',
      ]);
      window.__playbackSamples.push({
        at: performance.now(),
        t: frame.t,
        reading: fig.querySelector('.readout').innerText,
        aria: input.getAttribute('aria-valuetext'),
        rows,
        expectedRows: frame.rows.map((row) => [row.k ?? (frame.gap ? 'reading' : 'value'), row.v, row.l ?? '']),
        drawsLeader: paths.some((path) => path.getAnimations().some((animation) =>
          animation.effect.getKeyframes().some((keyframe) => keyframe.strokeDashoffset !== undefined))),
      });
    });
    input.value = String(start);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return start;
  });
  if (playStart < 0) problems.push('/#ball: playback test could not find t = 1.9');
  const screenFrames = [];
  const pageTimeOrigin = await interactionPage.evaluate(() => performance.timeOrigin);
  const screencast = await interactionContext.newCDPSession(interactionPage);
  screencast.on('Page.screencastFrame', ({ metadata, sessionId }) => {
    if (Number.isFinite(metadata.timestamp)) {
      screenFrames.push({ at: metadata.timestamp * 1000, receivedAt: performance.timeOrigin + performance.now() });
    }
    screencast.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await screencast.send('Page.startScreencast', {
    format: 'jpeg', quality: 45, maxWidth: 1280, maxHeight: 900, everyNthFrame: 1,
  });
  await playButton.focus();
  await interactionPage.keyboard.press('Enter');
  if (await playButton.getAttribute('aria-pressed') !== 'true') problems.push('/#ball: keyboard did not start playback');
  await interactionPage.waitForFunction(() => window.__playbackSamples?.length >= 11, null, { timeout: 7000 });
  const playback = await interactionPage.evaluate(() => window.__playbackSamples.slice(0, 11));
  await interactionPage.keyboard.press('Enter');
  await interactionPage.waitForTimeout(100);
  await screencast.send('Page.stopScreencast');
  const playbackStart = pageTimeOrigin + playback[0].at;
  const playbackEnd = pageTimeOrigin + playback.at(-1).at;
  const framesDuringPlayback = screenFrames.filter((frame) => frame.receivedAt >= playbackStart - 34 && frame.receivedAt <= playbackEnd + 34);
  const screenFrameIntervals = framesDuringPlayback.slice(1).map((frame, i) => frame.at - framesDuringPlayback[i].at);
  const sortedScreenIntervals = [...screenFrameIntervals].sort((a, b) => a - b);
  const medianScreenFrame = sortedScreenIntervals.length
    ? sortedScreenIntervals[Math.floor(sortedScreenIntervals.length / 2)]
    : NaN;
  const p95ScreenFrame = sortedScreenIntervals.length
    ? sortedScreenIntervals[Math.min(sortedScreenIntervals.length - 1, Math.ceil(sortedScreenIntervals.length * .95) - 1)]
    : NaN;
  if (screenFrameIntervals.length < 4) problems.push(`/#ball: CDP screencast captured only ${screenFrameIntervals.length + 1} compositor frames during the sample updates`);
  const playbackTimes = playback.map((sample) => sample.t);
  const expectedPlayback = ['1.925', '1.95', '1.975', '2', '2.025', '2.05', '2.075', '2.1', '2.125', '2.15', '2.175'];
  if (JSON.stringify(playbackTimes) !== JSON.stringify(expectedPlayback)) {
    problems.push(`/#ball: playback frames ${playbackTimes.join(', ')} differed from ${expectedPlayback.join(', ')}`);
  }
  if (!playback.some((sample) => sample.t === '2' && sample.reading.includes('stopped'))) {
    problems.push('/#ball: playback did not expose the exact impact reading');
  }
  for (const sample of playback) {
    if (JSON.stringify(sample.rows) !== JSON.stringify(sample.expectedRows) ||
        !sample.aria.includes(sample.t) || sample.expectedRows.some((row) => !sample.aria.includes(row[1]))) {
      problems.push(`/#ball: playback at t = ${sample.t} did not expose the exact precomputed rows and accessible value`);
    }
  }
  if (!playback.some((sample) => sample.drawsLeader)) problems.push('/#ball: no source leader drew when the winning line changed');
  const sampleChangeIntervals = playback.slice(1).map((sample, i) => sample.at - playback[i].at);
  const sortedSampleIntervals = [...sampleChangeIntervals].sort((a, b) => a - b);
  const medianSampleChange = sortedSampleIntervals.length
    ? sortedSampleIntervals[Math.floor(sortedSampleIntervals.length / 2)]
    : NaN;
  const impactStep = playback.findIndex((sample, i) => sample.t === '2' && playback[i + 1]?.t === '2.025');
  const impactStepMs = impactStep >= 0 ? playback[impactStep + 1].at - playback[impactStep].at : NaN;
  if (!Number.isFinite(medianSampleChange) || !Number.isFinite(impactStepMs) || impactStepMs >= 350) {
    problems.push(`/#ball: playback sample-change cadence stalled at the impact (${impactStepMs.toFixed(1)} ms)`);
  }

  await interactionPage.locator('#ball .chart').scrollIntoViewIfNeeded();
  const dragGeometry = await interactionPage.evaluate(() => {
    const fig = document.querySelector('#ball');
    const chart = fig.querySelector('.chart').getBoundingClientRect();
    const overlay = fig.querySelector('.overlay').getBoundingClientRect();
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    const start = frames.find((f) => f.t === '1');
    const end = frames.find((f) => f.t === '2.1');
    window.__dragLatencies = [];
    let eventStart = 0;
    fig.querySelector('.chart').addEventListener('pointermove', (event) => {
      if (event.buttons) eventStart = performance.now();
    }, true);
    fig.addEventListener('input', (event) => {
      if (event.target === fig && eventStart) {
        window.__dragLatencies.push(performance.now() - eventStart);
        eventStart = 0;
      }
    }, true);
    return {
      start: overlay.left + start.x * overlay.width,
      end: overlay.left + end.x * overlay.width,
      y: chart.top + chart.height / 2,
    };
  });
  await interactionPage.mouse.move(dragGeometry.start, dragGeometry.y);
  await interactionPage.mouse.down();
  await interactionPage.mouse.move(dragGeometry.end, dragGeometry.y, { steps: 16 });
  await interactionPage.mouse.up();
  const dragResult = await interactionPage.evaluate(() => {
    const fig = document.querySelector('#ball');
    const input = fig.querySelector('.scrub input');
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    const frame = frames[Number(input.value)];
    return {
      t: frame.t,
      reading: fig.querySelector('.readout').innerText,
      aria: input.getAttribute('aria-valuetext'),
      latencies: window.__dragLatencies,
      dragging: fig.hasAttribute('data-dragging'),
    };
  });
  if (dragResult.t !== '2.1' || !dragResult.reading.includes('speed') || !dragResult.aria.includes('t = 2.1')) {
    problems.push(`/#ball: pointer drag ended at ${dragResult.t} with an incorrect reading or aria-valuetext`);
  }
  if (dragResult.dragging) problems.push('/#ball: pointer drag did not release its dragging state');
  if (!dragResult.latencies.length) problems.push('/#ball: pointer drag produced no measured frame updates');
  const sortedDrag = [...dragResult.latencies].sort((a, b) => a - b);
  const medianDrag = sortedDrag.length ? sortedDrag[Math.floor(sortedDrag.length / 2)] : NaN;
  const p95Drag = sortedDrag.length ? sortedDrag[Math.min(sortedDrag.length - 1, Math.ceil(sortedDrag.length * .95) - 1)] : NaN;
  await interactionContext.close();

  const touchContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'no-preference',
  });
  const touchPage = await touchContext.newPage();
  await touchPage.goto(origin + '/learn/', { waitUntil: 'networkidle' });
  await touchPage.locator('#signal .chart').scrollIntoViewIfNeeded();
  const touchGeometry = await touchPage.evaluate(() => {
    const fig = document.querySelector('#signal');
    const chart = fig.querySelector('.chart').getBoundingClientRect();
    const overlay = fig.querySelector('.overlay');
    const style = getComputedStyle(overlay);
    const left = chart.left + parseFloat(style.left);
    const width = parseFloat(style.width);
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    return {
      start: left + frames.find((f) => f.t === '0').x * width,
      end: left + frames.find((f) => f.t === '4.5').x * width,
      y: chart.top + chart.height / 2,
    };
  });
  const touchCdp = await touchContext.newCDPSession(touchPage);
  await touchCdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: touchGeometry.start, y: touchGeometry.y }],
  });
  await touchPage.waitForTimeout(50);
  for (let i = 1; i <= 8; i++) {
    await touchCdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: touchGeometry.start + (touchGeometry.end - touchGeometry.start) * i / 8, y: touchGeometry.y }],
    });
  }
  await touchCdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const touchResult = await touchPage.evaluate(() => {
    const fig = document.querySelector('#signal');
    const input = fig.querySelector('.scrub input');
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    return { t: frames[Number(input.value)].t, reading: fig.querySelector('.readout').innerText, aria: input.getAttribute('aria-valuetext') };
  });
  if (touchResult.t !== '4.5' || !touchResult.reading.includes('1') || !touchResult.aria.includes('t = 4.5')) {
    problems.push(`/learn/#signal: touch drag ended at ${touchResult.t} with an incorrect reading or aria-valuetext`);
  }
  await touchContext.close();

  const reducedContext = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.addInitScript(() => {
    const animate = Element.prototype.animate;
    window.__leaderAnimations = [];
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches('#ball svg.leaders path')) {
        window.__leaderAnimations.push({
          keyframes: animation.effect.getKeyframes(),
          duration: animation.effect.getTiming().duration,
        });
      }
      return animation;
    };
  });
  await reducedPage.goto(origin + '/', { waitUntil: 'networkidle' });
  const reducedFig = reducedPage.locator('#ball');
  const reducedPlay = reducedFig.locator('[data-play]');
  if (await reducedPlay.getAttribute('aria-pressed') !== 'false') problems.push('/#ball: playback started with reduced motion enabled');
  const reducedInput = reducedFig.locator('.scrub input');
  await reducedInput.focus();
  await reducedPage.keyboard.press('Home');
  const reducedStart = await reducedFig.evaluate((fig) => JSON.parse(fig.querySelector('script[data-frames]').textContent).frames[Number(fig.querySelector('.scrub input').value)].t);
  const boundaryIndex = await reducedFig.evaluate((fig) => JSON.parse(fig.querySelector('script[data-frames]').textContent).frames.findIndex((frame) => frame.t === '2'));
  for (let i = 0; i < boundaryIndex - 1; i++) await reducedPage.keyboard.press('ArrowRight');
  await reducedPage.evaluate(() => { window.__leaderAnimations = []; });
  await reducedPage.keyboard.press('ArrowRight');
  const reducedResult = await reducedFig.evaluate((fig) => {
    const input = fig.querySelector('.scrub input');
    const frames = JSON.parse(fig.querySelector('script[data-frames]').textContent).frames;
    const frame = frames[Number(input.value)];
    return {
      t: frame.t,
      reading: fig.querySelector('.readout').innerText,
      aria: input.getAttribute('aria-valuetext'),
      expectedLeaders: frame.rows.filter((row) => /^line \d+$/.test(row.l)).length,
      animations: window.__leaderAnimations,
    };
  });
  if (reducedStart !== '−1' || reducedResult.t !== '2' || !reducedResult.reading.includes('stopped') || !reducedResult.aria.includes('t = 2')) {
    problems.push('/#ball: keyboard did not expose exact values across the impact with reduced motion');
  }
  const fades = reducedResult.animations;
  if (!reducedResult.expectedLeaders || fades.length !== reducedResult.expectedLeaders ||
      fades.some(({ keyframes, duration }) => !(duration > 0) || keyframes.length < 2 ||
        !(Number(keyframes[0].opacity) < Number(keyframes.at(-1).opacity)) ||
        keyframes.some((keyframe) => keyframe.strokeDashoffset !== undefined ||
          keyframe.strokeDasharray !== undefined || keyframe.transform !== undefined))) {
    problems.push('/#ball: reduced motion did not use a non-drawing leader transition');
  }
  await reducedContext.close();
  console.log(`Interaction evidence: state sample-change intervals [${sampleChangeIntervals.map((ms) => ms.toFixed(1)).join(', ')}] ms (median ${medianSampleChange.toFixed(1)}; t=2 to 2.025 ${impactStepMs.toFixed(1)}); CDP compositor screencast capture intervals during sample updates: ${screenFrameIntervals.length} intervals, median ${medianScreenFrame.toFixed(2)} ms / p95 ${p95ScreenFrame.toFixed(2)} ms; pointer event-to-state median ${medianDrag.toFixed(2)} ms / p95 ${p95Drag.toFixed(2)} ms over ${dragResult.latencies.length} updates; touch drag reached t = ${touchResult.t}; reduced-motion keyboard read the t = 2 impact immediately.`);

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
