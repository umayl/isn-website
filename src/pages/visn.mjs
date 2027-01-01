import { code, esc, instrument, nt, readingsTable, terminal } from '../lib/render.mjs';

const ext = '<span class="ext" aria-hidden="true">↗</span>';
const rgb = (f) => `rgb(${Math.round(f.r * 255)} ${Math.round(f.g * 255)} ${Math.round(f.b * 255)})`;

// The scenes `visn scene` wrote for the README's view, one panel per
// coordinate. The view writes only y, so each dot sits at the centre of x,
// as the scene format says a renderer must draw it.
function scenes(s) {
  const W = 150, H = 260, top = 24, bottom = 64, ymax = 10;
  const yOf = (y) => top + (1 - y / ymax) * (H - top - bottom);
  const panels = s.frames.map((f, i) => {
    const m = f.marks[0];
    const x0 = i * W;
    const cy = yOf(m.y.float);
    const hit = f.at === '2';
    return `<g transform="translate(${x0} 0)">
<line x1="0" y1="${top}" x2="0" y2="${H - bottom}" stroke="#d2d6dd"/>
<line x1="12" y1="${H - bottom}" x2="${W - 12}" y2="${H - bottom}" stroke="#0c0e12"/>
${hit ? `<rect x="6" y="${top - 12}" width="${W - 12}" height="${H - bottom - top + 12}" fill="none" stroke="#0c0e12"/>` : ''}
<circle cx="${W / 2}" cy="${cy.toFixed(1)}" r="13" fill="${rgb(m.fill)}" stroke="#0c0e12" stroke-width="1"/>
<text x="${W / 2}" y="${H - bottom + 26}" text-anchor="middle" class="sc-t">t = ${esc(f.at)}</text>
<text x="${W / 2}" y="${H - bottom + 46}" text-anchor="middle" class="sc-k">y ${esc(m.y.key)} · line ${m.y.line}</text>
</g>`;
  }).join('');
  const desc = s.frames.map((f) => `at ${f.at}, one dot at y ${f.marks[0].y.key}, fill ${f.marks[0].fill.r}, ${f.marks[0].fill.g}, ${f.marks[0].fill.b}`).join('; ');
  return `<svg viewBox="0 0 ${W * s.frames.length} ${H}" role="img" aria-labelledby="scene-title scene-desc">
<title id="scene-title">Five scenes of the ball view, at t = 0 to 4</title>
<desc id="scene-desc">${esc(desc)}.</desc>
${panels}
</svg>`;
}

export default function visn(c) {
  const { hl, v, a } = c;
  const at2 = v.ballView.readings.find((r) => r.at === '2');
  const fill2 = a.ballView.frames.find((f) => f.t === 2).keys.find((k) => k.name === 'fill');
  const s = c.visnScene;
  return {
    path: '/visn/',
    title: 'VISN',
    description: 'VISN: views written in ISN’s own syntax. A view is an ISN stream whose keys are visual, and VISN adds a vocabulary, not syntax.',
    body: `
<header class="page-head">
<p class="kicker">Ecosystem · <a href="https://github.com/isn-lang/visn">isn-lang/visn${ext}</a></p>
<h1>VISN: a view is a stream</h1>
<p class="lede">A view is an ISN stream whose keys are visual. VISN adds a vocabulary, not syntax: ten keys, three marks and one colour rule.</p>
<p>Built: the vocabulary of keys and marks, ${nt('visn scene')}, the scene format, and the Lanes and Orbit views. VISN tests check the scenes shown in its documentation. Planned: edits on the drawing that flow back to the text, and drags that write back through known inverses.</p>
<p><a href="${c.base}library/">Community view library</a>: recorded commits, licences and reader check results from the published index.</p>
</header>

<section class="section" data-motion="section" aria-labelledby="view">
<p class="kicker">Read as a stream</p>
<h2 id="view">A view of the ball</h2>
<p>The ISN reader reads a view like any other stream. Move <i>t</i>: at the instant of impact, one line overrides ${nt('fill')} and nothing else. Each frame passes the displayed coordinate explicitly as the view's ${nt('timeₜ')} input; it is not an implicit variable inside the value.</p>
${instrument(hl, a.ballView, v.ballView, { id: 'ball-view', rev: c.rev })}
<details>
<summary>The readings shown, as a table</summary>
${readingsTable(v.ballView)}
</details>
<p>At 2, the one instant of impact, ${nt('fill')} reads ${nt(fill2.display)}. Per-key precedence keeps the rest: line ${at2.lines.fill} overrides ${nt('fill')} and nothing else, so ${nt('mark')} still comes from line ${at2.lines.mark} and ${nt('y')} from line ${at2.lines.y}. ${nt('mint')} and ${nt('red')} are ordinary bindings, because VISN knows no colour names: a fill is a block ${nt('{ r, g, b }')} in sRGB, each channel from 0 to 1. ${nt('height')} is bound nowhere here, so it is a free name, and the reading keeps ${nt('y')} as the symbol ${nt('height(2)')} until a model binds it.</p>
</section>

${s ? `<section class="section" data-motion="section" aria-labelledby="scene">
<p class="kicker">Drawn as a scene</p>
<h2 id="scene">What ${nt('visn scene')} draws</h2>
<p>Bind ${nt('height')} and the view becomes a picture. This is the first view in the VISN README, with ${nt('height')} falling from 10 over five units of <i>t</i>. Each scene passes its displayed coordinate explicitly to ${nt('ball_view')} as ${nt('timeₜ')} and reads the view there: the dot's ${nt('y')} and ${nt('fill')} are the scene's numbers, and the line under each panel is the line that won ${nt('y')}.</p>
<figure class="scene">
${scenes(s)}
<figcaption>The view writes no ${nt('x')} and no ${nt('size')}. The scene records both as absent and never invents them, so each dot is drawn at the centre of <i>x</i> at a default size. At 2 the point scope wins ${nt('fill')}: red, from line ${s.frames.find((f) => f.at === '2').marks[0].fill.line}.</figcaption>
</figure>
<details>
<summary>The program the scenes were read from</summary>
${code(hl, s.source, { label: 'The program and its view', file: 'ball_view.isn' })}
</details>
</section>` : ''}

<section class="section" data-motion="section" aria-labelledby="keys">
<p class="kicker">The vocabulary</p>
<h2 id="keys">Ten keys, three marks</h2>
<p>The keys are ${nt('mark')} (${nt('dot')}, ${nt('line')} or ${nt('text')}), ${nt('x')}, ${nt('y')}, ${nt('z')}, ${nt('x2')}, ${nt('y2')}, ${nt('z2')}, ${nt('size')}, ${nt('fill')} and ${nt('text')}. ${nt('visn scene')} reads a view at a coordinate and writes a scene: the marks, each key’s number, colour or text, and the line that won it. A renderer draws the scene without knowing ISN. <a href="https://github.com/isn-lang/visn">The scene format${ext}</a> is specified in isn-lang/visn.</p>
<p>A view is read by the same rules as any stream. Once the checker reports declarations that never win, a mark that never appears will be one of them. Specification: <a href="${c.readme('xib-visn')}">XI.B, VISN${ext}</a>; plan: <a href="${c.roadmap}">the roadmap, III: VISN${ext}</a>.</p>
<h3 id="install-visn">Install</h3>
<p>Like the reader, ${nt('visn')} builds from source with Cargo:</p>
${terminal(['cargo install --locked --git https://github.com/isn-lang/visn visn'], null, { label: 'VISN install command' })}
</section>
`,
  };
}
