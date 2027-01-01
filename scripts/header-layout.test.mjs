// Run after `npm run build`: node --test scripts/header-layout.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createHighlighter } from '../src/lib/highlight.mjs';
import { inline, timeline } from '../src/lib/render.mjs';

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webp': 'image/webp' };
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

test('study Lanes scrubber uses the plotted coordinate on desktop and touch', async () => {
  for (const width of [1440, 390]) {
    const touch = width === 390;
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/study/`);
      await page.locator('.scene-tab[data-scene="6"]').click();
      const range = page.getByRole('slider', { name: 'Move along t' });
      await range.scrollIntoViewIfNeeded();
      for (let i = 0; i < 4; i++) await range.press('ArrowLeft');
      assert.equal(await range.getAttribute('aria-valuetext'), 't = 1.8');
      assert.deepEqual(await page.locator('#reading .value').allTextContents(), ['falling']);

      const position = await range.evaluate((input) => {
        const svg = document.querySelector('#plot');
        const screenX = (x) => new DOMPoint(Number(x), 0).matrixTransform(svg.getScreenCTM()).x;
        const cursor = screenX(svg.querySelector('.cursor').getAttribute('x1'));
        const axis = svg.querySelector('.axis');
        const start = screenX(axis.getAttribute('x1')), end = screenX(axis.getAttribute('x2'));
        const bounds = input.getBoundingClientRect();
        return { cursor, at2: start + (2.5 / 4.5) * (end - start), y: bounds.top + bounds.height / 2 };
      });
      const scrubAt = (x) => touch ? page.touchscreen.tap(x, position.y) : page.mouse.click(x, position.y);
      await scrubAt(position.cursor);
      assert.equal(await range.getAttribute('aria-valuetext'), 't = 1.8', `${width}px: clicking below the plotted cursor keeps the same sample`);
      await scrubAt(position.at2);
      assert.equal(await page.locator('#scrub-out').textContent(), 't = 2');
      assert.deepEqual(await page.locator('#reading .value').allTextContents(), ['stopped', 'empty']);

      const label = page.locator('#plot text.row-name').first();
      const box = await label.boundingBox();
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await page.evaluate(() => getSelection().toString()), 'velocity');
      assert.equal(await range.getAttribute('aria-valuetext'), 't = 2');
    } finally { await context.close(); }
  }
});

test('latest study video waits for playback and archived clips remain discoverable', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const requests = [];
  page.on('request', (request) => { if (request.url().endsWith('.mp4')) requests.push(request.url()); });
  try {
    await page.goto(`${origin}/study/`);
    const film = page.locator('#latest-study video');
    await film.scrollIntoViewIfNeeded();
    assert.equal(await film.evaluate((video) => video.readyState), 0);
    assert.deepEqual(requests, []);
    await page.locator('#earlier-studies > details > summary').click();
    assert.ok(await page.locator('#earlier-studies video').first().isVisible());
    assert.deepEqual(requests, []);
    await film.scrollIntoViewIfNeeded();
    await film.evaluate((video) => video.play());
    await page.waitForFunction(() => document.querySelector('#latest-study video').currentTime > .25);
    const state = await film.evaluate((video) => {
      video.pause();
      return { error: video.error?.message, duration: video.duration, width: video.videoWidth, height: video.videoHeight };
    });
    assert.equal(state.error, undefined);
    assert.ok(Math.abs(state.duration - 76.4) <= 1 / 60);
    assert.equal(state.width, 1920);
    assert.equal(state.height, 1200);
    assert.ok(requests.length > 0 && requests.every((url) => url.endsWith('/media/workbench-v3-revised.mp4')));
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const videoBox = await film.boundingBox();
      const sectionBox = await page.locator('#latest-study').boundingBox();
      assert.equal(Math.round(videoBox.width), Math.round(sectionBox.width));
    }
  } finally {
    await page.close();
  }
});

test('VISN preview follows exact readings without binding the displayed source', async () => {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width === 390, reducedMotion: 'reduce' });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/visn/`);
      const instrument = page.locator('#ball-view');
      const range = instrument.getByRole('slider');
      const preview = instrument.locator('[data-visn-preview]');
      const dot = preview.locator('circle');
      const label = preview.locator('[data-preview-label]');
      const impact = async () => {
        assert.match(await label.textContent(), /t = 2 · y = 8 · impact/);
        assert.equal(await dot.getAttribute('fill'), 'rgb(255 0 0)');
        assert.match(await instrument.locator('output').textContent(), /height\(2\)/);
      };
      await range.waitFor({ state: 'visible' });
      await impact();
      const cy = Number(await dot.getAttribute('cy'));
      const bounds = await preview.boundingBox();
      await range.press('ArrowRight');
      assert.equal(await label.textContent(), 't = 2.25 · y = 7.75');
      assert.equal(await dot.getAttribute('fill'), 'rgb(153 255 204)');
      assert.ok(Number(await dot.getAttribute('cy')) > cy);
      assert.equal((await preview.boundingBox()).height, bounds.height);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await page.reload();
      assert.equal(await label.textContent(), 't = 2.25 · y = 7.75');
      const jump = instrument.getByRole('button', { name: /impact/ });
      if (width === 390) await jump.tap(); else await jump.click();
      await impact();
    } finally { await context.close(); }
  }
});

test('study hover and label selection do not change the reading', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(`${origin}/study/`);
    const plot = page.locator('#plot');
    await plot.scrollIntoViewIfNeeded();
    const initial = await page.locator('#scrub-out').textContent();
    const label = page.locator('#plot .scope-label');
    const labelBox = await label.boundingBox();
    await page.mouse.move(labelBox.x + 1, labelBox.y + labelBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(labelBox.x + labelBox.width - 1, labelBox.y + labelBox.height / 2, { steps: 8 });
    await page.mouse.up();
    const selected = await page.evaluate(() => window.getSelection().toString());
    assert.ok(selected.length > 0);
    assert.equal(await page.locator('#scrub-out').textContent(), initial);
    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width * .25, box.y + box.height * .5);
    await page.mouse.move(box.x + box.width * .75, box.y + box.height * .5);
    assert.equal(await page.locator('#scrub-out').textContent(), initial);
    assert.equal(await page.evaluate(() => window.getSelection().toString()), selected);
    await label.click();
    assert.equal(await page.locator('#scrub-out').textContent(), initial);
  } finally {
    await page.close();
  }
});

test('study drag reads directly and keyboard movement eases only the visual marker', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
  try {
    await page.goto(`${origin}/study/`);
    const plot = page.locator('#plot');
    await plot.scrollIntoViewIfNeeded();
    const initial = await page.locator('#scrub-out').textContent();
    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width * .3, box.y + box.height * .4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .6, box.y + box.height * .4, { steps: 4 });
    assert.notEqual(await page.locator('#scrub-out').textContent(), initial);
    assert.equal(await plot.evaluate((element) => element.getAnimations({ subtree: true }).length), 0);
    await page.mouse.up();
    const before = await page.locator('#scrub').inputValue();
    await page.locator('#scrub').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(Number(await page.locator('#scrub').inputValue()), Number(before) - 1);
    const animations = await plot.evaluate((element) =>
      element.getAnimations({ subtree: true }).map((animation) => animation.effect.getTiming()));
    assert.equal(animations.length, 1);
    assert.ok(animations[0].duration > 0);
    assert.notEqual(animations[0].easing, 'linear');
  } finally {
    await page.close();
  }
});

test('study reduced motion does not animate coordinate changes', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.goto(`${origin}/study/`);
    await page.locator('#scrub').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#plot').evaluate((element) => element.getAnimations({ subtree: true }).length), 0);
  } finally {
    await page.close();
  }
});

test('timeline instant markers exclude a nearby distinct tick', () => {
  const instantT = 1;
  const nearbyT = instantT + 5e-10;
  const a = {
    frames: [{ t: instantT, keys: [], kind: 'reading' }],
    entries: [{ index: 0, line: 1, endLine: 2, scopeText: '[1]', runs: [{ point: true, ta: instantT, a: 0.5, b: 0.5 }] }],
    rows: [],
    axis: {
      min: 0,
      max: 2,
      ticks: [
        { t: instantT, x: 0.5, label: '1' },
        { t: nearbyT, x: (nearbyT / 2), label: 'near' },
      ],
      endpoints: [],
    },
  };
  const hl = { lines: (text) => [[{ text, role: null }]] };
  const html = timeline(hl, a, { source: 'x', shown: 'x' }, 0);
  const ticks = [...html.matchAll(/<span data-tick="([^"]+)"([^>]*)>/g)]
    .map(([, label, attrs]) => ({ label, instant: attrs.includes('data-instant') }));

  assert.deepEqual(ticks, [
    { label: '1', instant: true },
    { label: 'near', instant: false },
  ]);
});

test('timeline entry highlighting preserves malformed arrow errors', async () => {
  const hl = await createHighlighter();
  assert.doesNotMatch(inline(hl, '[xₜ ⇒ xₜ + 2ₜ] : { velocity: falling, }'), /tok-invalid/);
  assert.match(inline(hl, '[0_t => 1_t]: =>'), /:\s*<span class="tok-invalid">=&gt;<\/span>/);
});

for (const mobile of [false, true]) {
  for (const width of [320, 390]) {
    test(`public pages stay within ${width}px with ${mobile ? 'touch' : 'classic scrollbars'}`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        for (const path of ['/', '/learn/', '/install/', '/ecosystem/', '/visn/', '/roadmap/', '/changelog/', '/study/', '/404.html']) {
          await page.goto(`${origin}${path}`);
          await page.evaluate(() => document.fonts.ready);
          const check = async (state) => {
            const size = await page.evaluate(() => {
              const { scrollY } = window;
              scrollTo({ left: 100, top: scrollY, behavior: 'instant' });
              const result = { client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, scrollX };
              scrollTo({ left: 0, top: scrollY, behavior: 'instant' });
              return result;
            });
            assert.ok(size.scroll <= size.client + 1, `${path} ${state}: ${JSON.stringify(size)}`);
            assert.equal(size.scrollX, 0, `${path} ${state}: ${JSON.stringify(size)}`);
          };
          await check('initial');
          await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
          await check('scrolled');
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
          const menu = page.getByRole('button', { name: 'Menu', exact: true });
          if (await menu.isVisible()) {
            await menu.click();
            await check('menu open');
            await page.keyboard.press('Escape');
          }
          const summary = page.locator('details > summary:visible').first();
          if (await summary.count()) {
            await summary.click();
            await check('disclosure open');
          }
          for (const slider of await page.locator('input[type="range"]:visible').all()) {
            await slider.focus();
            await page.keyboard.press('Home');
            await check('slider start');
            await page.keyboard.press('End');
            await check('slider end');
          }
        }
      } finally { await context.close(); }
    });
  }
}

for (const width of [320, 360, 375, 390]) {
  test(`home timeline labels remain legible and scrubbable at ${width}px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/`);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const labels = [...document.querySelectorAll('.hero .lane-mobile')].map((label) => {
          const box = label.getBoundingClientRect();
          const row = label.closest('.row').getBoundingClientRect();
          const track = label.closest('.row').querySelector('.track').getBoundingClientRect();
          const entry = label.querySelector('code');
          const range = document.createRange();
          range.selectNodeContents(label);
          const fragments = [...range.getClientRects()].filter((rect) => rect.width && rect.height).map((rect) => ({
            left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          }));
          const style = getComputedStyle(label);
          return {
            text: label.textContent.replace(/\s+/g, ' ').trim(),
            entry: entry?.textContent.replace(/\s+/g, ' ').trim(),
            invalid: entry?.querySelectorAll('.tok-invalid').length,
            arrows: [...entry.querySelectorAll('.tok-scope')].map((token) => token.textContent).join(''),
            fontSize: parseFloat(style.fontSize),
            entryFontSize: parseFloat(getComputedStyle(entry).fontSize),
            left: box.left, right: box.right, top: box.top, bottom: box.bottom,
            rowTop: row.top, rowBottom: row.bottom, trackTop: track.top, trackBottom: track.bottom,
            width: label.clientWidth, scrollWidth: label.scrollWidth,
            whiteSpace: style.whiteSpace, overflow: style.overflowX, fragments,
          };
        });
        const refs = [...document.querySelectorAll('.hero-source .source-ref')].map((button) => {
          const rect = button.getBoundingClientRect();
          return { left: rect.left, right: rect.right, height: rect.height, text: button.innerText, label: button.getAttribute('aria-label') };
        });
        const ticks = [...document.querySelectorAll('.hero .axis-labels span')].map((tick) => {
          const rect = tick.getBoundingClientRect();
          return { value: tick.dataset.tick, instant: tick.hasAttribute('data-instant'), left: rect.left, right: rect.right, visibility: getComputedStyle(tick).visibility };
        });
        const controls = [...document.querySelectorAll('.hero-band .controls button')].map((button) => {
          const rect = button.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, height: rect.height };
        });
        const values = [...document.querySelectorAll('.hero-source .readout dd > code')].map((code) => {
          const box = code.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(code);
          const fragments = [...range.getClientRects()].filter((rect) => rect.width && rect.height).map((rect) => ({
            left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          }));
          return { text: code.textContent.trim(), left: box.left, right: box.right, top: box.top, bottom: box.bottom, fragments };
        });
        return {
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
          labels,
          refs,
          ticks,
          controls,
          values,
        };
      });
      assert.equal(layout.document, width, JSON.stringify(layout));
      assert.ok(layout.body <= width + 1, JSON.stringify(layout));
      assert.ok(layout.labels.length, 'home chart has visible lane labels');
      assert.deepEqual(layout.labels.map((label) => label.entry), [
        '[xₜ ⇒ xₜ + 2ₜ] : { velocity: falling, }',
        '[xₜ + 2ₜ ⇒] : { velocity: speed, mass: empty, }',
        '[xₜ + 2ₜ] : { velocity: stopped, }',
      ]);
      for (const [index, label] of layout.labels.entries()) {
        assert.equal(label.whiteSpace, 'normal', JSON.stringify(label));
        assert.equal(label.overflow, 'visible', JSON.stringify(label));
        assert.ok(label.fontSize >= 12.9, JSON.stringify(label));
        assert.ok(label.entryFontSize >= 12.9, JSON.stringify(label));
        assert.equal(label.invalid, 0, JSON.stringify(label));
        if (index < 2) assert.match(label.arrows, /⇒/, JSON.stringify(label));
        assert.ok(label.right <= width + 1 && label.scrollWidth <= label.width + 1, JSON.stringify(label));
        assert.ok(label.bottom <= label.trackTop + 1, JSON.stringify(label));
        assert.ok(label.fragments.length && label.fragments.every((rect) =>
          rect.left >= label.left - 1 && rect.right <= label.right + 1 &&
          rect.top >= label.top - 3 && rect.bottom <= label.bottom + 3), JSON.stringify(label));
      }
      assert.ok(layout.labels.every((label, index) => index === 0 || layout.labels[index - 1].rowBottom <= label.rowTop), JSON.stringify(layout.labels));
      for (const ref of layout.refs) {
        assert.ok(ref.left >= 0 && ref.right <= width + 1, JSON.stringify({ ref, layout }));
        assert.ok(ref.height >= 44, JSON.stringify({ ref, layout }));
        assert.match(ref.label, /^Show source line \d+ for /, JSON.stringify(ref));
      }
      const impact = layout.ticks.find((tick) => tick.value === '2');
      const neighbors = ['1', '3'].map((value) => layout.ticks.find((tick) => tick.value === value));
      assert.equal(impact?.instant, true, JSON.stringify(layout.ticks));
      assert.equal(impact?.visibility, 'visible', JSON.stringify(layout.ticks));
      assert.ok(neighbors.every((tick) => tick && (tick.right <= impact.left || tick.left >= impact.right)), JSON.stringify(layout.ticks));
      assert.equal(layout.controls.length, 5, JSON.stringify(layout.controls));
      assert.ok(layout.controls.every((button) =>
        button.left >= 0 && button.right <= width + 1 && button.height >= 44), JSON.stringify(layout.controls));
      assert.deepEqual(layout.values.map((value) => value.text), ['stopped', 'empty'], JSON.stringify(layout.values));
      for (const value of layout.values) {
        assert.ok(value.fragments.length <= 1 && value.fragments.every((rect) =>
          rect.left >= value.left - 1 && rect.right <= value.right + 1 &&
          rect.top >= value.top - 3 && rect.bottom <= value.bottom + 3), JSON.stringify(value));
      }
      await page.evaluate(() => {
        const chart = document.querySelector('.hero .chart');
        const event = new Event('selectstart', { bubbles: true, cancelable: true });
        chart.dispatchEvent(event);
        window.__chartSelectionWasPrevented = event.defaultPrevented;
      });
      assert.equal(await page.evaluate(() => window.__chartSelectionWasPrevented), true);
      const prose = page.locator('.hero-text .lede');
      await prose.scrollIntoViewIfNeeded();
      const proseBox = await prose.boundingBox();
      await page.mouse.move(proseBox.x + 3, proseBox.y + 4);
      await page.mouse.down();
      await page.mouse.move(proseBox.x + Math.min(100, proseBox.width - 4), proseBox.y + 4, { steps: 4 });
      await page.mouse.up();
      assert.ok((await page.evaluate(() => getSelection().toString())).length > 0, 'normal page prose remains selectable');
      await page.evaluate(() => getSelection().removeAllRanges());

      const chart = page.locator('.hero .chart');
      await chart.scrollIntoViewIfNeeded();
      const drag = await page.evaluate(() => {
        const figure = document.querySelector('.hero');
        const chartRect = figure.querySelector('.chart').getBoundingClientRect();
        const overlay = figure.querySelector('.overlay').getBoundingClientRect();
        const frames = JSON.parse(figure.querySelector('script[data-frames]').textContent).frames;
        return {
          start: overlay.left + frames.find((frame) => frame.t === '1').x * overlay.width,
          end: overlay.left + frames.find((frame) => frame.t === '2.1').x * overlay.width,
          tap: overlay.left + frames.find((frame) => frame.t === '1.95').x * overlay.width,
          y: chartRect.top + chartRect.height / 2,
        };
      });
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: drag.tap, y: drag.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(100);
      const tapT = await page.evaluate(() => {
        const figure = document.querySelector('.hero');
        const frames = JSON.parse(figure.querySelector('script[data-frames]').textContent).frames;
        return frames[Number(figure.querySelector('.scrub input').value)].t;
      });
      assert.equal(tapT, '2', `tap near the impact snaps at ${width}px`);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: drag.start, y: drag.y }] });
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: drag.start + (drag.end - drag.start) * i / 8, y: drag.y }],
        });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.equal(await page.evaluate(() => getSelection().toString()), '', 'touch scrubbing does not select chart text');
      const input = page.locator('.hero .scrub input');
      const touchT = await page.evaluate(() => {
        const figure = document.querySelector('.hero');
        const frames = JSON.parse(figure.querySelector('script[data-frames]').textContent).frames;
        return frames[Number(figure.querySelector('.scrub input').value)].t;
      });
      assert.equal(touchT, '2.1', `touch drag at ${width}px`);
      await input.focus();
      await page.keyboard.press('Home');
      assert.match(await input.getAttribute('aria-valuetext'), /t = −1:/);
      await page.keyboard.press('End');
      assert.match(await input.getAttribute('aria-valuetext'), /t = 5:/);

      const scrollStart = await page.evaluate(() => scrollY);
      const scrollPoint = await page.evaluate(() => {
        const figure = document.querySelector('.hero');
        const rect = figure.querySelector('.chart').getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
      const tBeforeScroll = await input.inputValue();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [scrollPoint] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: scrollPoint.x, y: scrollPoint.y - 100 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => scrollY) > scrollStart, `vertical swipe over the chart scrolls the page at ${width}px`);
      assert.equal(await input.inputValue(), tBeforeScroll, `vertical swipe does not scrub at ${width}px`);
    } finally { await context.close(); }
  });
}

test('home readout stays readable with enlarged mobile text', async () => {
  const width = 375;
  const context = await browser.newContext({ viewport: { width, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/`);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => ({
      rootFontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      values: [...document.querySelectorAll('.hero-source .readout dd > code')].map((code) => {
        const box = code.getBoundingClientRect(), dd = code.parentElement.getBoundingClientRect();
        return {
          text: code.innerText.trim(),
          left: box.left, right: box.right, top: box.top, bottom: box.bottom,
          ddLeft: dd.left, ddRight: dd.right, ddTop: dd.top, ddBottom: dd.bottom,
        };
      }),
      refs: [...document.querySelectorAll('.hero-source .readout .source-ref')].map((button) => {
        const rect = button.getBoundingClientRect();
        return { left: rect.left, right: rect.right, text: button.innerText };
      }),
      labels: [...document.querySelectorAll('.hero .lane-mobile')].map((label) => {
        const box = label.getBoundingClientRect(), range = document.createRange();
        range.selectNodeContents(label);
        return {
          left: box.left, right: box.right, top: box.top, bottom: box.bottom,
          fragments: [...range.getClientRects()].filter((rect) => rect.width && rect.height).map((rect) => ({
            left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          })),
        };
      }),
    }));
    assert.ok(layout.rootFontSize >= 32, JSON.stringify(layout));
    assert.equal(layout.document, width, JSON.stringify(layout));
    assert.ok(layout.body <= width + 1, JSON.stringify(layout));
    assert.deepEqual(layout.values.map((value) => value.text), ['stopped', 'empty'], JSON.stringify(layout.values));
    for (const value of layout.values) {
      assert.ok(value.left >= value.ddLeft - 1 && value.right <= value.ddRight + 1 &&
        value.top >= value.ddTop - 1 && value.bottom <= value.ddBottom + 1, JSON.stringify(value));
    }
    assert.equal(layout.refs.length, 2, JSON.stringify(layout.refs));
    for (const ref of layout.refs) assert.ok(ref.left >= 0 && ref.right <= width + 1, JSON.stringify(ref));
    assert.ok(layout.labels.length && layout.labels.every((label) => label.fragments.length &&
      label.fragments.every((rect) => rect.left >= label.left - 1 && rect.right <= label.right + 1 &&
        rect.top >= label.top - 3 && rect.bottom <= label.bottom + 3)), JSON.stringify(layout.labels));
  } finally { await context.close(); }
});

test('home timeline reflows at 200% text on 320px and 375px screens', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/`);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      const layout = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.hero .scopes .row')].map((row) => {
          const box = row.getBoundingClientRect();
          const track = row.querySelector('.track').getBoundingClientRect();
          const label = row.querySelector('.lane-mobile'), labelBox = label.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(label);
          const text = range.getBoundingClientRect();
          return {
            top: box.top, bottom: box.bottom, trackTop: track.top, trackBottom: track.bottom,
            labelLeft: labelBox.left, labelRight: labelBox.right, labelTop: labelBox.top, labelBottom: labelBox.bottom,
            textLeft: text.left, textRight: text.right, textTop: text.top, textBottom: text.bottom,
            fontSize: parseFloat(getComputedStyle(label).fontSize),
            text: label.textContent.replace(/\s+/g, ' ').trim(),
          };
        });
        const impact = document.querySelector('.hero .axis-labels [data-instant]');
        const impactBox = impact?.getBoundingClientRect();
        const refs = [...document.querySelectorAll('.hero-source .readout .source-ref')].map((ref) => ref.getBoundingClientRect());
        return {
          rootFontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
          document: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
          rows,
          impact: impact?.textContent.trim(),
          impactVisibility: impact && getComputedStyle(impact).visibility,
          impactLeft: impactBox?.left,
          impactRight: impactBox?.right,
          refs: refs.map((rect) => ({ left: rect.left, right: rect.right })),
        };
      });
      assert.ok(layout.rootFontSize >= 32, JSON.stringify(layout));
      assert.ok(layout.document <= width + 1 && layout.client <= width, JSON.stringify(layout));
      assert.equal(layout.rows.length, 3, JSON.stringify(layout));
      assert.ok(layout.rows.every((row) => row.fontSize >= 25.8 &&
        row.trackTop >= row.labelBottom - 1 && row.trackBottom <= row.bottom + 1 &&
        row.textLeft >= row.labelLeft - 1 && row.textRight <= row.labelRight + 1 &&
        row.textTop >= row.labelTop - 3 && row.textBottom <= row.labelBottom + 3), JSON.stringify(layout));
      assert.ok(layout.rows.every((row, index) => index === 0 || layout.rows[index - 1].bottom <= row.top), JSON.stringify(layout.rows));
      assert.equal(layout.impact, '2', JSON.stringify(layout));
      assert.equal(layout.impactVisibility, 'visible', JSON.stringify(layout));
      assert.ok(layout.refs.length === 2 && layout.refs.every((ref) => ref.left >= 0 && ref.right <= width + 1), JSON.stringify(layout.refs));
      await page.evaluate(() => { window.scrollTo({ left: 100, top: window.scrollY, behavior: 'instant' }); });
      assert.equal(await page.evaluate(() => scrollX), 0, `no horizontal page scroll at ${width}px with enlarged text`);
    }
  } finally { await context.close(); }
});

test('tablet and desktop entries are complete and arrows use contextual highlighting', async () => {
  const page = await browser.newPage({ viewport: { width: 641, height: 900 } });
  try {
    await page.goto(`${origin}/`);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [641, 768, 1024, 1200, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const entries = await page.locator('.hero .scopes .row').evaluateAll((rows) => rows.map((row) => {
        const label = [...row.querySelectorAll('.lane-mobile, .lane-text')]
          .find((el) => getComputedStyle(el).display !== 'none');
        const box = label.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(label);
        const rects = [...range.getClientRects()].filter((rect) => rect.width && rect.height);
        return {
          text: label.textContent.replace(/\s+/g, ' ').trim(),
          invalid: label.querySelectorAll('.tok-invalid').length,
          scopes: [...label.querySelectorAll('.tok-scope')].map((span) => span.textContent).join(''),
          fits: rects.length > 0 && rects.every((rect) =>
            rect.left >= box.left - 1 && rect.right <= box.right + 1 &&
            rect.top >= box.top - 3 && rect.bottom <= box.bottom + 3),
        };
      }));
      assert.equal(entries.length, 3, JSON.stringify({ width, entries }));
      assert.ok(entries.every((entry) => entry.invalid === 0 && entry.fits && / : \{ .* \}$/.test(entry.text)), JSON.stringify({ width, entries }));
      assert.ok(entries.slice(0, 2).every((entry) => entry.scopes.includes('⇒')), JSON.stringify({ width, entries }));
      const alignment = await page.evaluate(() => {
        const track = document.querySelector('.hero .track').getBoundingClientRect();
        const axis = document.querySelector('.hero .axis-labels').getBoundingClientRect();
        return { left: Math.abs(track.left - axis.left), right: Math.abs(track.right - axis.right) };
      });
      assert.ok(alignment.left < 1 && alignment.right < 1, JSON.stringify({ width, alignment }));
    }
  } finally { await page.close(); }
});

test('home coordinate centers under the cursor or pins at an axis edge without reflow', async () => {
  for (const [width, scale] of [[1440, 1], [390, 1], [320, 2]]) {
    const touch = width < 600;
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: touch, hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/`);
      if (scale === 2) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.evaluate(() => document.fonts.ready);
      const input = page.locator('#ball-t');
      await input.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.hero .overlay')).transform === 'none');
      const rects = () => input.evaluate((range) => {
        const hero = range.closest('.hero');
        const box = (selector) => hero.querySelector(selector).getBoundingClientRect();
        const glyph = box('.big-t-at'), axis = box('.overlay'), label = box('.axis-labels [data-tick="2"]'), mark = box('.instant');
        return {
          left: glyph.left, right: glyph.right, axisLeft: axis.left, axisRight: axis.right,
          cursor: box('.cursor').left, tickDelta: label.left + label.width / 2 - (mark.left + mark.width / 2),
          bandHeight: box('.hero-band').height, scrollWidth: document.documentElement.scrollWidth,
        };
      });
      const impact = await rects();
      assert.ok(Math.abs(impact.tickDelta) < 1, JSON.stringify(impact));
      assert.ok(Math.abs((impact.left + impact.right) / 2 - impact.cursor) < 1, JSON.stringify(impact));
      await input.press('Home');
      const start = await rects();
      assert.ok(Math.abs(start.left - start.axisLeft) < 1, JSON.stringify(start));
      await input.evaluate((range) => {
        const { frames } = JSON.parse(range.closest('.hero').querySelector('[data-frames]').textContent);
        range.value = frames.findIndex((f) => f.t === '4.45');
        range.dispatchEvent(new Event('input', { bubbles: true }));
      });
      assert.match(await input.getAttribute('aria-valuetext'), /t = 4\.45:/);
      const nearEnd = await rects();
      assert.ok(Math.abs(nearEnd.right - nearEnd.axisRight) < 1, JSON.stringify(nearEnd));
      await input.press('End');
      const end = await rects();
      assert.ok(Math.abs(end.right - end.axisRight) < 1, JSON.stringify(end));
      for (const rect of [start, nearEnd, end]) {
        assert.ok(rect.left >= rect.axisLeft - 1 && rect.right <= rect.axisRight + 1, JSON.stringify(rect));
        assert.equal(rect.bandHeight, impact.bandHeight);
        assert.equal(rect.scrollWidth, width);
      }
    } finally { await context.close(); }
  }
});

test('home install preview uses the normal footer separation once', async () => {
  const page = await browser.newPage();
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${origin}/`);
      await page.locator('.start').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.start')).transform === 'none');
      const gap = await page.evaluate(() => {
        const section = document.querySelector('.start').getBoundingClientRect();
        const footer = document.querySelector('.site-footer');
        return { actual: footer.getBoundingClientRect().top - section.bottom, normal: parseFloat(getComputedStyle(footer).marginTop) };
      });
      assert.ok(Math.abs(gap.actual - gap.normal) < 1, JSON.stringify({ width, ...gap }));
      assert.equal(await page.locator('.start').getByRole('link', { name: 'a prebuilt release' }).getAttribute('href'), 'https://github.com/isn-lang/isn/releases');
    }
  } finally { await page.close(); }
});

for (const [width, textScale] of [[320, 1], [375, 1], [414, 1], [320, 2]]) {
  test(`install section rules fit the mobile viewport at ${width}px and ${textScale}x text`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/install/`);
      if (textScale !== 1) await page.addStyleTag({ content: `html { font-size: ${textScale * 100}% }` });
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const section = document.querySelector('.install-steps > .section');
        const rect = section.getBoundingClientRect();
        const rule = getComputedStyle(section, '::before');
        const pre = document.querySelector('.command pre');
        pre.scrollLeft = pre.scrollWidth;
        return {
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          ruleLeft: rect.left + parseFloat(rule.left),
          ruleRight: rect.right - parseFloat(rule.right),
          codeScroll: pre.scrollLeft,
        };
      });
      assert.equal(layout.document, layout.viewport, JSON.stringify(layout));
      assert.ok(Math.abs(layout.ruleLeft) < 1 && Math.abs(layout.ruleRight - width) < 1, JSON.stringify(layout));
      assert.ok(layout.codeScroll > 0, JSON.stringify(layout));
    } finally { await context.close(); }
  });
}

for (const [width, textScale, reducedMotion] of [[320, 1, false], [375, 1, false], [390, 1, true], [320, 2, true], [375, 2, true], [390, 2, true]]) {
  test(`roadmap status links remain readable and usable at ${width}px and ${textScale}x text`, async () => {
    const context = await browser.newContext({
      viewport: { width, height: 800 }, isMobile: true, hasTouch: true,
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/roadmap/`);
      if (textScale !== 1) await page.evaluate((scale) => { document.documentElement.style.fontSize = `${scale * 100}%`; }, textScale);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const groups = [...document.querySelectorAll('.tier-group')];
        const links = [...document.querySelectorAll('.tier-axis .blk')];
        const firstText = links[0].querySelector('.bracket-label').firstChild;
        const word = document.createRange();
        const start = firstText.textContent.indexOf('construct');
        word.setStart(firstText, start);
        word.setEnd(firstText, start + 'construct'.length);
        return {
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          groups: groups.map((group) => group.getBoundingClientRect().top),
          wordFragments: word.getClientRects().length,
          links: links.map((link) => {
            const label = link.querySelector('.bracket-label');
            const style = getComputedStyle(label);
            const text = label.firstChild;
            const lastWord = document.createRange();
            const lastStart = text.textContent.search(/\S+\s*$/);
            lastWord.setStart(text, lastStart);
            lastWord.setEnd(text, text.length);
            return {
              height: link.getBoundingClientRect().height,
              fontSize: parseFloat(style.fontSize),
              width: label.clientWidth,
              scrollWidth: label.scrollWidth,
              before: getComputedStyle(label, '::before').display,
              after: getComputedStyle(label, '::after').display,
              lastLineGap: label.getBoundingClientRect().bottom - lastWord.getBoundingClientRect().bottom,
              lineHeight: parseFloat(style.lineHeight),
            };
          }),
        };
      });
      assert.equal(layout.document, layout.viewport, JSON.stringify(layout));
      assert.ok(layout.groups[0] < layout.groups[1] && layout.groups[1] < layout.groups[2], JSON.stringify(layout));
      assert.equal(layout.wordFragments, 1, JSON.stringify(layout));
      for (const link of layout.links) {
        assert.ok(link.height >= 44 && link.fontSize >= 16 * textScale, JSON.stringify(link));
        assert.ok(link.scrollWidth <= link.width + 1, JSON.stringify(link));
        assert.equal(link.before, 'inline');
        assert.equal(link.after, 'inline');
        assert.ok(link.lastLineGap < link.lineHeight, JSON.stringify(link));
      }
      const first = page.locator('.tier-group[data-tier="now"] .blk').first();
      const target = await first.getAttribute('href');
      await first.tap();
      await page.waitForFunction((hash) => location.hash === hash, target);
      assert.equal(await page.locator(target).count(), 1);
    } finally { await context.close(); }
  });
}

test('roadmap status groups keep the desktop three-column layout', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    await page.goto(`${origin}/roadmap/`);
    const columns = await page.locator('.tier-group').evaluateAll((groups) => groups.map((group) => group.getBoundingClientRect().left));
    assert.ok(columns[0] < columns[1] && columns[1] < columns[2], JSON.stringify(columns));
  } finally { await page.close(); }
});

for (const reducedMotion of [false, true]) {
  test(`roadmap status links permit touch scrolling with ${reducedMotion ? 'reduced' : 'regular'} motion`, async () => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true,
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/roadmap/`);
      const link = page.locator('.tier-group[data-tier="now"] .blk').first();
      await link.evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - 350));
      await page.waitForTimeout(500);
      const box = await link.boundingBox();
      const before = await page.evaluate(() => scrollY);
      const session = await context.newCDPSession(page);
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      for (let distance = 30; distance <= 180; distance += 30) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x, y: point.y - distance }] });
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => scrollY) > before + 25);
      assert.equal(await page.evaluate(() => location.hash), '');
      const target = await link.getAttribute('href');
      await link.tap();
      await page.waitForFunction((hash) => location.hash === hash, target);
    } finally { await context.close(); }
  });
}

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
      const rect = (el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      };
      const [learn, install, ecosystem, roadmap] = [...document.querySelectorAll('.nav > ul > li > a')].map(rect);
      const chevron = rect(document.querySelector('.menu-toggle'));
      const target = document.querySelector('.menu-toggle').getBoundingClientRect();
      return {
        overlap: nav.some((r, i) => i && nav[i - 1].right > r.left),
        specRight: spec.getBoundingClientRect().right,
        headerRight: document.querySelector('.header-bar').getBoundingClientRect().right - parseFloat(getComputedStyle(document.querySelector('.header-bar')).paddingRight),
        arrowGap: parseFloat(getComputedStyle(arrow).marginInlineStart),
        linkGap: install.left - learn.right, ecosystemGap: ecosystem.left - install.right,
        chevronGap: chevron.left - ecosystem.right, roadmapGap: roadmap.left - chevron.right,
        toggleWidth: target.width, toggleHeight: target.height,
      };
    });

    assert.equal(geometry.overlap, false);
    assert.ok(Math.abs(geometry.specRight - geometry.headerRight) < 1, JSON.stringify(geometry));
    assert.ok(geometry.arrowGap >= 3, JSON.stringify(geometry));
    assert.ok(geometry.chevronGap > 0 && geometry.chevronGap < geometry.linkGap / 2, JSON.stringify(geometry));
    assert.ok(Math.abs(geometry.linkGap - geometry.ecosystemGap) < 1, JSON.stringify(geometry));
    assert.ok(Math.abs(geometry.linkGap - geometry.roadmapGap) < 10, JSON.stringify(geometry));
    assert.ok(geometry.toggleWidth >= 44 && geometry.toggleHeight >= 44, JSON.stringify(geometry));
    for (const name of ['X: @isn_lang', 'Reddit subreddit: r/isn_lang', 'Reddit account: u/isn_lang']) {
      assert.equal(await page.locator('.footer-social').getByRole('link', { name, exact: true }).count(), 1);
    }
    const footer = page.locator('.site-footer');
    assert.match(await footer.getByRole('link', { name: 'Support', exact: true }).getAttribute('href'), /^\/roadmap\/#/);
    const licence = footer.getByText('Code and text under the MIT licence', { exact: true });
    assert.equal(await licence.evaluate((el) => el.closest('a, ul') === null), true);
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
