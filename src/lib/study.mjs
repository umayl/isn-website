// Reads every sheet of the concept study (/study/) ahead of time with the
// reference reader, so the page only ever shows the reader's own answers.
import { scenes, series, sheets } from '../content/study.mjs';

const grid = ([min, max, den]) => {
  const out = [];
  for (let k = Math.round(min * den); k <= Math.round(max * den); k++) out.push(k / den);
  return out;
};

const num = (v) => (v?.type === 'number' ? v : null);
// `0.5` → `0.5ₜ`; ∞ stays as it is.
const anchor = (v) => (v.key === 'inf' || v.key === '-inf' ? v.display : `${v.display}ₜ`);

function callText(call) {
  const args = call.arguments.map((a) => {
    const v = a.reading?.value;
    if (!v) return '…';
    return a.anchor && v.type === 'number' ? anchor(v) : v.display;
  });
  return `${call.stream}(${args.join(', ')})`;
}

function scopeText(scope) {
  if (!scope) return null;
  const lo = num(scope.lo), hi = num(scope.hi);
  if (!lo && !hi) return null;
  const a = lo && lo.key !== '-inf' ? anchor(lo) : '';
  const b = hi && hi.key !== 'inf' ? anchor(hi) : '';
  return `[${a}${a ? ' ' : ''}⇒${b ? ' ' : ''}${b}]`;
}

// One point of one row: the value, the line that supplied it and, when the
// request asked for it, the chain of calls that produced it.
function point(response) {
  const r = response.reading;
  if (!r || r.kind !== 'value') return { k: r?.kind ?? 'none' };
  const v = r.value;
  const p = { k: 'value', line: r.from?.line ?? null };
  if (v.type === 'number') {
    p.v = v.float;
    p.d = v.display;
    p.x = v.key;
  } else if (v.type === 'block') {
    p.e = v.entries.map((e) => [e.key, e.reading.kind === 'value' ? e.reading.value.display : 'no value', e.reading.from?.line ?? null, num(e.reading.value)?.float ?? null]);
  } else {
    p.d = v.display;
  }
  const calls = response.execution?.calls;
  if (calls?.length) {
    const chain = [];
    for (let i = 0; i !== null && i !== undefined && chain.length < 64; i = calls[i].direct_result) chain.push(calls[i]);
    p.chain = chain.map((c) => c.scope?.span?.line).filter(Boolean);
    const leaf = chain.at(-1);
    p.call = callText(leaf);
    p.scope = scopeText(leaf.scope);
    const bound = (v) => (num(v) && !['inf', '-inf'].includes(v.key) ? v.float : null);
    if (leaf.scope) p.s = [bound(leaf.scope.lo), bound(leaf.scope.hi)];
  }
  return p;
}

export async function readStudy(reader) {
  const problems = [];
  const out = {};
  await Promise.all(Object.entries(series).map(async ([id, s]) => {
    const { source } = sheets[s.sheet];
    const ts = grid(s.grid);
    out[id] = {
      sheet: s.sheet,
      t: ts,
      rows: await Promise.all(s.rows.map(async (row) => ({
        name: row.name,
        label: row.label,
        points: await Promise.all(ts.map(async (t) => {
          const at = String(t);
          const response = await reader.read({ source, query: row.query(at), at, ...(row.execution ? { execution: true } : {}) });
          for (const d of response.diagnostics) {
            if (d.severity === 'error') problems.push(`study ${s.sheet}: ${row.query(at)} at ${at}: ${d.message}`);
          }
          return point(response);
        })),
      }))),
    };
  }));
  for (const scene of scenes) {
    if (scene.series && !out[scene.series]) problems.push(`study scene ${scene.id}: no series ${scene.series}`);
  }
  return { readings: out, problems: [...new Set(problems)] };
}
