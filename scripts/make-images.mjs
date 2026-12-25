// Renders the static images: favicon.ico (a PNG inside an ICO) from
// static/favicon.svg, and the 1200×630 social cards in static/og/.
//   node scripts/make-images.mjs
// Run again when a page title or the mark changes; the output is committed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const ROOT = new URL('../', import.meta.url);
const out = (p) => new URL(`static/${p}`, ROOT);
const font = (f) => `url(data:font/ttf;base64,${readFileSync(new URL(`fonts/${f}`, ROOT)).toString('base64')})`;

const CARDS = {
  home: ['Interval-Scoped Notation', 'One notation for smooth and sudden change.'],
  learn: ['Learn', 'ISN in seven steps.'],
  install: ['Install', 'Install the reader.'],
  ecosystem: ['Ecosystem', 'One core, the projects built on it.'],
  visn: ['VISN', 'A view is a stream.'],
  roadmap: ['Roadmap', 'Every value, accounted for.'],
  changelog: ['Changelog', 'What changed, and when.'],
};

const card = (kicker, title) => `<!doctype html><style>
@font-face{font-family:IS;src:${font('InstrumentSans.ttf')};font-stretch:75% 100%;font-weight:400 700}
@font-face{font-family:VM;src:${font('VictorMono[wght].ttf')};font-weight:100 700}
body{margin:0;width:1200px;height:630px;background:#f1f2f4;color:#0c0e12;font-family:IS;position:relative;overflow:hidden}
p{margin:0}
.k{position:absolute;left:80px;top:72px;font-size:22px;letter-spacing:.14em;text-transform:uppercase;color:#5e6573;display:flex;gap:18px;align-items:center}
.k:before{content:"";width:48px;border-top:2px solid #0c0e12}
h1{position:absolute;left:80px;top:130px;width:780px;margin:0;font-size:92px;line-height:.95;letter-spacing:-.035em;font-weight:600;font-stretch:82%}
.axis{position:absolute;left:0;right:0;top:470px;border-top:2px solid #0c0e12}
.tick{position:absolute;top:470px;width:2px;height:12px;background:#5e6573}
.bar{position:absolute;top:404px;height:40px;background:#d2d6dd}
.won{background:#1f44f0}
.i{position:absolute;left:836px;top:340px;width:2px;height:130px;background:#0c0e12}
.d{position:absolute;left:828px;top:462px;width:16px;height:16px;background:#0c0e12;transform:rotate(45deg)}
.t{position:absolute;left:870px;top:492px;font:200 96px/1 VM;color:#1b3bd6;letter-spacing:-.04em}
.m{position:absolute;left:80px;bottom:56px;font:600 30px/1 IS;font-stretch:82%;display:flex;gap:14px;align-items:center}
.m i{width:14px;height:14px;background:#1f44f0;transform:rotate(45deg)}
</style><p class="k">${kicker}</p><h1>${title}</h1>
<i class="bar" style="left:0;width:836px"></i><i class="bar won" style="left:836px;right:0;top:416px"></i>
<div class="axis"></div>${Array.from({ length: 13 }, (_, i) => `<i class="tick" style="left:${i * 100}px"></i>`).join('')}
<i class="i"></i><i class="d"></i><p class="t">2ₜ</p><p class="m"><i></i>isn-lang.org</p>`;

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
mkdirSync(out('og'), { recursive: true });
for (const [slug, [k, t]] of Object.entries(CARDS)) {
  await page.setContent(card(k, t));
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(out(`og/${slug}.png`), await page.screenshot({ type: 'png' }));
}
await page.setViewportSize({ width: 32, height: 32 });
await page.setContent(`<style>body{margin:0}</style>${readFileSync(out('favicon.svg'), 'utf8').replace('<svg ', '<svg width="32" height="32" ')}`);
const png = await page.screenshot({ type: 'png', omitBackground: true });
await browser.close();

// An ICO with one 32×32 PNG entry.
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head.writeUInt8(32, 6); head.writeUInt8(32, 7); head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
writeFileSync(out('favicon.ico'), Buffer.concat([head, png]));
console.log('Wrote static/favicon.ico and', Object.keys(CARDS).length, 'cards in static/og/');
