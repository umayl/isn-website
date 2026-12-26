// Checks every sample against the reader and collects the verified readings
// the pages show. A mismatch stops the build.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { coordinates, queryFor } from './isn.mjs';

const errorsOf = (res) => res.diagnostics.filter((d) => d.severity === 'error');

function linesOf(reading) {
  if (!reading) return {};
  if (reading.kind === 'value' && reading.value.type === 'block') {
    return Object.fromEntries(reading.value.entries.map((e) => [e.key, e.reading.from?.line ?? null]));
  }
  const span = reading.from ?? reading.endpoint ?? null;
  return { _: span?.line ?? null };
}

export async function verify(reader, examples, { bin, workDir }) {
  const problems = [];
  const warnings = [];
  const out = {};
  await Promise.all(Object.entries(examples).map(async ([id, ex]) => {
    const fail = (msg) => problems.push(`${id} (${ex.file}): ${msg}`);
    const res = await reader.read({ source: ex.source });
    const codes = errorsOf(res).map((d) => d.code);
    for (const d of res.diagnostics) if (d.severity !== 'error') warnings.push(`${id}: ${d.severity} ${d.code}: ${d.message}`);
    if (ex.errors) {
      if (codes.join() !== ex.errors.join()) fail(`expected errors [${ex.errors}], the reader reported [${codes}]`);
    } else if (codes.length) {
      fail(`unexpected error ${codes.join(', ')}: ${errorsOf(res).map((d) => d.message).join('; ')}`);
    }
    const readings = await Promise.all((ex.readings ?? []).map(async (r) => {
      const query = r.query ?? queryFor(ex, r.at);
      const got = await reader.read({ source: ex.source, query, at: r.at });
      if (errorsOf(got).length) fail(`${query} at ${r.at}: ${errorsOf(got).map((d) => d.message).join('; ')}`);
      if (got.display !== r.display) fail(`${query} at ${r.at} reads \`${got.display}\`, the page says \`${r.display}\``);
      if (r.key && got.reading?.value?.key !== r.key) fail(`${query} at ${r.at} has key \`${got.reading?.value?.key}\`, the page says \`${r.key}\``);
      const lines = linesOf(got.reading);
      for (const [k, line] of Object.entries(r.lines ?? {})) {
        if (lines[k] !== line) fail(`${query} at ${r.at}: ${k === '_' ? 'the value' : k} comes from line ${lines[k]}, the page says line ${line}`);
      }
      return { ...r, query, reading: got.reading, got: got.display, lines };
    }));
    if (ex.sameAs) {
      const other = examples[ex.sameAs];
      for (const c of coordinates(other.axis)) {
        const [a, b] = await Promise.all([ex, other].map((e) => reader.read({ source: e.source, query: queryFor(e, c.at), at: c.at })));
        const sig = (x) => JSON.stringify([x.reading?.kind, x.display, linesOf(x.reading)]);
        if (sig(a) !== sig(b)) { fail(`reads ${a.display} at ${c.at}, but ${ex.sameAs} reads ${b.display}`); break; }
      }
    }
    let check = null;
    if (ex.errors) {
      check = runCheck(bin, ex, workDir);
      if (check.status !== 1) fail(`\`isn check ${ex.file}\` exited with ${check.status}, expected 1`);
    }
    out[id] = { ...ex, id, diagnostics: res.diagnostics, readings, check };
  }));
  return { verified: out, problems, warnings };
}

// The real command-line output of `isn check`, for samples that show it. The
// sample is written to a scratch folder under workDir and removed afterwards.
function runCheck(bin, ex, workDir) {
  mkdirSync(workDir, { recursive: true });
  const dir = mkdtempSync(join(workDir, 'check-'));
  try {
    writeFileSync(join(dir, ex.file), ex.source);
    const r = spawnSync(bin, ['check', ex.file], { cwd: dir, encoding: 'utf8', windowsHide: true });
    if (r.error) throw new Error(`cannot run \`${bin} check\`: ${r.error.message}`);
    return { status: r.status, output: (r.stdout + r.stderr).replace(/\r\n/g, '\n').trimEnd() };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
