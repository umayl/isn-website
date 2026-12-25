// The notation face, self-hosted and cut down to the characters the pages
// use. Notation needs one face that draws ⇒, ₜ, ∞, · and superscripts, or
// columns of code drift; system monospace faces do not reliably have ₜ.
//
// FACE is the only place the face is named. To change it, put the variable
// font and its licence in fonts/ and edit FACE: the build subsets it, writes
// its @font-face rules, and sets the custom property --font-notation, which
// site.css uses for code, pre, kbd, samp and .nt.
//
// Victor Mono (provisional) is OFL without a Reserved Font Name, so a subset
// keeps its name.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';

export const FACE = {
  family: 'Victor Mono', file: 'VictorMono[wght].ttf', licence: 'OFL-VictorMono.txt', out: 'victor-mono', weight: [400, 600],
  // Metrics of a local stand-in, so the swap to the web font barely moves text.
  fallback: { local: ['Consolas', 'Menlo', 'DejaVu Sans Mono', 'Courier New'], upm: 2048, avg: 1229 },
};

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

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
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

export function notationText(html) {
  const chars = new Set();
  const stack = [false];
  const body = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = /<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[3] !== undefined) {
      if (!stack.at(-1)) continue;
      const text = m[3].replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (e, n) => (n[0] === '#' ? String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10)) : ENTITIES[n] ?? e));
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
  const licence = { name: `${FACE.out}-licence.txt`, data: readFileSync(new URL(FACE.licence, dir), 'utf8') };
  const notice = licence.data.split('\n')[0].trim().replace(/\*\//g, '');
  const css = [
    `/* ${FACE.family}: ${notice}. Licensed under the SIL Open Font License 1.1: ${licence.name} */`,
    `@font-face{font-family:"${FACE.family}";src:url("{{font}}") format("woff2");font-weight:${FACE.weight[0]} ${FACE.weight[1]};font-style:normal;font-display:swap}`,
    `@font-face{font-family:"${FACE.family} fallback";src:${FACE.fallback.local.map((l) => `local("${l}")`).join(',')};size-adjust:${m.size};ascent-override:${m.ascent};descent-override:${m.descent};line-gap-override:${m.gap}}`,
    `:root{--font-notation:"${FACE.family}","${FACE.family} fallback",ui-monospace,monospace}`,
  ].join('\n');
  return { name: `${FACE.out}.woff2`, data, css, licence, missing, count: need.size };
}
