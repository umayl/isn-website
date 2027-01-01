// Reads the VISN example from isn-lang/visn's README with `visn scene` and
// writes the scenes to src/content/visn-scene.json, which the VISN page
// draws. The build never runs visn; run this when the example or visn moves:
//   VISN_BIN=path/to/visn node scripts/sync-visn-scene.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const BIN = process.env.VISN_BIN;
if (!BIN) {
  console.error('Set VISN_BIN to a visn binary.');
  process.exit(1);
}
const REV = process.env.VISN_REV ?? '';

// The first view in isn-lang/visn's README, with `height` bound by the program.
const source = `height(timeₜ) {
    [0ₜ ⇒ 5ₜ] : 10 - time,
}

mint: { r: 0.6, g: 1, b: 0.8 }
red: { r: 1, g: 0, b: 0 }

ball_view(xₜ, timeₜ) {
    [⇒] : {
        mark: dot,
        y: height(timeₜ),
        fill: mint,
    },
    [xₜ + 2ₜ] : {
        fill: red,
    },
}
`;
const query = 'ball_view(0_t, 0_t)';
const num = (v) => (v?.kind === 'number' ? { key: v.value.key, float: v.value.float, line: v.from?.line ?? null } : null);

const frames = ['0', '1', '2', '3', '4'].map((at) => {
  const atQuery = `ball_view(0_t, (${at})_t)`;
  const out = JSON.parse(execFileSync(BIN, ['scene'], { input: JSON.stringify({ source, query: atQuery, at }), encoding: 'utf8' }));
  if (out.diagnostics?.length) throw new Error(`visn scene at ${at}: ${JSON.stringify(out.diagnostics)}`);
  return {
    at,
    query: atQuery,
    dimensions: out.dimensions,
    marks: out.marks.map((m) => ({
      mark: m.mark,
      line: m.from?.line ?? null,
      y: num(m.y),
      x: m.x.kind,
      size: m.size.kind,
      fill: m.fill.kind === 'rgb' ? { r: m.fill.r.float, g: m.fill.g.float, b: m.fill.b.float, line: m.fill.from?.line ?? null } : null,
    })),
  };
});

writeFileSync(new URL('../src/content/visn-scene.json', import.meta.url), `${JSON.stringify({ visn: REV, source, query, frames }, null, 2)}\n`);
console.log(`Wrote ${frames.length} scenes to src/content/visn-scene.json`);
