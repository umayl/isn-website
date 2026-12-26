import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OPEN_LICENSES = new Set(JSON.parse(readFileSync(new URL('./open-licenses.json', import.meta.url), 'utf8')).licenses);
const sha = (s) => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s);
const name = (s) => typeof s === 'string' && /^[A-Za-z0-9_.-]+$/.test(s) && s !== '.' && s !== '..';
const validPath = (s) => typeof s === 'string' && s.endsWith('.isn') &&
  s.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\u0000-\u001f\u007f\\]/.test(part));
const maxBytes = 1024 * 1024;
const repoPath = (owner, repo) => `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
const failures = new WeakMap();
const phases = new Set(['configuration', 'discovery', 'repository', 'commit', 'license', 'tree',
  'blob', 'checker', 'avatar', 'validation', 'publication', 'generation']);
const categories = new Set(['usage', 'http', 'transport', 'timeout', 'invalid-data', 'execution', 'filesystem', 'unexpected']);

function failure(phase, category, message, status) {
  const error = new Error(message);
  failures.set(error, {
    phase: phases.has(phase) ? phase : 'generation',
    category: categories.has(category) ? category : 'unexpected',
    ...(Number.isInteger(status) && status >= 0 && status <= 599 ? { status } : {}),
  });
  return error;
}

function assert(condition, message, phase = 'validation') {
  if (!condition) throw failure(phase, 'invalid-data', message);
}

async function during(phase, category, operation) {
  try {
    return await operation();
  } catch (error) {
    if (failures.has(error)) throw error;
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw failure(phase, timedOut ? 'timeout' : category, 'community index operation failed');
  }
}

export function formatFailure(error) {
  const info = failures.get(error) ?? { phase: 'generation', category: 'unexpected' };
  return `Community index generation failed: phase=${info.phase} category=${info.category}${info.status === undefined ? '' : ` status=${info.status}`}. Existing output kept.`;
}

function avatarURL(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://avatars.githubusercontent.com' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateIndex(index) {
  assert(index && index.version === 1 && Array.isArray(index.views), 'invalid index');
  assert(index.generatedAt === undefined || (typeof index.generatedAt === 'string' &&
    Number.isFinite(Date.parse(index.generatedAt)) && new Date(index.generatedAt).toISOString() === index.generatedAt), 'invalid generation time');
  const seen = new Set();
  for (const view of index.views) {
    assert(view && name(view.owner) && name(view.repository) && validPath(view.path), 'invalid view identity');
    assert(sha(view.commit) && OPEN_LICENSES.has(view.license), 'invalid commit or licence');
    assert(Number.isSafeInteger(view.stars) && view.stars >= 0 && avatarURL(view.avatar), 'invalid repository metadata');
    assert(view.check === 'pass' || view.check === 'fail', 'invalid check result');
    if (view.avatarImage !== undefined) avatarBytes(view.avatarImage);
    const key = `${view.owner.toLowerCase()}/${view.repository.toLowerCase()}/${view.path}`;
    assert(!seen.has(key), 'duplicate view');
    seen.add(key);
  }
  return index;
}

// The injected transport returns {status, body}; no request is made on import.
export async function generateIndex({ request, check, avatar, now }) {
  assert(typeof request === 'function' && typeof check === 'function', 'transport and checker required');
  async function get(path, phase, allow404 = false) {
    const response = await during(phase, 'transport', () => request(path));
    if (allow404 && response?.status === 404) return null;
    if (Number.isInteger(response?.status) && response.status >= 100 && response.status <= 599 && response.status !== 200) {
      throw failure(phase, 'http', 'GitHub request failed', response.status);
    }
    assert(response?.status === 200 && response.body && typeof response.body === 'object', 'invalid GitHub response', phase);
    return response.body;
  }

  const candidates = [];
  let total;
  for (let page = 1; ; page++) {
    const result = await get(`/search/repositories?q=topic%3Avisn-view%20fork%3Atrue&per_page=100&page=${page}`, 'discovery');
    assert(result.incomplete_results === false && Number.isSafeInteger(result.total_count) &&
      result.total_count >= 0 && result.total_count <= 1000 && Array.isArray(result.items), 'incomplete repository search', 'discovery');
    if (total === undefined) total = result.total_count;
    assert(result.total_count === total && result.items.length === Math.min(100, total - candidates.length), 'repository search changed during pagination', 'discovery');
    candidates.push(...result.items);
    if (candidates.length === total) break;
  }

  const seenRepos = new Set();
  const avatars = new Map();
  const views = [];
  for (const candidate of candidates) {
    assert(name(candidate?.owner?.login) && name(candidate?.name), 'invalid search repository', 'discovery');
    const base = repoPath(candidate.owner.login, candidate.name);
    const repo = await get(base, 'repository');
    assert(name(repo.owner?.login) && name(repo.name) &&
      repo.owner.login.toLowerCase() === candidate.owner.login.toLowerCase() &&
      repo.name.toLowerCase() === candidate.name.toLowerCase(), 'repository identity changed', 'repository');
    const repoKey = `${repo.owner.login.toLowerCase()}/${repo.name.toLowerCase()}`;
    assert(!seenRepos.has(repoKey), 'duplicate repository in search', 'discovery');
    seenRepos.add(repoKey);
    assert(typeof repo.private === 'boolean' && Array.isArray(repo.topics), 'missing repository visibility or topics', 'repository');
    if (repo.private || !repo.topics.includes('visn-view')) continue;
    assert(typeof repo.default_branch === 'string' && repo.default_branch.length > 0 &&
      Number.isSafeInteger(repo.stargazers_count) && repo.stargazers_count >= 0 && avatarURL(repo.owner.avatar_url), 'missing repository metadata', 'repository');
    const commit = await get(`${base}/commits/${encodeURIComponent(repo.default_branch)}`, 'commit');
    assert(sha(commit.sha) && sha(commit.commit?.tree?.sha), 'invalid commit', 'commit');
    const license = await get(`${base}/license?ref=${commit.sha}`, 'license', true);
    if (!license || !OPEN_LICENSES.has(license.license?.spdx_id)) continue;
    const tree = await get(`${base}/git/trees/${commit.commit.tree.sha}?recursive=1`, 'tree');
    assert(tree.sha === commit.commit.tree.sha && tree.truncated === false && Array.isArray(tree.tree), 'incomplete repository tree', 'tree');
    const paths = new Set();
    for (const entry of tree.tree) {
      assert(entry && typeof entry.path === 'string' && ['blob', 'tree', 'commit'].includes(entry.type) &&
        typeof entry.mode === 'string', 'invalid tree entry', 'tree');
      if (entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode) || !entry.path?.endsWith('.isn')) continue;
      assert(validPath(entry.path) && sha(entry.sha) && Number.isSafeInteger(entry.size) && entry.size >= 0 && entry.size <= maxBytes, 'invalid view blob', 'tree');
      assert(!paths.has(entry.path), 'duplicate path in tree', 'tree');
      paths.add(entry.path);
      const blob = await get(`${base}/git/blobs/${entry.sha}`, 'blob');
      assert(blob.sha === entry.sha && blob.encoding === 'base64' && typeof blob.content === 'string' &&
        Number.isSafeInteger(blob.size) && blob.size === entry.size, 'invalid blob response', 'blob');
      const encoded = blob.content.replace(/[\r\n]/g, '');
      assert(encoded.length === 4 * Math.ceil(entry.size / 3) &&
        /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded), 'invalid blob encoding', 'blob');
      const bytes = Buffer.from(encoded, 'base64');
      assert(bytes.length === entry.size && createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') === entry.sha, 'blob content mismatch', 'blob');
      const result = await during('checker', 'execution', () => check(bytes));
      assert(result === 'pass' || result === 'fail', 'checker did not return a result', 'checker');
      if (avatar && !avatars.has(repo.owner.avatar_url)) {
        const image = await during('avatar', 'transport', () => avatar(repo.owner.avatar_url));
        avatarBytes(image, 'avatar');
        avatars.set(repo.owner.avatar_url, image);
      }
      views.push({
        owner: repo.owner.login, repository: repo.name, path: entry.path, commit: commit.sha,
        license: license.license.spdx_id, stars: repo.stargazers_count, avatar: repo.owner.avatar_url, check: result,
        ...(avatar ? { avatarImage: avatars.get(repo.owner.avatar_url) } : {}),
      });
    }
  }
  views.sort((a, b) => {
    const ak = `${a.owner.toLowerCase()}/${a.repository.toLowerCase()}/${a.path}`;
    const bk = `${b.owner.toLowerCase()}/${b.repository.toLowerCase()}/${b.path}`;
    return ak < bk ? -1 : ak > bk ? 1 : 0;
  });
  return validateIndex({ version: 1, ...(now ? { generatedAt: now() } : {}), views });
}

export function githubTransport(fetcher = fetch, token) {
  return async (path) => {
    assert(typeof path === 'string' && path.startsWith('/') && !path.startsWith('//'), 'invalid API path');
    const url = new URL(path, 'https://api.github.com');
    assert(url.origin === 'https://api.github.com', 'invalid API origin');
    const response = await fetcher(url, {
      redirect: 'error',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(30000),
    });
    return { status: response.status, body: response.status === 200 ? await response.json() : null };
  };
}

export function avatarBytes(image, phase = 'validation') {
  assert(image && ['image/png', 'image/jpeg'].includes(image.type) &&
    typeof image.content === 'string' && image.content.length <= 4 * Math.ceil(65536 / 3), 'invalid avatar image', phase);
  const bytes = Buffer.from(image.content, 'base64');
  assert(bytes.length > 0 && bytes.length <= 65536 && bytes.toString('base64') === image.content, 'invalid avatar encoding', phase);
  assert(image.type === 'image/png'
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255, 'invalid avatar format', phase);
  return bytes;
}

export function avatarTransport(fetcher = fetch) {
  return async (value) => {
    assert(avatarURL(value), 'invalid avatar origin', 'avatar');
    const url = new URL(value);
    url.searchParams.set('s', '48');
    const response = await during('avatar', 'transport', () => fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(30000) }));
    if (response.status !== 200) throw failure('avatar', 'http', 'avatar request failed', response.status);
    const type = response.headers.get('content-type')?.split(';')[0];
    assert(['image/png', 'image/jpeg'].includes(type), 'unsupported avatar format', 'avatar');
    const parts = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > 65536) throw failure('avatar', 'invalid-data', 'avatar too large');
      parts.push(part);
    }
    const image = { type, content: Buffer.concat(parts).toString('base64') };
    avatarBytes(image, 'avatar');
    return image;
  };
}

export function readerCheck(binary, workingDirectory, run = spawnSync) {
  const directory = resolve(workingDirectory, '.cache', 'community-index');
  try {
    mkdirSync(directory, { recursive: true });
  } catch {
    throw failure('checker', 'filesystem', 'cannot prepare reader input');
  }
  return (bytes) => {
    const file = resolve(directory, `${randomUUID()}.isn`);
    let created = false;
    try {
      writeFileSync(file, bytes, { flag: 'wx', mode: 0o600 });
      created = true;
      const env = Object.fromEntries(['PATH', 'SystemRoot', 'WINDIR'].filter((key) => process.env[key]).map((key) => [key, process.env[key]]));
      let result;
      try {
        result = run(binary, ['check', file], {
          cwd: directory, env, stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30000, maxBuffer: 1024 * 1024, windowsHide: true,
        });
      } catch {
        throw failure('checker', 'execution', 'isn check did not complete successfully');
      }
      if (result.error || result.signal || ![0, 1].includes(result.status)) {
        throw failure('checker', result.error?.code === 'ETIMEDOUT' ? 'timeout' : 'execution',
          'isn check did not complete successfully', result.status);
      }
      return result.status === 0 ? 'pass' : 'fail';
    } catch (error) {
      if (failures.has(error)) throw error;
      throw failure('checker', 'filesystem', 'cannot prepare reader input');
    } finally {
      if (created) {
        try {
          unlinkSync(file);
        } catch {
          throw failure('checker', 'filesystem', 'cannot remove reader input');
        }
      }
    }
  };
}

export function writeIndex(index, output) {
  validateIndex(index);
  try {
    const destination = resolve(output);
    const staging = `${destination}.${randomUUID()}.new`;
    let created = false;
    try {
      writeFileSync(staging, `${JSON.stringify(index, null, 2)}\n`, { flag: 'wx' });
      created = true;
      renameSync(staging, destination);
      created = false;
    } finally {
      if (created) unlinkSync(staging);
    }
  } catch {
    throw failure('publication', 'filesystem', 'cannot publish community index');
  }
}

export async function runCLI(args, {
  request = githubTransport(fetch, process.env.GITHUB_TOKEN), check, avatar = avatarTransport(),
  now = () => new Date().toISOString(), log = console.log, error: report = console.error,
} = {}) {
  try {
    const [permission, output, binary, ...extra] = args;
    if (!(permission === '--allow-network' && output && binary && extra.length === 0)) {
      throw failure('configuration', 'usage', 'invalid command arguments');
    }
    const checker = /[\\/]/.test(binary) ? resolve(binary) : binary;
    const index = await generateIndex({
      request, check: check ?? readerCheck(checker, process.cwd()), avatar, now,
    });
    writeIndex(index, output);
    log(`wrote ${index.views.length} community view${index.views.length === 1 ? '' : 's'}`);
    return 0;
  } catch (error) {
    report(formatFailure(error));
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCLI(process.argv.slice(2));
}
