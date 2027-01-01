// The page shell: head, header, main and footer.
import { support } from './content/roadmap.mjs';
import { esc } from './lib/render.mjs';

export const ORIGIN = 'https://isn-lang.org';
export const GITHUB = 'https://github.com/isn-lang';

// The ecosystem menu. The workbench has no page until its web build ships;
// its plan lives on the roadmap.
const ECOSYSTEM = [
  ['ecosystem/#isn', 'The reader', 'isn check, isn json and the Rust library'],
  ['visn/', 'VISN', 'Views written in ISN, drawn from scenes'],
  ['library/', 'View library', 'Community views, commits and check results'],
  ['ecosystem/#vscode', 'Editor', 'Highlighting for Visual Studio Code'],
  ['install/#editor', 'VS Code extension', 'Install it, and what comes next'],
  ['roadmap/#workbench', 'Workbench', 'An editor and inspector', 'planned'],
];

const ext = (label) => `${label}<span class="ext" aria-hidden="true">↗</span><span class="vh"> (GitHub)</span>`;

// Gives every h2 and h3 in the body an id, and a visible link to itself.
function anchored(body) {
  const taken = new Set([...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const slug = (html) => {
    const base = html.replace(/<[^>]+>/g, '').replace(/&[a-z]+;|&#\d+;/g, '').toLowerCase().normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 48) || 'section';
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  };
  return body.replace(/<(h[23])((?:\s[^>]*)?)>([\s\S]*?)<\/\1>/g, (all, tag, attrs, inner) => {
    if (/class="[^"]*\bno-anchor\b/.test(attrs)) return all;
    let id = /\sid="([^"]+)"/.exec(attrs)?.[1];
    if (!id) { id = slug(inner); attrs += ` id="${id}"`; }
    return `<${tag}${attrs}>${inner}<a class="anchor" href="#${id}"><span class="vh">Link to this section</span><span aria-hidden="true">#</span></a></${tag}>`;
  });
}

export function shell({ base, path, title, description, body, assets, spec, og = null, extra = null }) {
  const own = extra ? assets.extra?.[extra] : null;
  const here = path.replace(/^\//, '');
  const current = (href) => (here === href || (href === 'ecosystem/' && ['visn/', 'library/'].includes(here)) ? ' aria-current="page"' : '');
  const fullTitle = title ? `${title} · ISN` : 'ISN: Interval-Scoped Notation';
  const canonical = path === '/404' ? null : `${ORIGIN}${path}`;
  const card = `${ORIGIN}${base}og/${og ?? (here.replace(/\/$/, '') || 'home')}.png`;
  const notation = /<(code|pre|kbd|samp)\b/.test(body);
  const menu = ECOSYSTEM.map(([href, label, what, badge]) => `<li><a href="${base}${href}"${href === 'library/' ? current(href) : ''}><span class="menu-label">${label}${badge ? ` <span class="badge">${badge}</span>` : ''}</span><span class="menu-what">${what}</span></a></li>`).join('');
  const links = [
    `<li><a href="${base}learn/"${current('learn/')}>Learn</a></li>`,
    `<li><a href="${base}install/"${current('install/')}>Install</a></li>`,
    `<li class="has-menu"><a href="${base}ecosystem/"${current('ecosystem/')}>Ecosystem</a><button class="menu-toggle" type="button" popovertarget="ecosystem-menu" aria-label="More in the ecosystem"><span data-motion="chevron" aria-hidden="true">▾</span></button>
<div class="menu-panel" id="ecosystem-menu" popover data-motion="menu"><ul>${menu}</ul></div></li>`,
    `<li><a href="${base}roadmap/"${current('roadmap/')}>Roadmap</a></li>`,
    `<li><a href="${spec}">${ext('Spec')}</a></li>`,
  ].join('\n');
  const sheet = [
    ['learn/', 'Learn'], ['install/', 'Install'], ['ecosystem/', 'Ecosystem'],
    ...ECOSYSTEM.map(([href, label, , badge]) => [href, label, badge, true]),
    ['roadmap/', 'Roadmap'], ['changelog/', 'Changelog'],
  ].map(([href, label, badge, child]) => `<li${child ? ' class="child"' : ''}><a href="${base}${href}"${child && href !== 'library/' ? '' : current(href)}>${label}${badge ? ` <span class="badge">${badge}</span>` : ''}</a></li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#f1f2f4">
<link rel="icon" href="${base}favicon.ico" sizes="16x16 32x32">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
${canonical ? `<link rel="canonical" href="${canonical}">\n<meta property="og:url" content="${canonical}">\n` : ''}<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${card}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${notation ? `<link rel="preload" href="${base}${assets.font}" as="font" type="font/woff2" crossorigin>\n` : ''}<link rel="stylesheet" href="${base}${assets.css}">
<script type="module" src="${base}${assets.js}"></script>
${own ? `<link rel="stylesheet" href="${base}${own.css}">\n<script type="module" src="${base}${own.js}"></script>\n` : ''}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="header-bar">
<a class="site-name" href="${base}"${here === '' ? ' aria-current="page"' : ''}>ISN</a>
<nav class="nav" aria-label="Site"><ul>
${links}
</ul></nav>
<button class="menu-button" type="button" popovertarget="site-menu">Menu</button>
</div>
<nav class="sheet" id="site-menu" popover aria-label="Site, all pages" data-motion="menu"><ul>${sheet}<li><a href="${spec}">${ext('Specification')}</a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
${anchored(body)}
</main>
<footer class="site-footer">
<div class="footer-axis" aria-hidden="true"></div>
<div class="footer-grid">
<div>
<p class="footer-name"><strong>ISN</strong>, Interval-Scoped Notation. Written by Oladapo Oyelaja — “umayl”.</p>
<p class="footer-licence">Code and text under the MIT licence</p>
</div>
<ul class="footer-repos" aria-label="Repositories">
<li><a href="${GITHUB}/isn">${ext('isn-lang/isn')}</a></li>
<li><a href="${GITHUB}/visn">${ext('isn-lang/visn')}</a></li>
<li><a href="${GITHUB}/isn-workbench">${ext('isn-lang/isn-workbench')}</a></li>
<li><a href="${GITHUB}/vscode-isn">${ext('isn-lang/vscode-isn')}</a></li>
<li><a href="${GITHUB}/isn-website">${ext('isn-lang/isn-website')}</a></li>
</ul>
<ul class="footer-site" aria-label="This site">
<li><a href="${base}changelog/"${current('changelog/')}>Changelog</a></li>
<li><a href="${base}roadmap/#${esc(support.footerLine.anchor)}">Support</a></li>
</ul>
<ul class="footer-social" aria-label="Contact and community">
${support.contact.emails.map((e) => `<li><a href="mailto:${esc(e.email)}">${esc(e.label)}: ${esc(e.email)}</a></li>`).join('')}
<li><a href="https://x.com/isn_lang">X: @isn_lang<span class="ext" aria-hidden="true">↗</span></a></li>
<li><a href="https://www.reddit.com/r/isn_lang/">Reddit subreddit: r/isn_lang<span class="ext" aria-hidden="true">↗</span></a></li>
<li><a href="https://www.reddit.com/user/isn_lang/">Reddit account: u/isn_lang<span class="ext" aria-hidden="true">↗</span></a></li>
</ul>
</div>
</footer>
</body>
</html>
`;
}
