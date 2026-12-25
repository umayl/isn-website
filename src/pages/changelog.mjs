import { STATES, checked, commitUrl, projects, timeline } from '../content/changelog.mjs';
import { esc } from '../lib/render.mjs';

// One time axis, a lane per project. State is drawn as line grammar, never
// as colour alone: deployed is a filled mark, merged a solid rule, committed
// a hairline, in progress a dotted rule; each also says its state in words.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = MONTHS.map((m) => m.slice(0, 3));
const parts = (iso) => iso.split('-').map(Number);
const longDate = (iso) => { const [y, m, d] = parts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; };
const day = (iso) => Date.UTC(...parts(iso).map((n, i) => (i === 1 ? n - 1 : n))) / 864e5;
const state = (id) => `<span class="state state-${id}">${esc(STATES[id].label)}</span>`;

function commits(repo, entry) {
  if (entry.commits?.length) return ` <span class="commits">${entry.commits.map((h) => `<a href="${esc(commitUrl(repo, h))}"><code>${esc(h.slice(0, 7))}</code></a>`).join(' ')}</span>`;
  if (entry.local?.length) return ` <span class="commits local">${entry.local.map((h) => `<code>${esc(h)}</code>`).join(' ')}</span>`;
  return '';
}

function release(p, r, i) {
  const id = `${p.repo}-${r.date}-${i}`;
  return `<article class="release" data-state="${r.state}" aria-labelledby="${id}">
<p class="release-lane">${esc(p.name)}</p>
<h3 id="${id}" class="no-anchor">${esc(r.title)}</h3>
<p class="release-state">${state(r.state)}${r.deployedBy ? ` by <a href="${esc(r.deployedBy.run)}">the deploy of ${esc(r.deployedBy.at.slice(0, 7))}</a>` : ''}</p>
<ul>
${r.entries.map((e) => `<li>${esc(e.text)}${commits(p.repo, e)}</li>`).join('\n')}
</ul>
</article>`;
}

// The whole history at its true scale: lanes across, time along.
function overview() {
  const all = projects.flatMap((p) => p.releases.map((r) => day(r.date)));
  const first = Math.min(...all);
  const last = Math.max(...all, day(checked));
  const W = 1200, laneH = 34, top = 18, left = 0, H = top + projects.length * laneH + 34;
  const x = (iso) => left + ((day(iso) - first) / (last - first)) * (W - 24);
  const months = [];
  for (let [y, m] = parts(new Date(first * 864e5).toISOString().slice(0, 10)); ; m++) {
    if (m > 12) { m = 1; y++; }
    const iso = `${y}-${String(m).padStart(2, '0')}-01`;
    if (day(iso) > last) break;
    if (day(iso) >= first) months.push(iso);
  }
  const lanes = projects.map((p, i) => {
    const y = top + i * laneH + laneH / 2;
    const marks = p.releases.map((r) => {
      const cx = x(r.date).toFixed(1);
      return `<path class="ov-${r.state}" d="M${cx} ${y - 7}l7 7-7 7-7-7z"/>`;
    }).join('');
    return `<line class="ov-lane" x1="0" x2="${W}" y1="${y}" y2="${y}"/><text class="ov-name" x="4" y="${y - 9}">${esc(p.name)}</text>${marks}`;
  }).join('');
  const ticks = months.map((iso) => `<line class="ov-tick" x1="${x(iso).toFixed(1)}" x2="${x(iso).toFixed(1)}" y1="${H - 34}" y2="${H - 26}"/><text class="ov-month" x="${(x(iso) + 4).toFixed(1)}" y="${H - 12}">${SHORT[parts(iso)[1] - 1]}</text>`).join('');
  const today = x(checked).toFixed(1);
  return `<figure class="overview">
<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="ov-title"><title id="ov-title">Every release, by project, from ${longDate(new Date(first * 864e5).toISOString().slice(0, 10))} to ${longDate(checked)}. Most of the work falls in the last two days.</title>
${lanes}<line class="ov-axis" x1="0" x2="${W}" y1="${H - 34}" y2="${H - 34}"/>${ticks}
<line class="ov-today" x1="${today}" x2="${today}" y1="4" y2="${H - 34}"/>
</svg>
<figcaption>At true scale, a lane per project; the rule is the day this page was checked.</figcaption>
</figure>`;
}

export default function changelog() {
  const latest = timeline()[0];
  const dates = [...new Set(projects.flatMap((p) => p.releases.map((r) => r.date)))].sort().reverse();
  const legend = `<ul class="state-legend" aria-label="States">
${Object.keys(STATES).map((id) => `<li data-state="${id}"><i aria-hidden="true"></i><strong>${esc(STATES[id].label)}</strong> ${esc(STATES[id].text)}</li>`).join('\n')}
</ul>`;
  const rows = dates.map((d, i) => {
    const gap = i + 1 < dates.length ? day(d) - day(dates[i + 1]) : 0;
    return `<li class="day">
<h2 class="day-date no-anchor" id="d-${d}"><time datetime="${d}">${longDate(d)}</time></h2>
<div class="lanes">
${projects.map((p) => `<div class="lane" data-lane="${esc(p.repo)}">${p.releases.map((r, j) => (r.date === d ? release(p, r, j) : '')).join('')}</div>`).join('\n')}
</div>
${gap > 7 ? `<p class="day-gap" aria-hidden="true">${gap} days</p>` : ''}
</li>`;
  }).join('\n');
  return {
    path: '/changelog/',
    title: 'Changelog',
    description: 'What changed in ISN, VISN, the workbench, the editor extension and this site, from their git history, newest first.',
    body: `
<header class="page-head">
<p class="kicker">Changelog</p>
<h1>What changed, and when</h1>
<p class="lede">What changed in each project, from its git history, newest first. Merged work links to its commits on GitHub; work committed only locally lists its hashes without a link.</p>
<p>Checked on ${longDate(checked)}; the latest entry is from ${longDate(latest.date)}.</p>
</header>
${overview()}
${legend}
<div class="lane-heads" aria-hidden="true">${projects.map((p) => `<span>${esc(p.name)}</span>`).join('')}</div>
<ol class="history">
${rows}
</ol>
<p>The repositories: ${projects.map((p) => `<a href="https://github.com/umayl/${esc(p.repo)}">umayl/${esc(p.repo)}<span class="ext" aria-hidden="true">↗</span></a>`).join(', ')}.</p>
`,
  };
}
