// Checks over the built site. Every problem stops the build.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

export function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const attrs = (html, name) => [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((m) => m[1].replace(/&amp;/g, '&'));

// GitHub's heading anchors: lower case, punctuation dropped, spaces to hyphens.
export function githubAnchors(markdown) {
  const seen = new Map();
  const out = new Set();
  for (const line of markdown.replace(/```[\s\S]*?```/g, '').split('\n')) {
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[1].replace(/<[^>]+>/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_]/g, '');
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  for (const m of markdown.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) out.add(m[1]);
  return out;
}

export const isGitHubFileView = (href) => /^https:\/\/github\.com\/[^/?#]+\/[^/?#]+\/(?:blob|tree)\//i.test(href);

export function checkSite(dist, { base, docs = [], communityFiles = [] }) {
  const problems = [];
  const communityFileLinks = new Set(communityFiles);
  const files = walk(dist);
  const pages = new Map();
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    const rel = relative(dist, f).split(sep).join('/');
    pages.set(rel, readFileSync(f, 'utf8'));
  }
  const exists = (rel) => files.some((f) => relative(dist, f).split(sep).join('/') === rel);
  const pageFor = (path) => {
    if (path.endsWith('/')) return `${path}index.html`.replace(/^\//, '');
    return path.replace(/^\//, '');
  };

  for (const [rel, html] of pages) {
    const own = ids(html);
    const seen = new Set();
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
      if (seen.has(m[1])) problems.push(`${rel}: duplicate id "${m[1]}"`);
      seen.add(m[1]);
    }
    for (const ref of [...attrs(html, 'for'), ...attrs(html, 'aria-labelledby'), ...attrs(html, 'aria-describedby'), ...attrs(html, 'aria-controls')]) {
      for (const id of ref.split(/\s+/)) if (!own.has(id)) problems.push(`${rel}: refers to a missing id "${id}"`);
    }
    // Nothing is fetched from another origin: no CDN, font host or analytics.
    for (const src of [...attrs(html, 'src'), ...[...html.matchAll(/<link\b[^>]*>/g)].filter((l) => !/rel="canonical"/.test(l[0])).flatMap((l) => attrs(l[0], 'href'))]) {
      if (/^(https?:)?\/\//.test(src)) problems.push(`${rel}: loads ${src} from another origin`);
    }
    for (const href of attrs(html, 'href')) {
      const indexedFile = rel === 'library/index.html' && communityFileLinks.has(href) &&
        /^https:\/\/github\.com\/[^/?#]+\/[^/?#]+\/blob\/[a-f0-9]{40}\/[^?#]+\.isn$/.test(href);
      if (isGitHubFileView(href) && !indexedFile) {
        problems.push(`${rel}: user-facing GitHub link targets a file or directory view: ${href}`);
      }
      if (/^(https?:|mailto:)/.test(href)) {
        // Links into documents of isn-lang/isn must name a heading they have.
        const doc = docs.find((d) => href.startsWith(`${d.url}#`));
        if (doc && !doc.anchors.has(href.slice(doc.url.length + 1))) {
          problems.push(`${rel}: links to ${doc.name}#${href.slice(doc.url.length + 1)}, which ${doc.name} at this revision does not have`);
        }
        continue;
      }
      if (href.startsWith('#')) {
        if (href.length > 1 && !own.has(href.slice(1))) problems.push(`${rel}: links to a missing anchor ${href}`);
        continue;
      }
      if (!href.startsWith(base)) { problems.push(`${rel}: relative link ${href} (links start at ${base})`); continue; }
      const [path, hash] = href.slice(base.length - 1).split('#');
      const target = pageFor(path);
      if (!exists(target)) { problems.push(`${rel}: links to ${href}, which is not built`); continue; }
      if (hash && target.endsWith('.html') && !ids(pages.get(target)).has(hash)) problems.push(`${rel}: links to ${href}, which has no #${hash}`);
    }
  }

  for (const f of files.filter((f) => f.endsWith('.css'))) {
    const css = readFileSync(f, 'utf8');
    for (const m of css.matchAll(/url\(\s*["']?([^"')]+)/g)) {
      if (/^(https?:)?\/\//.test(m[1])) problems.push(`${relative(dist, f)}: loads ${m[1]} from another origin`);
      else if (!m[1].startsWith('data:') && !exists(posix.join(posix.dirname(relative(dist, f).split(sep).join('/')), m[1]))) problems.push(`${relative(dist, f)}: url(${m[1]}) is not built`);
    }
    if (/@import/.test(css)) problems.push(`${relative(dist, f)}: uses @import`);
  }
  return { problems, pages };
}

// What a first visit to each page downloads, gzipped.
export function weights(dist, pages) {
  const size = (rel) => gzipSync(readFileSync(join(dist, rel))).length;
  return [...pages].map(([rel, html]) => {
    const assets = new Set();
    for (const m of html.matchAll(/(?:src|href)="\/?(?:[^"]*?\/)?(assets\/[^"#?]+)"/g)) assets.add(m[1]);
    for (const a of [...assets]) {
      if (!a.endsWith('.css')) continue;
      for (const u of readFileSync(join(dist, a), 'utf8').matchAll(/url\("?([^")]+)"?\)/g)) {
        if (!u[1].startsWith('data:')) assets.add(posix.join(posix.dirname(a), u[1]));
      }
    }
    const fonts = [...assets].filter((a) => a.endsWith('.woff2')).reduce((s, a) => s + readFileSync(join(dist, a)).length, 0);
    const rest = [...assets].filter((a) => !a.endsWith('.woff2')).reduce((s, a) => s + size(a), 0);
    return { page: rel, html: size(rel), assets: rest, fonts, total: size(rel) + rest + fonts };
  });
}
