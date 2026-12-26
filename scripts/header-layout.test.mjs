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

for (const mobile of [false, true]) {
  for (const width of [320, 390]) {
    test(`public pages stay within ${width}px with ${mobile ? 'touch' : 'classic scrollbars'}`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        for (const path of ['/', '/learn/', '/install/', '/ecosystem/', '/visn/', '/roadmap/', '/changelog/', '/404.html']) {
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
