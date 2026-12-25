// The page shell: head, header, main and footer. Neutral structure only.
import { esc } from './lib/render.mjs';

export const ORIGIN = 'https://isn-lang.org';
export const GITHUB = 'https://github.com/umayl';

const NAV = [
  ['learn/', 'Learn'],
  ['ecosystem/', 'Ecosystem'],
  ['workbench/', 'Workbench'],
  ['visn/', 'VISN'],
];

export function shell({ base, path, title, description, body, assets, spec }) {
  const here = path.replace(/^\//, '');
  const nav = NAV.map(([href, label]) => `<li><a href="${base}${href}"${here === href ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
  const fullTitle = title ? `${title} · ISN` : 'ISN: Interval-Scoped Notation';
  const canonical = path === '/404' ? null : `${ORIGIN}${path}`;
  const notation = /<(code|pre|kbd|samp)\b/.test(body);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
${canonical ? `<link rel="canonical" href="${canonical}">\n` : ''}<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
${notation ? `<link rel="preload" href="${base}${assets.font}" as="font" type="font/woff2" crossorigin>\n` : ''}<link rel="stylesheet" href="${base}${assets.css}">
<script type="module" src="${base}${assets.js}"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<a class="site-name" href="${base}"${here === '' ? ' aria-current="page"' : ''}>ISN</a>
<nav aria-label="Site"><ul>${nav}<li><a href="${spec}">Specification</a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="site-footer">
<p>ISN, Interval-Scoped Notation, is designed and written by Oladapo Oyelaja.</p>
<ul>
<li><a href="${GITHUB}/isn">umayl/isn</a>: the specification and the reference reader</li>
<li><a href="${GITHUB}/visn">umayl/visn</a>: views written in ISN (vocabulary and scenes built)</li>
<li><a href="${GITHUB}/isn-workbench">umayl/isn-workbench</a>: the workbench (planned)</li>
<li><a href="${GITHUB}/vscode-isn">umayl/vscode-isn</a>: the editor extension (highlighting built)</li>
<li><a href="${GITHUB}/isn-website">umayl/isn-website</a>: this site</li>
</ul>
<p>Code and text are under the MIT licence.</p>
</footer>
</body>
</html>
`;
}
