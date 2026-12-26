import { esc } from '../lib/render.mjs';

export default function library(c) {
  const index = c.community;
  const entries = index.views.map((view, i) => {
    const repo = `https://github.com/${encodeURIComponent(view.owner)}/${encodeURIComponent(view.repository)}`;
    return `<section class="section" aria-labelledby="community-view-${i} community-path-${i}">
<h2 id="community-view-${i}">${esc(view.owner)}/${esc(view.repository)}</h2>
<p id="community-path-${i}" style="overflow-wrap:anywhere">${esc(view.path)}</p>
<p>${view.avatarAsset ? `<img src="${c.base}${view.avatarAsset}" width="48" height="48" alt="" loading="lazy"> ` : ''}<a href="https://github.com/${encodeURIComponent(view.owner)}">@${esc(view.owner)}</a></p>
<p>Licence: ${esc(view.license)} · Stars: ${view.stars} · <samp>isn check</samp>: ${view.check}</p>
<p style="overflow-wrap:anywhere">Commit: ${esc(view.commit)}</p>
<p><a href="${esc(view.fileURL)}" aria-label="Open indexed file: ${esc(view.path)} at ${esc(view.commit)}">Open indexed file</a> · <a href="${repo}">Source repository</a> · <a href="${repo}/commit/${view.commit}">Recorded commit</a></p>
</section>`;
  }).join('\n');
  return {
    path: '/library/',
    title: 'Community view library',
    og: 'visn',
    description: 'Community VISN views from public GitHub repositories, with recorded commits, licences and reader check results.',
    body: `<header class="page-head">
<p class="kicker">VISN · Community</p>
<h1>Community view library</h1>
<p class="lede">Views from public GitHub repositories with the topic <samp>visn-view</samp> and a detected open licence.</p>
<p>This page reads the published index, not the GitHub API. It lists regular <samp>.isn</samp> files; a passing <samp>isn check</samp> is not a guarantee of VISN vocabulary or suitability. Repository content is untrusted.</p>
<p><a href="${c.base}community-index.json" download="community-index.json">Download the index</a></p>
${index.generatedAt ? `<p>Index generated: <time datetime="${esc(index.generatedAt)}">${esc(index.generatedAt)}</time>. Stars and avatars were recorded then; source and licence are pinned to each commit.</p>` : '<p>No index has been generated yet.</p>'}
<p><a href="${c.base}visn/">About VISN</a></p>
</header>
${entries || (index.generatedAt ? '<p>No community views were found in this index.</p>' : '')}`,
  };
}
