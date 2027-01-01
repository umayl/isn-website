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
    for (const [path, id, expected] of [
      ['/learn/', 'sensor', (t) => `sensor(${t}ₜ)`],
      ['/visn/', 'ball-view', (t) => `ball_view(0ₜ, ${t}ₜ)`],
      ['/', 'ball', () => 'ball(0ₜ)'],
    ]) {
      await page.goto(origin + path);
      const sample = page.locator(`#${id}`);
      const range = sample.locator('.scrub input');
      const readState = () => sample.evaluate((fig) => {
        const range = fig.querySelector('.scrub input');
        const frame = JSON.parse(fig.querySelector('[data-frames]').textContent).frames[Number(range.value)];
        return { t: frame.t, query: fig.querySelector('.readout [data-query]').textContent, text: range.getAttribute('aria-valuetext') };
      });
      const initial = await readState();
      assert.equal(initial.query, expected(initial.t), `${width}: ${id} initial query`);
      assert.ok(initial.text.includes(`${initial.query} at ${initial.t}ₜ`), `${width}: ${id} initial accessible query`);
      await range.focus();
      await page.keyboard.press('ArrowRight');
      const changed = await readState();
      assert.notEqual(changed.t, initial.t, `${width}: ${id} keyboard advances coordinate`);
      assert.equal(changed.query, expected(changed.t), `${width}: ${id} keyboard query`);
      assert.ok(changed.text.includes(`${changed.query} at ${changed.t}ₜ`), `${width}: ${id} keyboard accessible query`);
    }
    await page.goto(origin + '/visn/');
    await dragText(page, '.instrument .coordinate', false);
    await dragText(page, '.instrument .readout dt', false);
    await page.goto(origin + '/roadmap/');
    await dragText(page, '.tier-blocks .blk', false);
    const address = await page.locator('.address a').first().innerText();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => { window.copiedAddress = text; } },
      });
    });
    await page.locator('.address .copy').first().click();
    assert.equal(await page.evaluate(() => window.copiedAddress), address, 'contact address remains copyable');
    await page.goto(origin + '/');
    await page.locator('.hero-actions .button').click();
    assert.equal(new URL(page.url()).pathname, '/learn/', 'action link remains operable');
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 }, hasTouch: true });
    const page = await context.newPage();
    try {
      await page.goto(origin + '/');
      const input = page.locator('#ball-t');
      await input.scrollIntoViewIfNeeded();
      const box = await input.boundingBox();
      await page.mouse.click(box.x + box.width * .3, box.y + box.height / 2);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'ball-t', 'mouse click focuses slider on a touch-capable device');
      const before = Number(await input.inputValue());
      await page.keyboard.press('ArrowRight');
      assert.equal(Number(await input.inputValue()), before + 1, 'keyboard follows a mouse click on a touch-capable device');
    } finally { await context.close(); }
  }

  for (const width of [320, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(origin + '/');
    const input = page.locator('#ball-t');
    const overlay = page.locator('#ball .overlay');
    const gesture = async (x, y, dx, dy) => {
      const offset = await page.evaluate(() => ({ x: visualViewport.offsetLeft, y: visualViewport.offsetTop }));
      x -= offset.x;
      y -= offset.y;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const tap = async (x, y) => {
      const offset = await page.evaluate(() => ({ x: visualViewport.offsetLeft, y: visualViewport.offsetTop }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - offset.x, y: y - offset.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await input.scrollIntoViewIfNeeded();
    let box = await input.boundingBox();
    const initial = await input.inputValue();
    const scroll = await page.evaluate(() => scrollY);
    await gesture(box.x + box.width * .2, box.y + box.height / 2, 0, -100);
    await page.waitForTimeout(300);
    assert.equal(await input.inputValue(), initial, `${width}: scrolling over slider must not change t`);
    assert.ok(await page.evaluate(() => scrollY) > scroll, `${width}: vertical swipe scrolls`);

    await input.scrollIntoViewIfNeeded();
    box = await input.boundingBox();
    let axis = await overlay.boundingBox();
    const y = box.y + box.height / 2;
    await gesture(axis.x + axis.width * .3, y, axis.width * .22, 0);
    const dragged = Number(await input.inputValue());
    assert.ok(dragged > 120 && dragged < 130, `${width}: touch drag reaches samples immediately after the instant, got ${dragged}`);
    assert.match(await input.getAttribute('aria-valuetext'), /^t = /, `${width}: accessible reading follows touch`);
    await tap(axis.x + axis.width * .5, y);
    assert.equal(await input.inputValue(), '120', `${width}: tapping the impact reaches the exact instant`);
    await input.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await input.inputValue(), '121', `${width}: keyboard retains single-sample precision`);
    for (const index of [0, 1, 119, 120, 121, 239, 240]) {
      await input.evaluate((el, i) => { el.value = String(i); el.dispatchEvent(new Event('input', { bubbles: true })); }, index);
      const bounds = await page.locator('#ball .big-t-at').evaluate((el) => {
        const r = el.getBoundingClientRect(), parent = el.parentElement.getBoundingClientRect();
        return { left: r.left, right: r.right, min: parent.left, max: parent.right };
      });
      assert.ok(bounds.left >= bounds.min - 1 && bounds.right <= bounds.max + 1, `${width}: coordinate ${index} fits its axis`);
    }

    axis = await overlay.boundingBox();
    await gesture(axis.x + axis.width * .7, axis.y + 20, -axis.width * .1, 0);
    assert.ok(Number(await input.inputValue()) > 120, `${width}: chart remains touch-draggable`);

    for (const [path, id] of [['/learn/', 'signal'], ['/learn/', 'sensor'], ['/visn/', 'ball-view']]) {
      await page.goto(origin + path);
      const sample = page.locator(`#${id}`);
      const range = sample.locator('.scrub input');
      await range.scrollIntoViewIfNeeded();
      const track = await sample.locator('.overlay').boundingBox();
      const rangeBox = await range.boundingBox();
      await gesture(track.x + track.width * .2, rangeBox.y + rangeBox.height / 2, track.width * .6, 0);
      const result = await sample.evaluate((fig) => {
        const range = fig.querySelector('.scrub input');
        const frame = JSON.parse(fig.querySelector('[data-frames]').textContent).frames[Number(range.value)];
        const label = fig.querySelector('.readout [data-query]').getBoundingClientRect();
        const bounds = fig.querySelector('.readout').getBoundingClientRect();
        return { index: Number(range.value), max: Number(range.max), t: frame.t, query: fig.querySelector('.readout [data-query]').textContent, labelFits: label.left >= bounds.left - 1 && label.right <= bounds.right + 1, text: range.getAttribute('aria-valuetext') };
      });
      assert.ok(Math.abs(result.index / result.max - .8) < .02, `${width}: ${id} follows touch along its axis`);
      assert.ok(result.text.startsWith(`t = ${result.t}:`), `${width}: ${id} exposes the sampled reading`);
      const expected = id === 'sensor' ? `sensor(${result.t}ₜ)` : id === 'ball-view' ? `ball_view(0ₜ, ${result.t}ₜ)` : 'signal';
      assert.equal(result.query, expected, `${width}: ${id} shows the touched frame's query`);
      assert.ok(result.labelFits, `${width}: ${id} query remains within the readout`);
      assert.ok(result.text.includes(`${result.query} at ${result.t}ₜ`), `${width}: ${id} announces the touched query`);
    }
    await context.close();
  }
  console.log('Touch scrolling, precise drags, instant taps and keyboard checked at 320px and 390px.');

  for (const width of [320, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    try {
      await page.goto(origin + '/visn/');
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.evaluate(() => document.fonts.ready);
      const sample = page.locator('#ball-view');
      const range = sample.locator('.scrub input');
      for (const at of ['0', '3.75', '4']) {
        await range.evaluate((input, at) => {
          const frames = JSON.parse(input.closest('[data-instrument]').querySelector('[data-frames]').textContent).frames;
          input.value = String(frames.findIndex((f) => f.t === at));
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }, at);
        const layout = await sample.evaluate((fig) => {
          const body = fig.querySelector('.instrument-body').getBoundingClientRect();
          const check = (selector) => [...fig.querySelectorAll(selector)].map((el) => {
            const r = el.getBoundingClientRect();
            return { selector, left: r.left, right: r.right, width: r.width, scroll: el.scrollWidth, client: el.clientWidth };
          });
          return { left: body.left, right: body.right, parts: [
            ...check('.observation'), ...check('.readout'), ...check('.readout-at'),
            ...check('.coordinate'), ...check('.readout dl'), ...check('.readout dl > div'),
            ...check('.controls'), ...check('.timeline'),
          ] };
        });
        for (const part of layout.parts) {
          assert.ok(part.left >= layout.left - 1 && part.right <= layout.right + 1, `${width}px/200% at ${at}: ${JSON.stringify(part)} outside ${layout.left}..${layout.right}`);
          assert.ok(part.scroll <= part.client + 1, `${width}px/200% at ${at}: ${JSON.stringify(part)} overflows`);
        }
        assert.equal(await sample.locator('.readout [data-query]').textContent(), `ball_view(0ₜ, ${at}ₜ)`);
      }
      await range.focus();
      await page.keyboard.press('ArrowLeft');
      assert.equal(await sample.locator('.readout [data-query]').textContent(), 'ball_view(0ₜ, 3.75ₜ)');
      assert.match(await range.getAttribute('aria-valuetext'), /ball_view\(0ₜ, 3\.75ₜ\) at 3\.75ₜ/);
      await sample.locator('.controls [data-step="1"]').tap();
      assert.equal(await sample.locator('.readout [data-query]').textContent(), 'ball_view(0ₜ, 4ₜ)');
      assert.match(await range.getAttribute('aria-valuetext'), /ball_view\(0ₜ, 4ₜ\) at 4ₜ/);
    } finally { await context.close(); }
  }
  console.log('VISN enlarged-text readout fits and remains keyboard/touch operable at 320px and 390px.');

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
  for (const [path, id, query, at] of [
    ['/learn/', 'sensor', 'sensor(3.5ₜ)', '3.5'],
    ['/visn/', 'ball-view', 'ball_view(0ₜ, 2ₜ)', '2'],
    ['/', 'ball', 'ball(0ₜ)', '2'],
  ]) {
    await page.goto(origin + path);
    const sample = page.locator(`#${id}`);
    assert.equal(await sample.locator('.readout [data-query]').textContent(), query, `${id}: server-rendered query`);
    assert.ok((await sample.locator('.scrub input').getAttribute('aria-valuetext')).includes(`${query} at ${at}ₜ`), `${id}: server-rendered accessible query`);
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(origin + '/visn/');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const staticLayout = await page.locator('#ball-view').evaluate((fig) => {
    const body = fig.querySelector('.instrument-body').getBoundingClientRect();
    const readout = fig.querySelector('.readout').getBoundingClientRect();
    const values = fig.querySelector('.readout dl').getBoundingClientRect();
    return { left: body.left, right: body.right, readoutLeft: readout.left, readoutRight: readout.right, valuesRight: values.right };
  });
  assert.ok(staticLayout.readoutLeft >= staticLayout.left - 1 && staticLayout.readoutRight <= staticLayout.right + 1 && staticLayout.valuesRight <= staticLayout.right + 1, `no-script VISN/200%: ${JSON.stringify(staticLayout)}`);
  await noScript.close();
  console.log('Selection regression passed at desktop and mobile widths, including no-script.');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
