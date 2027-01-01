// Every sheet the concept study (/study/) presents as ISN must pass
// `isn check` with the reader on ISN_BIN (or `isn` on the PATH).
// Run: node --test scripts/study-snippets.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sheets } from '../src/content/study.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const bin = /[\\/]/.test(process.env.ISN_BIN ?? '') ? resolve(process.env.ISN_BIN) : process.env.ISN_BIN || 'isn';
const dir = join(ROOT, '.cache', 'study-check');

test('the study has ISN sheets to check', () => {
  assert.ok(Object.keys(sheets).length >= 5);
});

for (const [id, sheet] of Object.entries(sheets)) {
  test(`study sheet ${id} (${sheet.path.join('/')}) passes isn check`, () => {
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${id}.isn`);
    writeFileSync(file, sheet.source);
    try {
      const r = spawnSync(bin, ['check', file], { encoding: 'utf8', windowsHide: true });
      assert.ifError(r.error);
      assert.equal(r.status, 0, `isn check ${sheet.path.join('/')} exited ${r.status}:\n${r.stdout}${r.stderr}`);
    } finally {
      rmSync(file, { force: true });
    }
  });
}

// The page script must not carry ISN of its own: readings come from the
// build, and sheets from src/content/study.mjs.
test('the study script embeds no ISN source', () => {
  const js = readFileSync(join(ROOT, 'src', 'js', 'study.js'), 'utf8');
  assert.doesNotMatch(js, /\[[^\]\n]*(⇒|=>)[^\]\n]*\]\s*:/, 'a scope entry appears in src/js/study.js');
  assert.doesNotMatch(js, /_view\s*:/);
});
