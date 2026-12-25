// Self-hosted faces. Notation needs one face that draws â‡’, â‚œ, âˆž, Â· and
// superscripts, or columns of code drift.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';

export const FACE = {
  family: 'Victor Mono', file: 'VictorMono[wght].ttf', licence: 'OFL-VictorMono.txt', out: 'victor-mono', weight: [200, 600],
  // Local stand-ins, grouped by advance width (em) so each can be scaled to
  // Victor Mono's exactly and the swap to the web font rewraps no line.
  fallback: [
    { local: ['Consolas'], advance: 1126 / 2048 },
    { local: ['Menlo', 'DejaVu Sans Mono', 'Courier New'], advance: 1229 / 2048 },
  ],
};

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const unescape = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (e, n) => (
  n[0] === '#' ? String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10)) : ENTITIES[n] ?? e
));

const licenceFile = (out, file, dir) => ({
  name: `${out}-licence.txt`, data: readFileSync(new URL(file, dir), 'utf8'),
});

// The text faces: two static instances of Instrument Sans, one for reading
// (width 100, weight 400) and one condensed for display (width 82, weight 600),
// each with a metric-matched local fallback so the swap barely moves text.
export const TEXT_FACES = [
  { family: 'Instrument Sans', out: 'instrument-sans', axes: { wdth: 100, wght: 400 }, weight: 400 },
  { family: 'Instrument Sans Display', out: 'instrument-sans-display', axes: { wdth: 82, wght: 600 }, weight: 600 },
];
const TEXT_FILE = 'InstrumentSans.ttf';
// Size-adjust comes from the width of a sample line shaped in each instance,
// against the same line in Arial (regular, as the fallback face is drawn):
// 50.7515 em, measured with harfbuzz from Arial 7.00.
const SAMPLE = 'The quick brown fox jumps over the lazy dog. Interval-Scoped Notation reads values at every instant, 0123456789.';
const TEXT_FALLBACK = { local: ['Arial', 'Helvetica Neue', 'Helvetica', 'Liberation Sans'], sample: 50.7515 };

async function sampleWidth(src, axes) {
  const { Blob, Face, Font, Buffer, Variation, shape } = await import('harfbuzzjs');
  const face = new Face(new Blob(src), 0);
  const font = new Font(face);
  font.setVariations(Object.entries(axes).map(([tag, v]) => new Variation(tag, v)));
  const buf = new Buffer();
  buf.addText(SAMPLE);
  buf.guessSegmentProperties();
  shape(font, buf);
  return buf.getGlyphPositions().reduce((s, g) => s + g.xAdvance, 0) / face.upem;
}

export async function buildTextFonts(pages, dir) {
  const html = pages.join('\n').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
  const src = readFileSync(new URL(TEXT_FILE, dir));
  const { Blob, Face } = await import('harfbuzzjs');
  const have = new Set(new Face(new Blob(src), 0).collectUnicodes());
  const text = [...new Set(`${ASCII}â€˜â€™â€œâ€â€“â€”â€¦â€¢â†’â†—Ã—${unescape(html)}`)].filter((c) => have.has(c.codePointAt(0))).join('');
  const notice = readFileSync(new URL('OFL-InstrumentSans.txt', dir), 'utf8').split('\n')[0].trim().replace(/\*\//g, '');
  return Promise.all(TEXT_FACES.map(async ({ family, out, axes, weight }, i) => {
    const data = await subsetFont(src, text, { targetFormat: 'woff2', variationAxes: axes });
    const m = metrics(src, (await sampleWidth(src, axes)) / TEXT_FALLBACK.sample);
    return {
      name: `${out}.woff2`, data,
      css: [
        `/* ${family}: ${notice}. Licensed under the SIL Open Font License 1.1: instrument-sans-licence.txt */`,
        `@font-face{font-family:"${family}";src:url("{{font}}") format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`,
        `@font-face{font-family:"${family} fallback";src:${TEXT_FALLBACK.local.map((l) => `local("${l}")`).join(',')};size-adjust:${m.size};ascent-override:${m.ascent};descent-override:${m.descent};line-gap-override:${m.gap}}`,
      ].join('\n'),
      licence: i === 0 ? licenceFile('instrument-sans', 'OFL-InstrumentSans.txt', dir) : null,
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

// Overrides for a local fallback drawn size times larger than its own em.
function metrics(buf, size) {
  const upm = buf.readUInt16BE(table(buf, 'head') + 18);
  const hhea = table(buf, 'hhea');
  const ascender = buf.readInt16BE(hhea + 4), descender = buf.readInt16BE(hhea + 6), lineGap = buf.readInt16BE(hhea + 8);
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
  const upm = src.readUInt16BE(table(src, 'head') + 18);
  const { Blob: B, Face: F, Font } = await import('harfbuzzjs');
  const hb = new Font(new F(new B(src), 0));
  const advance = hb.glyphHAdvance(hb.nominalGlyph(48)) / upm;
  const fallbacks = FACE.fallback.map((g, i) => ({ ...g, name: `${FACE.family} fallback${i ? ` ${i + 1}` : ''}`, m: metrics(src, advance / g.advance) }));
  // The licence travels with the subset, as the OFL asks.
  const licence = licenceFile(FACE.out, FACE.licence, dir);
  const notice = licence.data.split('\n')[0].trim().replace(/\*\//g, '');
  const css = [
    `/* ${FACE.family}: ${notice}. Licensed under the SIL Open Font License 1.1: ${licence.name} */`,
    `@font-face{font-family:"${FACE.family}";src:url("{{font}}") format("woff2");font-weight:${FACE.weight[0]} ${FACE.weight[1]};font-style:normal;font-display:swap}`,
    ...fallbacks.map(({ name, local, m }) => `@font-face{font-family:"${name}";src:${local.map((l) => `local("${l}")`).join(',')};size-adjust:${m.size};ascent-override:${m.ascent};descent-override:${m.descent};line-gap-override:${m.gap}}`),
    `:root{--font-notation:"${FACE.family}",${fallbacks.map((f) => `"${f.name}"`).join(',')},ui-monospace,monospace}`,
  ].join('\n');
  return { name: `${FACE.out}.woff2`, data, css, licence, missing, count: need.size };
}
