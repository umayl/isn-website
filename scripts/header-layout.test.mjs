// Run after `npm run build`: node --test scripts/header-layout.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
let server, browser, origin;

before(async () => {
  server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(dist, path));
    if (!file.startsWith(dist + sep)) { res.writeHead(403).end(); return; }
    try { res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }); res.end(await readFile(file)); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: process.env.BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome') });
});
after(async () => { await browser?.close(); await new Promise((ok) => server?.close(ok)); });

for (const width of [390, 1024, 1440]) {
  test(`wordmark retains its x position during compaction and transition at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.goto(`${origin}/install/`);
      await page.evaluate(() => document.fonts.ready);
      const positions = await page.evaluate(async () => {
        const logo = document.querySelector('.site-name');
        const box = () => { const r = logo.getBoundingClientRect(); return { x: r.x, width: r.width }; };
        const before = box();
        scrollTo({ top: 200, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 100));
        const compact = box();
        scrollTo({ top: 0, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 100));
        const supports = typeof document.startViewTransition === 'function';
        const frames = [];
        if (supports) {
          const transition = document.startViewTransition(() => document.documentElement.setAttribute('data-scrolled', ''));
          await transition.ready;
          do {
            const style = getComputedStyle(document.documentElement, '::view-transition-group(wordmark)');
            const matrix = new DOMMatrixReadOnly(style.transform);
            frames.push({ x: matrix.e, width: parseFloat(style.width) });
            await new Promise(requestAnimationFrame);
          } while (document.getAnimations().some((a) => a.playState === 'running' && a.effect?.pseudoElement?.includes('wordmark')));
          await transition.finished;
        }
        return { before, compact, frames, supports };
      });
      assert.ok(Math.abs(positions.before.x - positions.compact.x) < 0.5, JSON.stringify(positions));
      assert.ok(Math.abs(positions.before.width - positions.compact.width) < 0.5, JSON.stringify(positions));
      assert.ok(positions.supports && positions.frames.length > 1, JSON.stringify(positions));
      for (const frame of positions.frames) assert.ok(Math.abs(frame.x - positions.before.x) < 1, JSON.stringify(positions));
    } finally { await page.close(); }
  });
}

test('real navigation keeps the wordmark anchored throughout the cross-document transition', async () => {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  try {
    await page.addInitScript(() => {
      window.__wordmarkFrames = [];
      addEventListener('pagereveal', (event) => {
        if (!event.viewTransition) return;
        let finished = false;
        event.viewTransition.finished.finally(() => { finished = true; });
        const sample = () => {
          const style = getComputedStyle(document.documentElement, '::view-transition-group(wordmark)');
          if (style.transform !== 'none') {
            const matrix = new DOMMatrixReadOnly(style.transform);
            window.__wordmarkFrames.push({ x: matrix.e, width: parseFloat(style.width) });
          }
          if (!finished) requestAnimationFrame(sample);
        };
        event.viewTransition.ready.then(() => requestAnimationFrame(sample)).catch(() => {});
      });
    });
    let before, after, frames = [];
    for (let attempt = 0; attempt < 2 && frames.length < 2; attempt++) {
      await page.goto(`${origin}/install/`);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
      await page.waitForFunction(() => document.documentElement.hasAttribute('data-scrolled'));
      before = await page.locator('.site-name').boundingBox();
      await page.getByRole('link', { name: 'Learn', exact: true }).first().click();
      await page.waitForURL('**/learn/');
      await page.waitForTimeout(700);
      after = await page.locator('.site-name').boundingBox();
      frames = await page.evaluate(() => window.__wordmarkFrames);
    }
    assert.ok(frames.length > 1, JSON.stringify(frames));
    assert.ok(Math.abs(after.x - before.x) < 0.5, JSON.stringify({ before, after }));
    for (const frame of frames) {
      assert.ok(Math.abs(frame.x - before.x) < 1 && Math.abs(frame.width - before.width) < 1, JSON.stringify({ before, after, frames }));
    }
  } finally { await page.close(); }
});

for (const width of [390, 1024]) {
  test(`copy remains separate from scrollable text at ${width}px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width === 390 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/install/`);
      await page.evaluate(() => document.fonts.ready);
      const command = page.locator('.command').filter({ has: page.locator('button[data-copy]') }).first();
      const pre = command.locator('pre'), button = command.locator('button');
      const dimensions = async () => {
        const a = await pre.boundingBox(), b = await button.boundingBox();
        return { a, b };
      };
      const { a, b } = await dimensions();
      assert.ok(a.x + a.width <= b.x + 0.5, JSON.stringify({ a, b }));
      if (width === 390) assert.ok(b.height >= 44, JSON.stringify(b));
      const range = await pre.evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
        const r = el.getBoundingClientRect(), k = el.querySelector('kbd').getBoundingClientRect();
        return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, right: r.right, textRight: k.right, mask: getComputedStyle(el).maskImage };
      });
      assert.ok(range.scrollLeft > 0 && range.textRight <= range.right, JSON.stringify(range));
      assert.equal(range.mask, 'none');
      const expected = await button.getAttribute('data-copy');
      if (width === 390) await button.tap();
      else { await button.focus(); await page.keyboard.press('Enter'); }
      await button.getByText('Copied').waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
    } finally { await context.close(); }
  });
}

test('copy failure leaves selectable command and no-script layout stays readable', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } } }));
    await page.goto(`${origin}/install/`);
    const command = page.locator('.command').filter({ has: page.locator('button[data-copy]') }).first();
    await command.locator('button').click();
    await command.getByText('Select and copy').waitFor();
    const boxes = await Promise.all([command.locator('pre').boundingBox(), command.locator('button').boundingBox()]);
    assert.ok(boxes[0].x + boxes[0].width <= boxes[1].x + 0.5, JSON.stringify(boxes));
    assert.notEqual(await command.locator('kbd').evaluate((e) => getComputedStyle(e).userSelect), 'none');
    await page.close();
    const noScript = await browser.newContext({ viewport: { width: 390, height: 800 }, javaScriptEnabled: false });
    try {
      const p = await noScript.newPage();
      await p.goto(`${origin}/install/`);
      assert.equal(await p.locator('.command button').first().isVisible(), false);
      const widths = await p.locator('.command').first().evaluate((el) => ({ parent: el.clientWidth, pre: el.querySelector('pre').clientWidth }));
      assert.equal(widths.parent, widths.pre);
    } finally { await noScript.close(); }
  } finally { await context.close(); }
});

test('overflow uses native scrolling without a transparency mask', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  try {
    await page.goto(`${origin}/install/`);
    const region = page.locator('pre.is-scrollable').first();
    await region.waitFor();
    const state = await region.evaluate((el) => ({
      mask: getComputedStyle(el).maskImage,
      overflow: getComputedStyle(el).overflowX,
      width: el.clientWidth,
      content: el.scrollWidth,
      tabindex: el.tabIndex,
    }));
    assert.equal(state.mask, 'none');
    assert.equal(state.overflow, 'auto');
    assert.ok(state.content > state.width && state.tabindex === 0, JSON.stringify(state));
    await region.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction((el) => el.scrollLeft > 0, await region.elementHandle());
  } finally { await page.close(); }
});

test('navigation and external links retain spacing and keyboard access', async () => {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  try {
    await page.goto(`${origin}/install/`);
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.evaluate(() => {
      const nav = [...document.querySelectorAll('.nav > ul > li')].map((e) => e.getBoundingClientRect());
      const spec = document.querySelector('.nav > ul > li:last-child > a');
      const arrow = document.querySelector('.footer-repos a .ext');
      return {
        overlap: nav.some((r, i) => i && nav[i - 1].right > r.left),
        specRight: spec.getBoundingClientRect().right,
        headerRight: document.querySelector('.header-bar').getBoundingClientRect().right - parseFloat(getComputedStyle(document.querySelector('.header-bar')).paddingRight),
        arrowGap: parseFloat(getComputedStyle(arrow).marginInlineStart),
      };
    });

    assert.equal(geometry.overlap, false);
    assert.ok(Math.abs(geometry.specRight - geometry.headerRight) < 1, JSON.stringify(geometry));
    assert.ok(geometry.arrowGap >= 3, JSON.stringify(geometry));
    const toggle = page.getByRole('button', { name: 'More in the ecosystem' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#ecosystem-menu').matches(':popover-open'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#ecosystem-menu').matches(':popover-open'));
  } finally { await page.close(); }
});

test('mobile menu works by touch with reduced motion and enlarged text', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto(`${origin}/install/`);
    await page.addStyleTag({ content: 'html { font-size: 125% }' });
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    await button.tap();
    await page.waitForFunction(() => document.querySelector('#site-menu').matches(':popover-open'));
    const link = page.locator('#site-menu').getByRole('link', { name: 'Learn', exact: true });
    assert.ok(await link.isVisible());
    await link.tap();
    await page.waitForURL('**/learn/');
  } finally { await context.close(); }
});
