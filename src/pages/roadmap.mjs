import {
  PROPERTIES, TIERS, chapters, coda, evidence, evidenceBacking, evidenceTests, hero, horizon, limits, limitsSource,
  mission, next, now, principles, problem, questions, readmeAt, roadmapAt, scale, support, workbench,
} from '../content/roadmap.mjs';
import { PROJECTS } from '../content/status.mjs';
import { esc, inline, nt } from '../lib/render.mjs';

// Text from the content modules is escaped; `code` spans become notation.
const rich = (s) => String(s ?? '').split('`').map((part, i) => (i % 2 ? nt(part) : esc(part))).join('');
const link = (href, text) => `<a href="${esc(href)}">${rich(text)}</a>`;
const tier = (id) => `<span class="tier tier-${id}">${esc(TIERS[id].label)}</span>`;
const publicNow = now;

function chapter(id, inner) {
  const ch = chapters.find((c) => c.id === id);
  return `<section class="chapter section" data-motion="section" id="${ch.id}-chapter" aria-labelledby="${ch.id}">
<div class="rule" aria-hidden="true"><span class="numeral">${esc(ch.number)}</span><i class="ticks"></i></div>
<p class="kicker">${esc(ch.kicker)}</p>
<h2 id="${ch.id}">${rich(ch.title)}</h2>
<p class="lede">${rich(ch.lede)}</p>
${(ch.body ?? []).map((p) => `<details class="chapter-note"><summary>About the status shapes</summary><p>${rich(p)}</p></details>`).join('\n')}
${inner}
</section>`;
}

// The bracket forms are schematic labels for project status, not executable
// entries or operators. Each item remains a link to its full description.
const TIER_SHAPES = { now: '[a ⇒ b]', next: '[a ⇒]', horizon: '[⇒]' };
const tierAxis = (hl) => {
  const name = (id, count) => `<p class="tier-name"><span class="tier-label">${esc(TIERS[id].label)}</span> <code class="gram" aria-hidden="true">${inline(hl, TIER_SHAPES[id])}</code> <span class="tier-count">${count}</span></p>`;
  const block = (id, target, label) => `<li><a class="blk" href="#${esc(target)}"><span class="vh">${esc(TIERS[id].label)}: ${esc(label)}</span><span class="bracket-label" aria-hidden="true">${esc(label)}</span></a></li>`;
  const blocks = (id, items, label) => items.map((item) => block(id, `${id}-${item.id}`, label(item))).join('');
  return `<figure class="tier-axis">
<ol class="tier-band">
<li class="tier-group" data-tier="now">${name('now', `${publicNow.length} built and tested`)}<ol class="tier-blocks">${blocks('now', publicNow, (i) => i.title)}</ol></li>
<li class="tier-group" data-tier="next">${name('next', `${next.length} planned or under way`)}<ol class="tier-blocks">${blocks('next', next, (i) => i.title)}</ol></li>
<li class="tier-group" data-tier="horizon">${name('horizon', `${horizon.length} imagined`)}<ol class="tier-blocks">${blocks('horizon', horizon, (i) => i.title)}</ol></li>
</ol>
<figcaption>Every item, arranged from built to imagined. Brackets are schematic scope shapes, not complete executable ISN entries or status operators; each block links to its item.</figcaption>
</figure>`;
};

const nowItems = () => `<ol class="items items-now">
${publicNow.map((item) => {
  const row = PROJECTS.find((p) => p.name === item.status);
  return `<li id="now-${item.id}" data-motion="section">
<h3>${rich(item.title)}</h3>
<p>${rich(item.text)}</p>
<details>
<summary>Backed by ${item.backing.length} roadmap ${item.backing.length === 1 ? 'tick' : 'ticks'}</summary>
<ul>
${item.backing.map((b) => `<li>${link(roadmapAt(b.anchor), `ROADMAP ${b.section}`)}: ${rich(b.tick)}${b.note ? ` <small class="source-note">Clarification: ${rich(b.note)}.</small>` : ''}</li>`).join('\n')}
</ul>
${row ? `<p>Status table: ${esc(row.name)}, <a href="https://github.com/umayl/${esc(row.repo)}">umayl/${esc(row.repo)}</a>.</p>` : ''}
</details>
</li>`;
}).join('\n')}
</ol>`;

const nextItems = () => `<ol class="items items-next">
${next.map((item) => `<li id="next-${item.id}" data-motion="section">
<p class="target-context">Next: planned or under way</p>
<h3>${rich(item.title)}</h3>
<p>${rich(item.text)}</p>
${item.progress ? `<p class="progress"><strong>Under way:</strong> ${rich(item.progress)}</p>` : ''}
<p class="source">Roadmap: ${item.roadmap.map((r) => link(roadmapAt(r.anchor), r.label)).join(', ')}</p>
</li>`).join('\n')}
</ol>`;

const properties = () => `<dl class="properties">
${Object.entries(PROPERTIES).map(([id, p]) => `<div id="property-${id}">
<dt>${rich(p.name)} ${tier(p.tier)}</dt>
<dd>${rich(p.text)} ${p.backing.map((b) => link(b.href, b.label)).join(', ')}</dd>
</div>`).join('\n')}
</dl>`;

const visibleCaveat = {
  missions: 'ISN is not qualified for use in flight software, and no such qualification is under way.',
  medical: 'No clinical validation exists or is claimed.',
  assurance: 'Using ISN as certification evidence would need tool qualification, which does not exist.',
};
const horizonItems = () => `<ol class="items items-horizon">
${horizon.map((h) => `<li id="horizon-${h.id}" data-motion="section">
<article>
<p class="target-context">Horizon: research direction</p>
<p class="domain">${rich(h.domain)}</p>
<h3>${rich(h.title)}</h3>
<p>${rich(h.faces)}</p>
${visibleCaveat[h.id] ? `<p class="caveat">${rich(visibleCaveat[h.id])}</p>` : ''}
<details>
<summary>How it could work and what remains unresolved</summary>
<p>${rich(h.how)}</p>
<p class="rests-on">Rests on: ${h.properties.map((id) => `<a href="#property-${id}">${rich(PROPERTIES[id].name)}</a>`).join(', ')}</p>
<p class="first-step">First step: ${h.firstStep.map((r) => link(roadmapAt(r.anchor), `ROADMAP ${r.label}`)).join(', ')}</p>
<p><strong>Still unresolved</strong></p>
<ul>
${h.unresolved.filter((u) => u !== visibleCaveat[h.id]).map((u) => `<li>${rich(u)}</li>`).join('\n')}
</ul>
</details>
</article>
</li>`).join('\n')}
</ol>
<h3 class="sub">The properties these directions rest on</h3>
${properties()}`;

const scaleItems = () => `<ol class="rungs">
${scale.rungs.map((r) => `<li data-tier="${esc(r.tier)}">${tier(r.tier)} <strong>${rich(r.size)}</strong>. ${rich(r.text)}</li>`).join('\n')}
</ol>
<p class="caveat">${rich(scale.caveat)} ${link(roadmapAt('ii-benchmarks'), 'ROADMAP II, Benchmarks')}.</p>`;

const limitItems = () => `<ul class="limits">
${limits.map((l) => `<li>${rich(l)}</li>`).join('\n')}
</ul>
<p class="source">The full list: ${link(readmeAt(limitsSource.anchor), limitsSource.label)}.</p>`;

const principleItems = () => `<ol class="principles">
${principles.map((p) => `<li><h3>${rich(p.title)}</h3><p>${rich(p.text)}</p></li>`).join('\n')}
</ol>`;

const supportItems = () => {
  const { contact } = support;
  return `${support.why.map((p) => `<p>${rich(p)}</p>`).join('\n')}
<div class="contact">
<h3 id="get-in-touch">${rich(contact.label)}</h3>
<p>${rich(contact.text)}</p>
<div class="address"><a href="${esc(`mailto:${contact.email}`)}">${esc(contact.email)}</a><button type="button" class="copy" data-copy="${esc(contact.email)}" aria-live="polite" hidden>Copy address</button></div>
</div>
${support.sponsorUrl ? `<p class="sponsor"><a href="${esc(support.sponsorUrl)}">Sponsor the work</a></p>` : ''}
<h3>Other ways to help</h3>
<ul class="ways">
${support.ways.filter((w) => w.title !== 'Reach out on GitHub').map((w) => `<li><strong>${rich(w.title)}.</strong> ${rich(w.text)} ${link(w.href, w.label)}</li>`).join('\n')}
</ul>`;
};

const questionItems = (c) => `<ol class="questions">
${questions.map((q) => `<li>
<h3>${esc(q.layer)}</h3>
<p>${rich(q.question)}</p>
<p>${q.link.page ? `<a href="${esc(c.base + q.link.page)}">${esc(q.link.label)}</a>` : `<a href="#${esc(q.link.anchor)}">${esc(q.link.label)}</a>`}</p>
</li>`).join('\n')}
</ol>`;

const evidenceItems = () => `<ol class="evidence">
${evidence.map((e) => `<li id="evidence-${e.id}" data-motion="section">
<h3>${rich(e.title)}</h3>
<p>${rich(e.text)}</p>
<p class="source">Programs: ${e.files.map((f) => `<code>${esc(f.label)}</code>`).join(', ')}${e.readme ? `. Specification: ${esc(e.readme.label)}` : ''}. ${link(e.files[0].href, 'Open repository')}.</p>
<details><summary>Test names</summary><p class="tests">${e.tests.map((t) => `<code>${esc(t)}</code>`).join(', ')}.</p></details>
</li>`).join('\n')}
</ol>
<p class="source">The named tests are in <code>tests/demos.rs</code> in the ${link(evidenceTests, 'repository')}; these demonstrations are ticked under ${esc(evidenceBacking.label)}.</p>`;

const workbenchPlan = (c) => {
  const ref = (s) => link(s.doc === 'readme' ? readmeAt(s.anchor) : roadmapAt(s.anchor), s.label);
  const study = (id, name) => `<figure class="workbench-study">
<figcaption><strong>${esc(name)}</strong></figcaption>
<video controls playsinline preload="metadata" aria-label="${esc(name)}: dark design study">
<source src="${esc(c.base)}media/workbench-${id}-dark.mp4" type="video/mp4">
<a href="${esc(c.base)}media/workbench-${id}-dark.mp4">Download the dark design study</a>.
</video>
<details class="workbench-study-light">
<summary>Watch the light version</summary>
<video controls playsinline preload="none" aria-label="${esc(name)}: light design study">
<source src="${esc(c.base)}media/workbench-${id}-light.mp4" type="video/mp4">
<a href="${esc(c.base)}media/workbench-${id}-light.mp4">Download the light design study</a>.
</video>
</details>
</figure>`;
  return `<p>${tier('next')} ${rich(workbench.state)}</p>
<ul class="plan">
${workbench.plan.map((p) => `<li>${rich(p)}</li>`).join('\n')}
</ul>
<p>${rich(workbench.principle)}</p>
<p class="progress"><strong>Under way:</strong> ${rich(workbench.progress)}</p>
<p><strong>Design studies, not a released application.</strong> These silent mockups explore three ways to see and interact with a study. They were made before later ISN and VISN changes, so their notation and behavior may be outdated. The current workbench is an early, incomplete prototype and is not publicly deployed.</p>
<p>The workbench is intended to bring elements from all three studies together through different views of the same study. That integration is not yet complete.</p>
<p>ISN describes the system; VISN describes how to draw it. The planned view system would let a person switch between presentations without changing the underlying study, inspect the readings behind a drawing, and make visual edits that are reflected in the notation. A trail would keep those choices revisitable.</p>
${study('a', 'A · Instrument')}
${study('b', 'B · Orbit')}
${study('c', 'C · Notation')}
<figure class="workbench-study">
<figcaption><strong>D · Interactive v2 Concept Study</strong> &mdash; <a href="${esc(c.base)}study/" target="_blank" rel="noopener">Open full screen &nearr;</a></figcaption>
<p>A barebones, self-contained interactive study exploring the unified <code>.isn</code>/<code>.visn</code> sheet, view dropdown and catalog, hooked 3D domain previews, and the full architecture thesis. <a href="${esc(c.base)}study/" target="_blank" rel="noopener">Open the interactive study &nearr;</a></p></figure>
<p class="source">Specification and plan: ${workbench.spec.map(ref).join(', ')}.</p>`;
};

export default function roadmapPage(c) {
  return {
    path: '/roadmap/',
    title: 'Roadmap',
    description: 'The evidence, the status, the plan and the horizon of ISN: what is built and tested now, what is on the roadmap next, and where hybrid continuous-discrete notation could reach.',
    body: `
<div class="roadmap">
<header class="page-head roadmap-head" aria-labelledby="roadmap-title">
<div class="roadmap-intro">
<p class="kicker">${esc(hero.kicker)}</p>
<h1 id="roadmap-title">${rich(hero.title)}</h1>
<p class="lede">${rich(hero.lede)}</p>
<details class="mission"><summary>${rich(mission.title)}</summary><p>${rich(mission.statement)}</p></details>
</div>
<nav class="chapter-nav" aria-label="Chapters"><ol>
${chapters.map((ch) => `<li><a href="#${ch.id}"><span>${esc(ch.number)}</span> ${esc(ch.kicker)}</a></li>`).join('\n')}
</ol></nav>
</header>

${chapter('questions', questionItems(c))}
${chapter('problem', problem.map((p) => `<p>${rich(p)}</p>`).join('\n'))}
${chapter('evidence', evidenceItems())}
${chapter('status', c.statusTable())}
${chapter('workbench', workbenchPlan(c))}
${chapter('tiers', `${tierAxis(c.hl)}
<details class="tier-definitions"><summary>How the status categories are defined</summary><dl class="tiers">
${Object.entries(TIERS).map(([id, t]) => `<div><dt>${tier(id)}</dt><dd>${rich(t.definition)}</dd></div>`).join('\n')}
</dl></details>
<h3 class="sub">Now: built and tested</h3>
${nowItems()}
<h3 class="sub">Next: on the roadmap</h3>
${nextItems()}`)}
${chapter('use-cases', `${horizonItems()}
<h3 class="sub">${rich(scale.title)}</h3>
<p>${rich(scale.lede)}</p>
${scaleItems()}`)}
${chapter('limits', limitItems())}
${chapter('principles', principleItems())}
${chapter('support', supportItems())}

<section class="coda" data-motion="section" aria-labelledby="coda">
<h2 id="coda">${rich(coda.title)}</h2>
<p>${rich(coda.text)} ${link(roadmapAt('roadmap'), 'The roadmap on GitHub')}, <a href="${esc(c.base)}install/">install the reader</a>, or <a href="https://github.com/umayl/isn/issues">open an issue</a>.</p>
<p class="support-line"><a href="#get-in-touch">${rich(support.footerLine.text)}</a></p>
</section>
</div>
`,
  };
}
