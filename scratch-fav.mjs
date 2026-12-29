import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const INK = '#0c0e12', BLUE = '#1f44f0', PAPER = '#fbfbfc';
const wrap = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${b}</svg>`;
const C = {
  control: readFileSync('static/favicon.svg', 'utf8'),
  'A-bracket-arrow': wrap(`<rect x=".5" y=".5" width="31" height="31" rx="7" fill="${PAPER}" stroke="${INK}" stroke-opacity=".18"/><path d="M10 6H6v20h4M22 6h4v20h-4" fill="none" stroke="${INK}" stroke-width="3"/><path d="M10 13h9M10 19h9" stroke="${BLUE}" stroke-width="2.5"/><path d="M16.5 9.5 22.5 16l-6 6.5" fill="none" stroke="${BLUE}" stroke-width="2.75"/>`),
  'B-scope-on-axis': wrap(`<rect x=".5" y=".5" width="31" height="31" rx="7" fill="${PAPER}" stroke="${INK}" stroke-opacity=".18"/><rect x="10" y="9" width="17" height="9" fill="${BLUE}"/><path d="M4 23.5h24" stroke="${INK}" stroke-width="3"/><path d="M10 18v9" stroke="${INK}" stroke-width="3"/>`),
  'C-instant-scope': wrap(`<rect width="32" height="32" rx="7" fill="${BLUE}"/><path d="M11 7H7v18h4M21 7h4v18h-4" fill="none" stroke="#fff" stroke-width="3"/><circle cx="16" cy="16" r="3.5" fill="#fff"/>`),
};
for (const [k, v] of Object.entries(C)) writeFileSync(`${OUT}/${k}.svg`, v);
const uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
const tab = (bg, fg, act, s, size) => `<div style="display:flex;align-items:center;gap:8px;height:${size + 18}px;padding:0 12px;background:${act};color:${fg};border-radius:8px 8px 0 0;font:12px system-ui;width:200px"><img src="${uri(s)}" width="${size}" height="${size}">ISN · Interval-Scoped…</div>`;
const strip = (bg, fg, act, s, size) => `<div style="background:${bg};padding:8px 8px 0;display:inline-block">${tab(bg, fg, act, s, size)}</div>`;
const rows = Object.entries(C).map(([k, s]) => `<tr><th>${k}</th>
<td>${strip('#dee1e6', '#1f1f1f', '#ffffff', s, 16)}</td><td>${strip('#202124', '#e8eaed', '#35363a', s, 16)}</td>
<td>${strip('#dee1e6', '#1f1f1f', '#ffffff', s, 32)}</td><td>${strip('#202124', '#e8eaed', '#35363a', s, 32)}</td>
<td><canvas data-s="${encodeURIComponent(s)}" width="128" height="64"></canvas></td></tr>`).join('');
const page = await (await chromium.launch({ channel: 'msedge' })).newPage({ deviceScaleFactor: 1, viewport: { width: 1200, height: 400 } });
await page.setContent(`<body style="margin:16px;font:13px system-ui;background:#fff"><table cellspacing="10"><tr><th></th><th>16px light tabs</th><th>16px dark tabs</th><th>32px light</th><th>32px dark</th><th>16px raster ×4, light | dark</th></tr>${rows}</table>
<script>for (const c of document.querySelectorAll('canvas')) { const i = new Image(); i.onload = () => { const o = new OffscreenCanvas(16,16), x = o.getContext('2d'); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
 for (const [dx, bg] of [[0,'#ffffff'],[64,'#35363a']]) { x.clearRect(0,0,16,16); x.fillStyle = bg; x.fillRect(0,0,16,16); x.drawImage(i,0,0,16,16); g.drawImage(o,0,0,16,16,dx,0,64,64); } c.dataset.done = 1; }; i.src = 'data:image/svg+xml,' + c.dataset.s; }</script></body>`);
await page.waitForFunction(() => [...document.querySelectorAll('canvas')].every((c) => c.dataset.done));
await page.locator('table').screenshot({ path: `${OUT}/favicon-comparison.png` });
await page.context().browser().close();
console.log('ok');
