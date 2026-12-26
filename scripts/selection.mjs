// Run after the build: exercise actual pointer selection and instrument input.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = path === '/missing/' ? '404.html' : path.endsWith('/') ? `${path}index.html` : path;
  try {
    const body = await readFile(join(dist, file));
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome') });

  async function dragText(page, selector, selectable, doubleClick = false) {
    const target = page.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    const rect = await target.evaluate((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) return { x: r.x, y: r.y, width: r.width, height: r.height };
      }
      throw new Error(`No visible text in ${el.outerHTML.slice(0, 120)}`);
    });
    await page.evaluate(() => getSelection().removeAllRanges());
    const y = rect.y + rect.height / 2;
    if (doubleClick) {
      await page.mouse.dblclick(rect.x + Math.min(rect.width / 2, 20), rect.y + Math.min(rect.height / 2, 8));
    } else {
      await page.mouse.move(rect.x + 0.5, y);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width - 0.5, y, { steps: 3 });
      await page.mouse.up();
    }
    const selected = await page.evaluate(() => getSelection().toString());
    if (selectable) assert.ok(selected.trim(), `${selector}: expected selectable text`);
    else assert.equal(selected, '', `${selector}: selected ${JSON.stringify(selected)}`);
  }

  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', hasTouch: width === 390 });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    for (const path of ['/', '/learn/', '/install/', '/ecosystem/', '/visn/', '/roadmap/', '/changelog/', '/missing/']) {
      await page.goto(origin + path);
      await dragText(page, 'main h1', true);
      await dragText(page, width === 390 ? '.menu-button' : '.nav > ul > li > a', false);
    }
    console.log(`Checked page headings and navigation at ${width}px.`);

    await page.goto(origin + '/');
    await dragText(page, '.hero .coordinate', false);
    await dragText(page, '.hero .big-t', false);
    await dragText(page, '.hero .readout dt', false);
    await dragText(page, '.hero .readout dd > code', false);
    await dragText(page, '.hero .chart .axis-labels span', false);
    await dragText(page, '.hero .code .ln:nth-child(2) .tok-scope', false);
    await dragText(page, '.terminal kbd', true);
    await dragText(page, '.hero-actions .button', false);
    await dragText(page, '.hero-notes summary', false);

    const slider = page.locator('#ball-t');
    await slider.focus();
    const before = await slider.getAttribute('aria-valuetext');
    await page.keyboard.press('ArrowRight');
    assert.notEqual(await slider.getAttribute('aria-valuetext'), before, 'keyboard slider updates its accessible reading');
    const next = page.locator('#ball .controls [data-step="1"]');
    const afterKey = await slider.inputValue();
    if (width === 390) await next.tap();
    else await next.click();
    assert.notEqual(await slider.inputValue(), afterKey, 'step control remains operable');
    await slider.evaluate((input) => {
      const frames = JSON.parse(input.closest('[data-instrument]').querySelector('[data-frames]').textContent).frames;
      input.value = String(frames.findIndex((frame) => frame.t === '2'));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const source = page.locator('#ball .source-ref').first();
    const lineId = await source.getAttribute('aria-controls');
    await source.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement?.id), lineId, 'source button remains keyboard-operable');
    const details = page.locator('.hero-notes details');
    if (await details.getAttribute('open') !== null) await page.locator('.hero-notes summary').click();
    await page.locator('.hero-notes summary').click();
    assert.equal(await details.getAttribute('open'), '');
    await dragText(page, '.hero-notes .readings td code', true);

    await page.goto(origin + '/learn/');
    await dragText(page, '.instrument .coordinate', false);
    await dragText(page, '.instrument .readout dd > code', false);
    await dragText(page, '.instrument .code .ln .tok-definition', true);
    await page.locator('.exact-value summary').first().click();
    await dragText(page, '.exact-value code', true);
    await page.goto(origin + '/visn/');
    await dragText(page, '.instrument .coordinate', false);
    await dragText(page, '.instrument .readout dt', false);
    await page.goto(origin + '/roadmap/');
    await dragText(page, '.tier-blocks .blk', false);
    const address = await page.locator('.address a').innerText();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => { window.copiedAddress = text; } },
      });
    });
    await page.locator('.address .copy').click();
    assert.equal(await page.evaluate(() => window.copiedAddress), address, 'contact address remains copyable');
    await page.goto(origin + '/');
    await page.locator('.hero-actions .button').click();
    assert.equal(new URL(page.url()).pathname, '/learn/', 'action link remains operable');
    await context.close();
  }

  const noScript = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await noScript.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + '/');
  await dragText(page, '.hero-text .lede', true, true);
  await dragText(page, '.hero .code .ln:nth-child(2) .tok-scope', true, true);
  await dragText(page, '.terminal kbd', true, true);
  assert.ok(await page.locator('.hero .readout').isVisible(), 'static reading is visible without JavaScript');
  assert.equal(await page.locator('#ball-t').isVisible(), false, 'unusable slider is hidden without JavaScript');
  await page.locator('.hero-notes summary').click();
  assert.equal(await page.locator('.hero-notes details').getAttribute('open'), '');
  await dragText(page, '.hero-notes .readings td code', true, true);
  await noScript.close();
  console.log('Selection regression passed at desktop and mobile widths, including no-script.');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
