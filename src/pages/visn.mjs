import { instrument, nt, readingsTable } from '../lib/render.mjs';

export default function visn(c) {
  const { hl, v, a } = c;
  const at2 = v.ballView.readings.find((r) => r.at === '2');
  const fill2 = a.ballView.frames.find((f) => f.t === 2).keys.find((k) => k.name === 'fill');
  return {
    path: '/visn/',
    title: 'VISN',
    description: 'VISN: views written in ISN’s own syntax. A view is an ISN stream whose keys are visual, and VISN adds a vocabulary, not syntax.',
    body: `
<h1>VISN</h1>
<p>A view is an ISN stream whose keys are visual. VISN adds a vocabulary, not syntax. Built in <a href="https://github.com/umayl/visn">umayl/visn</a>, and tested on every example in its documentation: the vocabulary of keys and marks, ${nt('visn scene')} and the scene format. Planned: edits on the drawing that flow back to the text, the built-in views Lanes and Orbit, and drags that write back through known inverses. Nothing on this site draws a view; the instrument below reads one with the ISN reader, as an ordinary stream.</p>
<p>What if that structure already contained nearly everything necessary to observe, inspect, and interact with the system it describes?</p>

<section aria-labelledby="view">
<h2 id="view">A view of the ball</h2>
${instrument(hl, a.ballView, v.ballView, { id: 'ball-view', rev: c.rev })}
<details>
<summary>The readings shown, as a table</summary>
${readingsTable(v.ballView)}
</details>
<p>At 2, the one instant of impact, ${nt('fill')} reads ${nt(fill2.display)}. Per-key precedence keeps the rest: line ${at2.lines.fill} overrides ${nt('fill')} and nothing else, so ${nt('mark')} still comes from line ${at2.lines.mark} and ${nt('y')} from line ${at2.lines.y}. ${nt('mint')} and ${nt('red')} are ordinary bindings, because VISN knows no colour names: a fill is a block ${nt('{ r, g, b }')} in sRGB, each channel from 0 to 1, and a fade is a path inside each channel. ${nt('height')} is bound nowhere, so it is a free name, and the reading keeps ${nt('y')} as the symbol ${nt('height(2)')} until a model binds it.</p>
<p>The keys are ${nt('mark')} (${nt('dot')}, ${nt('line')} or ${nt('text')}), ${nt('x')}, ${nt('y')}, ${nt('z')}, ${nt('x2')}, ${nt('y2')}, ${nt('z2')}, ${nt('size')}, ${nt('fill')} and ${nt('text')}. ${nt('visn scene')} reads a view at a coordinate and writes a scene: the marks, each key’s number, colour or text, and the line that won it. A renderer draws the scene without knowing ISN. A key the view leaves out, like ${nt('x')} and ${nt('size')} here, is recorded as absent and never invented. <a href="https://github.com/umayl/visn/blob/main/docs/scene.md">The scene format</a> is specified in umayl/visn.</p>
<p>A view is read by the same rules as any stream. Once the checker reports declarations that never win, a mark that never appears will be one of them. Specification: <a href="${c.readme('xib-visn')}">XI.B VISN</a>; plan: <a href="${c.roadmap}#iii-visn">the roadmap, III</a>.</p>
</section>
`,
  };
}
