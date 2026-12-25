// Self-hosted faces. Notation needs one face that draws ⇒, ₜ, ∞, · and
// superscripts, or columns of code drift.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';

export const FACE = {
  family: 'Victor Mono', file: 'VictorMono[wght].ttf', licence: 'OFL-VictorMono.txt', out: 'victor-mono', weight: [400, 600],
  // Metrics of a local stand-in, so the swap to the web font barely moves text.
  fallback: { local: ['Consolas', 'Menlo', 'DejaVu Sans Mono', 'Courier New'], upm: 2048, avg: 1229 },
};

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const unescape = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (e, n) => (
  n[0] === '#' ? String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10)) : ENTITIES[n] ?? e
));

const licenceFile = (out, file, dir) => ({
  name: `${out}-licence.txt`, data: readFileSync(new URL(file, dir), 'utf8'),
});

export async function buildEditorialFonts(pages, dir) {
  const html = pages.join('\n').replace(/<script\b[\s\S]*?<\/script>/g, '');
  const textOf = (pattern) => [...html.matchAll(pattern)].map(([, text]) => unescape(text.replace(/<[^>]+>/g, ''))).join('');
  // Bodoni is only used for headings, ordered-list markers and coordinates.
  // Limit italics to the marked prose, not the diagram elements (also <i>).
  const display = ` 0123456789-.−${textOf(/<h[1-3]\b[^>]*>(.*?)<\/h[1-3]>/gs)}`;
  const italic = ` ${textOf(/<(?:i|em)>(.*?)<\/(?:i|em)>/gs)}`;
  const faces = [
    { family: 'Newsreader', file: 'Newsreader.ttf', out: 'newsreader', text: `${ASCII}·ÀÇÉàéèêëîïôùûüœ‘’“”–—−`, opsz: 18 },
    { family: 'Newsreader', file: 'Newsreader-Italic.ttf', out: 'newsreader-italic', text: italic, opsz: 18, style: 'italic' },
    { family: 'Bodoni Moda', file: 'BodoniModa.ttf', out: 'bodoni-moda', text: display, opsz: 40 },
  ];
  return Promise.all(faces.map(async ({ family, file, out, text, opsz, style = 'normal' }) => {
    const data = await subsetFont(readFileSync(new URL(file, dir)), text, {
      targetFormat: 'woff2', variationAxes: { opsz, wght: 400 },
    });
    return {
      name: `${out}.woff2`, data,
      css: `@font-face{font-family:"${family}";src:url("{{font}}") format("woff2");font-weight:400;font-style:${style};font-display:swap}`,
      licence: style === 'normal' ? licenceFile(out, `OFL-${file.replace('.ttf', '')}.txt`, dir) : null,
    };
  }));
}

function table(buf, tag) {
  const n = buf.readUInt16BE(4);
  for (let i = 0; i < n; i++) {
    const rec = 12 + 16 * i;
    if (buf.toString('latin1', rec, rec + 4) === tag) return buf.readUInt32BE(rec + 8);
  }
  throw new Error(`no ${tag} table`);
}

function metrics(buf, fallback) {
  const upm = buf.readUInt16BE(table(buf, 'head') + 18);
  const hhea = table(buf, 'hhea');
  const ascender = buf.readInt16BE(hhea + 4), descender = buf.readInt16BE(hhea + 6), lineGap = buf.readInt16BE(hhea + 8);
  const avg = buf.readInt16BE(table(buf, 'OS/2') + 2);
  const size = (avg / upm) / (fallback.avg / fallback.upm);
  const p = (v) => `${(v * 100).toFixed(2)}%`;
  return { size: p(size), ascent: p(ascender / upm / size), descent: p(-descender / upm / size), gap: p(lineGap / upm / size) };
}

// Characters set in the notation face: text inside code, pre, kbd or samp,
// or inside anything with the class `nt`.
const MONO_TAGS = new Set(['code', 'pre', 'kbd', 'samp']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

export function notationText(html) {
  const chars = new Set();
  const stack = [false];
  const body = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = /<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[3] !== undefined) {
      if (!stack.at(-1)) continue;
      const text = unescape(m[3]);
      for (const c of text) if (!/\s/.test(c)) chars.add(c);
      continue;
    }
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') { stack.pop(); continue; }
    if (VOID.has(tag) || m[0].endsWith('/>')) continue;
    const cls = /\bclass="([^"]*)"/.exec(m[2])?.[1].split(/\s+/) ?? [];
    stack.push(stack.at(-1) || MONO_TAGS.has(tag) || cls.includes('nt'));
  }
  return chars;
}

// Subsets the face to what the pages set in it. Returns the woff2, its
// @font-face rules (with `{{font}}` where the hashed file name goes), and any
// character the face cannot draw.
export async function buildFont(pages, dir) {
  const need = new Set(ASCII);
  for (const html of pages) for (const ch of notationText(html)) need.add(ch);
  const src = readFileSync(new URL(FACE.file, dir));
  const { Blob, Face } = await import('harfbuzzjs');
  const have = new Set(new Face(new Blob(src), 0).collectUnicodes());
  const missing = [...need].filter((ch) => !have.has(ch.codePointAt(0)))
    .map((ch) => `${ch} (U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`);
  const data = await subsetFont(src, [...need].join(''), {
    targetFormat: 'woff2',
    variationAxes: { wght: { min: FACE.weight[0], max: FACE.weight[1] } },
  });
  const m = metrics(src, FACE.fallback);
  // The licence travels with the subset, as the OFL asks.
  const licence = licenceFile(FACE.out, FACE.licence, dir);
  const notice = licence.data.split('\n')[0].trim().replace(/\*\//g, '');
  const css = [
    `/* ${FACE.family}: ${notice}. Licensed under the SIL Open Font License 1.1: ${licence.name} */`,
    `@font-face{font-family:"${FACE.family}";src:url("{{font}}") format("woff2");font-weight:${FACE.weight[0]} ${FACE.weight[1]};font-style:normal;font-display:swap}`,
    `@font-face{font-family:"${FACE.family} fallback";src:${FACE.fallback.local.map((l) => `local("${l}")`).join(',')};size-adjust:${m.size};ascent-override:${m.ascent};descent-override:${m.descent};line-gap-override:${m.gap}}`,
    `:root{--font-notation:"${FACE.family}","${FACE.family} fallback",ui-monospace,monospace}`,
  ].join('\n');
  return { name: `${FACE.out}.woff2`, data, css, licence, missing, count: need.size };
}
