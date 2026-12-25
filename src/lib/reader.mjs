// Talks to the reference reader: one `isn json` process per request. Answers
// are cached in one file per reader binary, keyed by the request, so a
// rebuild with the same reader runs nothing; call save() when done.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';

export function createReader({ bin, cacheDir = null, concurrency = Math.max(2, availableParallelism()) }) {
  let file = null;
  let cache = new Map();
  let dirty = false;
  if (cacheDir && existsSync(bin)) {
    const binHash = createHash('sha256').update(readFileSync(bin)).digest('hex').slice(0, 16);
    mkdirSync(cacheDir, { recursive: true });
    file = join(cacheDir, `${binHash}.json`);
    if (existsSync(file)) cache = new Map(Object.entries(JSON.parse(readFileSync(file, 'utf8'))));
  }
  const stats = { requests: 0, spawned: 0, cached: 0 };
  let active = 0;
  const waiting = [];

  const run = (body) => new Promise((resolve, reject) => {
    const child = spawn(bin, ['json'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const out = [], err = [];
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.on('error', (e) => reject(new Error(`cannot run \`${bin} json\`: ${e.message}. Set ISN_BIN to the reader.`)));
    child.on('close', (code) => {
      const text = Buffer.concat(out).toString('utf8');
      if (code !== 0) {
        reject(new Error(`\`${bin} json\` exited with ${code}: ${Buffer.concat(err).toString('utf8') || text}`));
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new Error(`\`${bin} json\` wrote something that is not JSON: ${text.slice(0, 200)}`));
      }
    });
    child.stdin.end(body);
  });

  const schedule = (job) => new Promise((resolve, reject) => {
    const go = () => {
      active++;
      job().then(resolve, reject).finally(() => {
        active--;
        const next = waiting.shift();
        if (next) next();
      });
    };
    if (active < concurrency) go();
    else waiting.push(go);
  });

  async function read(request) {
    stats.requests++;
    // Requests are written as UTF-8 bytes so that ₜ, ⇒ and · reach the reader intact.
    const body = Buffer.from(JSON.stringify(request), 'utf8');
    const key = file ? createHash('sha256').update(body).digest('hex') : null;
    if (key && cache.has(key)) {
      stats.cached++;
      return structuredClone(cache.get(key));
    }
    const response = await schedule(() => run(body));
    stats.spawned++;
    if (response.isn_json !== 0) {
      throw new Error(`the reader speaks isn_json ${response.isn_json}; this site was written for 0 (docs/json.md)`);
    }
    if (key) {
      cache.set(key, structuredClone(response));
      dirty = true;
    }
    return response;
  }

  function save() {
    if (file && dirty) writeFileSync(file, JSON.stringify(Object.fromEntries(cache)));
    dirty = false;
  }

  return { read, save, stats };
}
