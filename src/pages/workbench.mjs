import { instrument, nt } from '../lib/render.mjs';

export default function workbench(c) {
  const { hl, v, a } = c;
  return {
    path: '/workbench/',
    title: 'Workbench',
    description: 'The ISN workbench, planned: an editor and inspector where visualization, verification and interaction are queries over the same object.',
    body: `
<h1>The workbench</h1>
<p><strong>Planned.</strong> The workbench is planned as a Flutter application for desktop and the web, over the Rust core. Nothing of it is built yet. When its web build exists, it is planned to be published at this address.</p>
<p>What if visualization, verification, and interaction are not additional features of a language, but different queries over the same mathematical object?</p>

<section aria-labelledby="what">
<h2 id="what">What is planned</h2>
<ul>
<li>A timeline of the axis: scopes as bars, gaps hatched, and a scrubber for <i>t</i>.</li>
<li>An inspector: the winning line for every key, linked to its source, and the dependency tree behind it.</li>
<li>A panel of free inputs, bound by sliders or values.</li>
<li>A VISN canvas that follows the scrubber, with edits on the canvas reflected in the source.</li>
<li>A persistent trail of choices that can be revisited.</li>
</ul>
<p>The workbench is planned to add no meaning: everything it shows is a query over the same winners. Specification: <a href="${c.readme('xic-the-workbench')}">XI.C The workbench</a> and <a href="${c.readme('viif-queries')}">VII.F Queries</a>; plan: <a href="${c.roadmap}#iv-workbench">the roadmap, IV</a>.</p>
</section>

<section aria-labelledby="piece">
<h2 id="piece">A fixed piece of it</h2>
<p>The instruments on this site show one small part of that idea. The reference reader read every coordinate the slider can reach when the site was built, and the slider only shows those readings. Here, ${nt('light')} cycles through its colours, calling itself at the end of each period:</p>
${instrument(hl, a.light, v.light, { id: 'light', rev: c.rev })}
</section>
`,
  };
}
