import { instrument, nt, readingsTable } from '../lib/render.mjs';

export default function visn(c) {
  const { hl, v, a } = c;
  const at2 = v.ballView.readings.find((r) => r.at === '2');
  return {
    path: '/visn/',
    title: 'VISN',
    description: 'VISN, planned: views written in ISN’s own syntax. A view is an ISN stream whose keys are visual.',
    body: `
<h1>VISN</h1>
<p><strong>Planned.</strong> A view is an ISN stream whose keys are visual. VISN is planned to add a vocabulary, not syntax, and the code that turns a description into a scene. None of it is built yet: the reader below reads the view as an ordinary stream, and nothing draws it.</p>
<p>What if that structure already contained nearly everything necessary to observe, inspect, and interact with the system it describes?</p>

<section aria-labelledby="view">
<h2 id="view">A view of the ball</h2>
${instrument(hl, a.ballView, v.ballView, { id: 'ball-view', rev: c.rev })}
<details>
<summary>The readings shown, as a table</summary>
${readingsTable(v.ballView)}
</details>
<p>${nt('fill')} reads ${nt('red')} for the one instant of impact. Per-key precedence keeps the rest: at 2, line ${at2.lines.fill} overrides ${nt('fill')} and nothing else, so ${nt('mark')} still comes from line ${at2.lines.mark} and ${nt('y')} from line ${at2.lines.y}. ${nt('height')} is bound nowhere, so it is a free name, and the reading keeps ${nt('y')} as the symbol ${nt('height(2)')} until a model binds it.</p>
<p>The vocabulary of keys, marks and colours is planned and not fixed yet; the specification and the roadmap list the keys under consideration. A view is read by the same rules as any stream. Once the checker reports declarations that never win, a mark that never appears will be one of them. Specification: <a href="${c.readme('xib-visn')}">XI.B VISN</a>; plan: <a href="${c.roadmap}#iii-visn">the roadmap, III</a>.</p>
</section>
`,
  };
}
