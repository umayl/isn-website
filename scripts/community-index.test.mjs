import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { avatarTransport, formatFailure, generateIndex, githubTransport, readerCheck, runCLI, validateIndex, writeIndex } from './community-index.mjs';
import { communityLibrary } from '../src/lib/community.mjs';
import library from '../src/pages/library.mjs';
import { examples } from '../src/content/examples.mjs';
import { shell } from '../src/layout.mjs';
import { checkSite } from '../src/lib/checks.mjs';

const commit = 'a'.repeat(40);
const tree = 'b'.repeat(40);
const source = Buffer.from('fake view\n');
const blob = createHash('sha1').update(`blob ${source.length}\0`).update(source).digest('hex');
const search = '/search/repositories?q=topic%3Avisn-view%20fork%3Atrue&per_page=100&page=1';
const base = '/repos/example/views';
const avatar = 'https://avatars.githubusercontent.com/u/42?v=4';
const image = {
  type: 'image/png',
  content: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=',
};

function fixture() {
  const responses = new Map([
    [search, { total_count: 1, incomplete_results: false, items: [{ owner: { login: 'example' }, name: 'views' }] }],
    [base, { owner: { login: 'example', avatar_url: avatar }, name: 'views', private: false,
      topics: ['visn-view'], default_branch: 'main', stargazers_count: 9 }],
    [`${base}/commits/main`, { sha: commit, commit: { tree: { sha: tree } } }],
    [`${base}/license?ref=${commit}`, { license: { spdx_id: 'MIT' } }],
    [`${base}/git/trees/${tree}?recursive=1`, { sha: tree, truncated: false, tree: [
      { type: 'blob', mode: '100644', path: 'views/one.isn', size: source.length, sha: blob },
      { type: 'blob', mode: '120000', path: 'views/link.isn', size: 2, sha: blob },
      { type: 'blob', mode: '100644', path: 'README.md', size: 2, sha: blob },
    ] }],
    [`${base}/git/blobs/${blob}`, { sha: blob, size: source.length, encoding: 'base64', content: source.toString('base64') }],
  ]);
  const calls = [];
  return {
    responses, calls,
    request: async (path) => {
      calls.push(path);
      assert.ok(responses.has(path), `unexpected request ${path}`);
      const body = responses.get(path);
      return body === null ? { status: 404 } : { status: 200, body };
    },
  };
}

test('builds a pinned index from verified fake data and actual checker results', async () => {
  const f = fixture();
  const index = await generateIndex({
    request: f.request,
    check: (bytes) => { assert.deepEqual(bytes, source); return 'fail'; },
  });
  assert.deepEqual(index, { version: 1, views: [{
    owner: 'example', repository: 'views', path: 'views/one.isn', commit,
    license: 'MIT', stars: 9, avatar, check: 'fail',
  }] });
  assert.ok(f.calls.includes(`${base}/license?ref=${commit}`));
  assert.equal(f.calls.filter((path) => path.includes('/git/blobs/')).length, 1);
});

test('excludes repositories without confirmed public topic and approved licence', async () => {
  for (const change of [
    (f) => { f.responses.get(base).private = true; },
    (f) => { f.responses.get(base).topics = []; },
    (f) => { f.responses.set(`${base}/license?ref=${commit}`, null); },
    (f) => { f.responses.get(`${base}/license?ref=${commit}`).license.spdx_id = 'NOASSERTION'; },
  ]) {
    const f = fixture();
    change(f);
    assert.deepEqual(await generateIndex({ request: f.request, check: () => { throw Error('unexpected check'); } }),
      { version: 1, views: [] });
  }
});

test('rejects incomplete or inconsistent discovery, trees and content', async () => {
  for (const change of [
    (f) => { f.responses.get(search).incomplete_results = true; },
    (f) => { f.responses.get(search).total_count = 1001; },
    (f) => { f.responses.get(search).total_count = 2; },
    (f) => { f.responses.get(base).owner.avatar_url = 'https://evil.example/avatar'; },
    (f) => { f.responses.get(`${base}/commits/main`).sha = 'main'; },
    (f) => { f.responses.get(`${base}/git/trees/${tree}?recursive=1`).truncated = true; },
    (f) => { f.responses.get(`${base}/git/trees/${tree}?recursive=1`).tree[0].path = '../view.isn'; },
    (f) => { f.responses.get(`${base}/git/blobs/${blob}`).content = Buffer.from('wrong     ').toString('base64'); },
    (f) => { f.responses.set(`${base}/git/blobs/${blob}`, null); },
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(generateIndex({ request: f.request, check: () => 'pass' }));
  }
  const f = fixture();
  await assert.rejects(generateIndex({ request: f.request, check: () => undefined }), /checker/);
});

test('paginates search and rejects duplicates and changing totals', async () => {
  const f = fixture();
  const first = f.responses.get(search);
  first.total_count = 101;
  first.items = Array.from({ length: 100 }, (_, i) => ({ owner: { login: 'example' }, name: `repo${i}` }));
  const second = '/search/repositories?q=topic%3Avisn-view%20fork%3Atrue&per_page=100&page=2';
  f.responses.set(second, { total_count: 100, incomplete_results: false, items: [] });
  await assert.rejects(generateIndex({ request: f.request, check: () => 'pass' }), /pagination/);
  f.responses.set(second, { total_count: 101, incomplete_results: false, items: [first.items[0]] });
  for (const item of first.items) {
    f.responses.set(`/repos/example/${item.name}`, { owner: { login: 'example' }, name: item.name, private: true, topics: [] });
  }
  await assert.rejects(generateIndex({ request: f.request, check: () => 'pass' }), /duplicate repository/);
});

test('validates persisted index entries and duplicate identities', async () => {
  const f = fixture();
  const index = await generateIndex({ request: f.request, check: () => 'pass' });
  assert.equal(validateIndex(index), index);
  assert.throws(() => validateIndex({ version: 1, views: [index.views[0], { ...index.views[0], owner: 'EXAMPLE' }] }), /duplicate/);
  for (const patch of [{ commit: 'main' }, { license: 'unknown' }, { stars: -1 }, { check: 'unknown' }, { path: '/x.isn' }]) {
    assert.throws(() => validateIndex({ version: 1, views: [{ ...index.views[0], ...patch }] }));
  }
});

test('writes a validated index and leaves the existing output on validation failure', async () => {
  const f = fixture();
  const index = await generateIndex({ request: f.request, check: () => 'pass' });
  const directory = resolve('.cache', 'community-index');
  mkdirSync(directory, { recursive: true });
  const output = resolve(directory, `test-${randomUUID()}.json`);
  try {
    writeIndex(index, output);
    assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), index);
    assert.throws(() => writeIndex({ version: 1, views: [{ ...index.views[0], check: 'unknown' }] }, output));
    assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), index);
    writeIndex({ version: 1, views: [] }, output);
    assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), { version: 1, views: [] });
  } finally {
    if (existsSync(output)) unlinkSync(output);
  }
});

test('reader checker preserves pass and fail, rejects execution errors and removes input', () => {
  for (const status of [0, 1, 2, null]) {
    let file;
    const check = readerCheck('fake-isn', process.cwd(), (binary, args, options) => {
      assert.equal(binary, 'fake-isn');
      assert.equal(args[0], 'check');
      file = args[1];
      assert.deepEqual(readFileSync(file), source);
      assert.equal(options.timeout, 30000);
      assert.deepEqual(Object.keys(options.env).sort(), ['PATH', 'SystemRoot', 'WINDIR'].filter((key) => process.env[key]).sort());
      assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe']);
      assert.equal(options.cwd, resolve('.cache', 'community-index'));
      return { status };
    });
    if (status === 0 || status === 1) assert.equal(check(source), status === 0 ? 'pass' : 'fail');
    else assert.throws(() => check(source), /did not complete/);
    assert.equal(existsSync(file), false);
  }
});

test('transport stays on GitHub API and uses no credentials', async () => {
  let called = false;
  const request = githubTransport(async (url, options) => {
    called = true;
    assert.equal(url.href, 'https://api.github.com/repos/example/views');
    assert.equal(options.redirect, 'error');
    assert.equal(Object.keys(options.headers).some((key) => key.toLowerCase() === 'authorization'), false);
    return { status: 200, json: async () => ({ ok: true }) };
  });
  assert.deepEqual(await request('/repos/example/views'), { status: 200, body: { ok: true } });
  assert.equal(called, true);
  await assert.rejects(request('//evil.example/'), /invalid API path/);
  await assert.rejects(request('/\\evil.example/'), /invalid API origin/);
});

test('accepts GitHub GNU SPDX identifiers, not just a hand-picked licence list', async () => {
  for (const license of ['GPL-2.0', 'AGPL-3.0', 'CC-BY-SA-4.0']) {
    const f = fixture();
    f.responses.get(`${base}/license?ref=${commit}`).license.spdx_id = license;
    const index = await generateIndex({ request: f.request, check: () => 'pass' });
    assert.equal(index.views[0].license, license);
  }
});

test('records generation time and caches bounded avatars for multiple views', async () => {
  const f = fixture();
  const entries = f.responses.get(`${base}/git/trees/${tree}?recursive=1`).tree;
  entries.push({ ...entries[0], path: 'views/two.isn' });
  let calls = 0;
  const generatedAt = '2026-12-26T12:00:00.000Z';
  const index = await generateIndex({
    request: f.request, check: () => 'pass', now: () => generatedAt,
    avatar: async (url) => { assert.equal(url, avatar); calls++; return image; },
  });
  assert.equal(calls, 1);
  assert.equal(index.generatedAt, generatedAt);
  assert.equal(index.views.length, 2);
  assert.deepEqual(index.views[0].avatarImage, image);
  assert.throws(() => validateIndex({ ...index, generatedAt: '<script>' }), /generation time/);
  assert.throws(() => validateIndex({ ...index, views: [{ ...index.views[0], avatarImage: { type: 'image/svg+xml', content: 'evil' } }] }), /avatar/);
});

test('downloads only raster avatars from the fixed origin, without credentials or redirects', async () => {
  const download = avatarTransport(async (url, options) => {
    assert.equal(url.origin, 'https://avatars.githubusercontent.com');
    assert.equal(url.searchParams.get('s'), '48');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers, undefined);
    return new Response(Buffer.from(image.content, 'base64'), { headers: { 'Content-Type': image.type } });
  });
  assert.deepEqual(await download(avatar), image);
  for (const url of ['https://evil.example/avatar', 'https://avatars.githubusercontent.com:9999/u/1', 'https://token@avatars.githubusercontent.com/u/1']) {
    await assert.rejects(download(url), /origin/);
  }
  for (const response of [
    new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } }),
    new Response('not PNG', { headers: { 'Content-Type': 'image/png' } }),
    new Response(Buffer.alloc(65537), { headers: { 'Content-Type': 'image/png' } }),
    new Response(null, { status: 302 }),
  ]) {
    await assert.rejects(avatarTransport(async () => response)(avatar));
  }
});

test('library consumes only a validated saved index and self-hosts avatars', async () => {
  const f = fixture();
  f.responses.get(`${base}/git/trees/${tree}?recursive=1`).tree[0].path = 'views/<img src=x onerror=alert(1)>.isn';
  const index = await generateIndex({ request: f.request, check: () => 'fail', avatar: () => image });
  const community = communityLibrary(index);
  assert.equal(community.assets.size, 1);
  const [asset, bytes] = [...community.assets][0];
  assert.deepEqual(bytes, Buffer.from(image.content, 'base64'));
  const page = library({ base: '/preview/', community });
  assert.ok(page.body.includes(`src="/preview/${asset}"`));
  assert.ok(page.body.includes('views/&lt;img src=x onerror=alert(1)&gt;.isn'));
  assert.ok(page.body.includes(`${base.replace('/repos', 'https://github.com')}/commit/${commit}`));
  assert.ok(page.body.includes('isn check</samp>: fail'));
  assert.ok(page.body.includes('href="/preview/community-index.json" download="community-index.json"'));
  assert.ok(page.body.includes('aria-labelledby="community-view-0 community-path-0"'));
  assert.equal(/src="https:|api\.github\.com|<img src=x/.test(page.body), false);
  assert.throws(() => communityLibrary({ version: 1, views: [{ ...index.views[0], avatar: 'javascript:alert(1)' }] }));
  const empty = library({ base: '/', community: communityLibrary({ version: 1, views: [] }) });
  assert.ok(empty.body.includes('No index has been generated yet.'));
  const searched = library({ base: '/', community: communityLibrary({ version: 1, generatedAt: '2026-12-26T12:00:00.000Z', views: [] }) });
  assert.ok(searched.body.includes('No community views were found'));
});

test('library navigation names the current destination on desktop and mobile', () => {
  const page = library({ base: '/', community: communityLibrary({ version: 1, views: [] }) });
  const html = shell({ ...page, base: '/', assets: { css: '', js: '', font: '' }, spec: 'https://github.com/isn-lang/isn' });
  assert.match(html, /href="\/ecosystem\/" aria-current="page"/);
  assert.equal([...html.matchAll(/href="\/library\/" aria-current="page"/g)].length, 2);
});

test('library opens the exact indexed file at its commit, encoding special path characters safely', async () => {
  const f = fixture();
  const path = 'views/sp ace/雪 #?%&"\'+<script>.isn';
  f.responses.get(`${base}/git/trees/${tree}?recursive=1`).tree[0].path = path;
  const index = await generateIndex({ request: f.request, check: () => 'pass' });
  index.views[0].fileURL = 'https://evil.example/untrusted';
  const community = communityLibrary(index);
  const expected = `https://github.com/example/views/blob/${commit}/views/sp%20ace/%E9%9B%AA%20%23%3F%25%26%22'%2B%3Cscript%3E.isn`;
  const page = library({ base: '/', community });
  const link = /<a href="([^"]+)" aria-label="([^"]+)">Open indexed file<\/a>/.exec(page.body);
  assert.ok(link);
  assert.equal(link[1], expected);
  const url = new URL(link[1]);
  assert.equal(url.hostname, 'github.com');
  assert.equal(url.pathname.split('/').slice(5).map(decodeURIComponent).join('/'), path);
  assert.equal(url.search, '');
  assert.equal(url.hash, '');
  assert.ok(link[2].includes('Open indexed file: views/sp ace/雪 #?%&amp;&quot;'));
  assert.ok(link[2].includes(`at ${commit}`));
  assert.equal(page.body.includes('<script>'), false);
  assert.equal(page.body.includes('https://evil.example'), false);
  assert.ok(page.body.includes('<a href="https://github.com/example/views">Source repository</a>'));
  assert.ok(page.body.includes(`<a href="https://github.com/example/views/commit/${commit}">Recorded commit</a>`));
});

test('site checks allow only exact indexed pinned file links on the library page', async () => {
  const index = await generateIndex({ request: fixture().request, check: () => 'pass' });
  const community = communityLibrary(index);
  const fileURL = community.views[0].fileURL;
  const body = library({ base: '/', community }).body;
  const directory = resolve('.cache', 'community-index', `link-policy-${randomUUID()}`);
  mkdirSync(resolve(directory, 'library'), { recursive: true });
  mkdirSync(resolve(directory, 'visn'));
  writeFileSync(resolve(directory, 'visn', 'index.html'), '<h1>VISN</h1>');
  writeFileSync(resolve(directory, 'community-index.json'), JSON.stringify(index));
  const page = resolve(directory, 'library', 'index.html');
  try {
    writeFileSync(page, body);
    assert.equal(checkSite(directory, { base: '/' }).problems.length, 1);
    assert.deepEqual(checkSite(directory, { base: '/', communityFiles: [fileURL] }).problems, []);
    const otherCommit = fileURL.replace(commit, 'c'.repeat(40));
    writeFileSync(page, body.replace(fileURL, otherCommit));
    assert.equal(checkSite(directory, { base: '/', communityFiles: [fileURL] }).problems.length, 1);
    const movingBranch = fileURL.replace(commit, 'main');
    writeFileSync(page, body.replace(fileURL, movingBranch));
    assert.equal(checkSite(directory, { base: '/', communityFiles: [movingBranch] }).problems.length, 1);
    writeFileSync(page, body);
    mkdirSync(resolve(directory, 'learn'));
    writeFileSync(resolve(directory, 'learn', 'index.html'), body);
    const problems = checkSite(directory, { base: '/', communityFiles: [fileURL] }).problems;
    assert.equal(problems.length, 1);
    assert.ok(problems[0].startsWith('learn/index.html: user-facing GitHub link'));
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test('CLI failures report bounded phase/category/status and preserve the prior index', async () => {
  const directory = resolve('.cache', 'community-index');
  mkdirSync(directory, { recursive: true });
  const output = resolve(directory, `failure-${randomUUID()}.json`);
  const previous = '{"version":1,"views":[]}\n';
  const secret = 'Bearer PRIVATE_TOKEN\nsource=PRIVATE_SOURCE transport=PRIVATE_BODY';
  const cases = [
    {
      expected: 'phase=discovery category=http status=403',
      options: () => ({ request: async () => ({ status: 403, body: secret }) }),
    },
    {
      expected: 'phase=discovery category=transport',
      options: () => ({ request: async () => { throw new Error(secret); } }),
    },
    {
      expected: 'phase=discovery category=timeout',
      options: () => ({ request: async () => { throw new DOMException(secret, 'TimeoutError'); } }),
    },
    {
      expected: 'phase=discovery category=invalid-data',
      options: () => ({ request: async () => ({ status: secret, body: secret }) }),
    },
    {
      expected: 'phase=tree category=invalid-data',
      options: () => {
        const f = fixture();
        f.responses.get(`${base}/git/trees/${tree}?recursive=1`).truncated = true;
        return { request: f.request };
      },
    },
    {
      expected: 'phase=checker category=execution',
      options: () => ({ request: fixture().request, check: () => { throw new Error(secret); } }),
    },
    {
      expected: 'phase=checker category=execution status=2',
      options: () => ({
        request: fixture().request,
        check: readerCheck('fake-isn', process.cwd(), () => ({ status: 2, stdout: secret, stderr: secret })),
      }),
    },
    {
      expected: 'phase=checker category=timeout',
      options: () => ({
        request: fixture().request,
        check: readerCheck('fake-isn', process.cwd(), () => ({ status: null, error: Object.assign(new Error(secret), { code: 'ETIMEDOUT' }) })),
      }),
    },
    {
      expected: 'phase=avatar category=http status=503',
      options: () => ({ request: fixture().request, avatar: avatarTransport(async () => new Response(secret, { status: 503 })) }),
    },
  ];
  try {
    for (const entry of cases) {
      writeFileSync(output, previous);
      const messages = [];
      const status = await runCLI(['--allow-network', output, 'fake-isn'], {
        check: () => 'pass', avatar: () => image, now: () => '2026-12-26T12:00:00.000Z',
        log: message => messages.push(message), error: message => messages.push(message), ...entry.options(),
      });
      assert.equal(status, 1);
      assert.equal(messages.length, 1);
      assert.ok(messages[0].includes(entry.expected), messages[0]);
      assert.ok(messages[0].length < 180);
      assert.equal(messages[0].includes('PRIVATE'), false);
      assert.equal(messages[0].includes('\n'), false);
      assert.equal(messages[0].includes(output), false);
      assert.equal(readFileSync(output, 'utf8'), previous);
      assert.equal(readdirSync(directory).some(file => file.startsWith(output.split(/[\\/]/).at(-1)) && file.endsWith('.new')), false);
    }
  } finally {
    if (existsSync(output)) unlinkSync(output);
  }
});

test('publication failure leaves an existing destination intact and removes staging output', async () => {
  const directory = resolve('.cache', 'community-index', `publication-${randomUUID()}`);
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'previous.json'), '{"previous":true}\n');
  const messages = [];
  try {
    const status = await runCLI(['--allow-network', directory, 'fake-isn'], {
      request: fixture().request, check: () => 'pass', avatar: () => image,
      log: message => messages.push(message), error: message => messages.push(message),
    });
    assert.equal(status, 1);
    assert.match(messages[0], /phase=publication category=filesystem/);
    assert.deepEqual(readdirSync(directory), ['previous.json']);
    assert.equal(readFileSync(resolve(directory, 'previous.json'), 'utf8'), '{"previous":true}\n');
    assert.equal(readdirSync(resolve(directory, '..')).some(file => file.startsWith(directory.split(/[\\/]/).at(-1)) && file.endsWith('.new')), false);
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test('CLI success publishes the complete index and reports only its public count', async () => {
  const directory = resolve('.cache', 'community-index');
  mkdirSync(directory, { recursive: true });
  const output = resolve(directory, `success-${randomUUID()}.json`);
  const messages = [];
  try {
    writeFileSync(output, '{"previous":true}\n');
    const status = await runCLI(['--allow-network', output, 'fake-isn'], {
      request: fixture().request, check: () => 'pass', avatar: () => image,
      now: () => '2026-12-26T12:00:00.000Z',
      log: message => messages.push(message), error: message => messages.push(message),
    });
    assert.equal(status, 0);
    assert.deepEqual(messages, ['wrote 1 community view']);
    const index = JSON.parse(readFileSync(output, 'utf8'));
    assert.equal(index.views[0].commit, commit);
    assert.equal(index.views[0].check, 'pass');
    assert.deepEqual(index.views[0].avatarImage, image);
  } finally {
    if (existsSync(output)) unlinkSync(output);
  }
});

test('unknown exception properties cannot impersonate safe diagnostic metadata', () => {
  const error = new Error('PRIVATE_TOKEN PRIVATE_SOURCE');
  for (const key of ['phase', 'category', 'status', 'code', 'cause']) {
    Object.defineProperty(error, key, { get() { throw new Error('PRIVATE_PROPERTY'); } });
  }
  assert.equal(formatFailure(error),
    'Community index generation failed: phase=generation category=unexpected. Existing output kept.');
});

test('top-level CLI uses the safe reporter for invalid arguments without network access', () => {
  const result = spawnSync(process.execPath, [resolve('scripts', 'community-index.mjs'), 'PRIVATE_TOKEN'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr,
    'Community index generation failed: phase=configuration category=usage. Existing output kept.\n');
});

test('pinned reader checks valid and invalid source without mocked results', {
  skip: !process.env.ISN_BIN,
}, () => {
  const binary = /[\\/]/.test(process.env.ISN_BIN) ? resolve(process.env.ISN_BIN) : process.env.ISN_BIN;
  const check = readerCheck(binary, process.cwd());
  assert.equal(check(Buffer.from(examples.ballView.source)), 'pass');
  assert.equal(check(Buffer.from('not an ISN declaration\n')), 'fail');
});
