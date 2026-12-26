import { code, inline, instrument, nt, readingsTable, terminal } from '../lib/render.mjs';
import { formatValue } from '../lib/isn.mjs';

const STEPS = [
  ['axis', 'One axis, streams and scopes'],
  ['later-wins', 'Later wins, per key'],
  ['gaps', 'Gaps and undefined'],
  ['cycles', 'Cycles'],
  ['never-finishes', 'What never finishes'],
  ['free-names', 'Free names and units'],
  ['language', 'Notation and language'],
];

export default function learn(c) {
  const { hl, v, a } = c;
  const r = (id, at) => v[id].readings.find((x) => x.at === at);
  const exactDrop = r('drop', '2.999').reading.value.key;
  const compactDrop = formatValue(exactDrop);
  const step = (i, body, pull = null) => `<section class="step" data-motion="section" id="step-${i + 1}" data-step-section aria-labelledby="${STEPS[i][0]}">
<div class="step-head"><span class="step-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
<p class="kicker">Step ${i + 1} of ${STEPS.length}</p>
<h2 id="${STEPS[i][0]}">${STEPS[i][1]}</h2></div>
${pull ? `<div class="pull">${pull[0]}<p>${pull[1]}</p></div>` : ''}
${body}
<nav class="step-next" aria-label="Step ${i + 1}">${i > 0 ? `<a href="#${STEPS[i - 1][0]}"><span>Previous</span>${STEPS[i - 1][1]}</a>` : '<span></span>'}${i < STEPS.length - 1 ? `<a href="#${STEPS[i + 1][0]}"><span>Next: step ${i + 2}</span>${STEPS[i + 1][1]}</a>` : `<a href="${c.base}install/"><span>Next</span>Install the reader</a>`}</nav>
</section>`;
  return {
    path: '/learn/',
    title: 'Learn',
    description: 'Learn ISN in seven steps: scopes on one axis, later wins per key, gaps, cycles, what never finishes, free names, and the language.',
    body: `
<header class="page-head">
<p class="kicker">Learn</p>
<h1>Learn ISN in seven steps</h1>
<p class="lede">Each step is a short example from the specification, read by the reference reader. Move <i>t</i> through a precomputed sample of its displayed axis; every reading names the line that supplied it.</p>
</header>

<div class="learn-grid">
<nav class="tracker" data-tracker aria-label="Steps">
<p>Step <span data-step-now>1</span> of ${STEPS.length}</p>
<ol>${STEPS.map(([id, t], i) => `<li><a href="#${id}" data-n="${i + 1}">${t}</a></li>`).join('')}</ol>
</nav>
<div class="steps">

${step(0, `
<p>The subscript <i>t</i> marks the axis of progression. It is most naturally read as time, but nothing makes it temporal: it can be distance, temperature, an index or any other trajectory. ${nt('2ₜ')} is a coordinate; ${nt('2')} is a number. There is one axis, but its read coordinate is not an implicit variable inside values. A bare ${nt('t')} follows the ordinary rules for names; pass a coordinate explicitly as an input when a value needs it.</p>
<p>A stream is a name, optional inputs and a body of entries. Each entry is a scope, a colon and a value:</p>
${instrument(hl, a.signal, v.signal, { id: 'signal', rev: c.rev })}
<p class="range-note"><strong>Displayed sample:</strong> <i>t</i> = −2 to 7, in ¼-unit steps. This finite window is for this example, not a boundary in ISN.</p>
<p>${nt('signal')} reads ${r('signal', '-1').got} before 0, ${r('signal', '0').got} from 0 to 5, ${r('signal', '3').got} at exactly 3, and ${r('signal', '6').got} again after 5. Line ${r('signal', '-1').lines._} is a fallback: a broad scope written first, which later scopes override wherever they apply. Even a constant has a scope.</p>
<table>
<caption>The five forms of scope</caption>
<thead><tr><th scope="col">Scope</th><th scope="col">Covers</th></tr></thead>
<tbody>
<tr><td>${inline(hl, '[a ⇒ b]')}</td><td>every coordinate from <i>a</i> to <i>b</i>, both ends included</td></tr>
<tr><td>${inline(hl, '[a]')}</td><td>the single coordinate <i>a</i></td></tr>
<tr><td>${inline(hl, '[a ⇒]')}</td><td><i>a</i> onward; the missing end is ${nt('∞ₜ')}, clipped by the parent</td></tr>
<tr><td>${inline(hl, '[⇒ b]')}</td><td>up to <i>b</i>; the missing start is ${nt('−∞ₜ')}, clipped by the parent</td></tr>
<tr><td>${inline(hl, '[⇒]')}</td><td>the whole parent span</td></tr>
</tbody>
</table>
<p>Streams are passive. A stream holds no state and pushes nothing; it produces a value only when it is read at a coordinate. Specification: <a href="${c.readme('iia-one-axis')}">II.A One axis</a> and <a href="${c.readme('iib-streams-and-scopes')}">II.B Streams and scopes</a>.</p>
`, [inline(hl, '[3ₜ] : 2'), 'A scope, a colon and a value. Without the arrow, a scope is a single instant.'])}

${step(1, `
<p>Within a stream, each entry supersedes the entries before it wherever they overlap. When both values are blocks, precedence is settled separately for each key, as the CSS cascade settles each property:</p>
${instrument(hl, a.perKey, v.perKey, { id: 'per-key', rev: c.rev })}
<p>At 1.5, line ${r('perKey', '1.5').lines.velocity} wins ${nt('velocity')}, and ${nt('mass')} still comes from line ${r('perKey', '1.5').lines.mass}: the reading is ${nt(r('perKey', '1.5').got)}. Replacing whole blocks instead would erase ${nt('mass')} the moment ${nt('velocity')} changed, and the ball on the <a href="${c.base}">home page</a> would lose its mass at the instant of impact. Specification: <a href="${c.readme('iic-later-wins-per-key')}">II.C Later wins, per key</a>.</p>
`, [inline(hl, '[1ₜ ⇒] : { velocity: speed }'), 'A later block overrides only the keys it names.'])}

${step(2, `
<p>A coordinate that no scope covers has no value. Gaps are legal and deliberate: they are how a stream says <em>nothing here</em>, and they are never filled silently. The ball reads ${nt(r('ball', '-1').got)} at −1, before its first scope begins.</p>
<p>${nt('undefined')} is different. It is a declaration: it claims its scope like any other value, and wins or loses by order.</p>
${instrument(hl, a.sensor, v.sensor, { id: 'sensor', rev: c.rev })}
<p>For each read, the displayed coordinate is passed explicitly as ${nt('timeₜ')} to the stream. At 2, for example, the site reads ${nt('sensor(2ₜ)')} at 2; the value does not depend on an implicit ${nt('t')}.</p>
<p>${nt('sensor')} reads ${r('sensor', '2').got} at 2, ${nt(r('sensor', '3').got)} from 3 to 4, and ${r('sensor', '5').got} at 5. A gap and ${nt('undefined')} both mean <em>no value</em>, but only ${nt('undefined')} overrides: a gap cannot hide what an earlier entry declared. Specification: <a href="${c.readme('iid-gaps-undefined-and-the-terminal-sink')}">II.D Gaps, undefined and the terminal sink</a>.</p>
`, [inline(hl, '[3ₜ ⇒ 4ₜ] : undefined'), 'A gap says nothing; undefined is a value, and it wins by order.'])}

${step(3, `
<p>A cycle is a self-call at the end of its period:</p>
${instrument(hl, a.light, v.light, { id: 'light', rev: c.rev })}
<p>${inline(hl, 'light(0ₜ)')} reads ${nt(r('light', '0').got)} at 0, ${nt(r('light', '31').got)} at 31, ${nt(r('light', '59').got)} at 59, ${nt(r('light', '60').got)} at 60, by way of the self-call on line ${r('light', '60').lines._}, and ${nt(r('light', '1000').got)} at 1000. Specification: <a href="${c.readme('iiic-cycles')}">III.C Cycles</a>.</p>
`, [inline(hl, '[xₜ + 60ₜ ⇒] : light(xₜ + 60ₜ)'), 'A cycle is a self-call at the end of its period.'])}

${step(4, `
<p>Some reads would never finish. A ball dropped from 4.9 bounces with half its speed each time:</p>
${code(hl, v.drop.source, { label: v.drop.file, file: v.drop.file })}
${readingsTable(v.drop, { caption: 'Drop readings by the reference reader', cols: ['key', 'note'] })}
<p>Each row passes its coordinate explicitly as ${nt('timeₜ')} and reads the stream at that same coordinate; for example, ${nt('drop(1.5ₜ)')} is read at 1.5. Numbers remain exact in the reader. At 2.999, the compact display is ${nt(compactDrop.display)}${compactDrop.approximate ? ' (approximate)' : ''}; the exact rational remains available in the table above. Each bounce lasts half as long as the one before, so the bounces pile up at <i>t</i> = 3. Without the rest scope ${inline(hl, '[3ₜ ⇒] : 0')}, a read at 3 would have to pass infinitely many bounces. Written last, the rest scope wins from 3 onward by order alone. ISN never iterates implicitly, solves equations or caps recursion at a depth of its own choosing. The host that runs a read sets its step budget, and a read that runs out of steps is reported as unfinished: not a value, and not an error. Specification: <a href="${c.readme('iiid5-accumulation')}">III.D.5 Accumulation</a>.</p>
`, [inline(hl, '[3ₜ ⇒] : 0'), 'Written last, the rest scope ends the infinite bounce by order alone.'])}

${step(5, `
<p>A name that is bound nowhere is a free input. It is neither an error nor a placeholder: like a letter in a formula, it is an input of the description, and a reading keeps it as a symbol. A free boundary gives a conditional reading:</p>
${code(hl, v.patient.source, { label: v.patient.file, file: v.patient.file })}
<p>On day 100, ${inline(hl, 'patient(rₜ)')} reads ${nt(r('patient', '100').got)}.</p>
<p>Units are free names too. ${nt('m')}, ${nt('s')} and ${nt('N')} multiply and divide like any other names, and a binding converts:</p>
${code(hl, v.units.source, { label: v.units.file, file: v.units.file })}
${readingsTable(v.units, { caption: 'Readings with that binding', cols: [] })}
<p>Adding unlike units has no simpler form, so ${inline(hl, '3·m + 2·s')} stays as written. The last conversion is the one behind the loss of the Mars Climate Orbiter in 1999: ground software reported thruster impulse in pound-force seconds where newton-seconds were expected, and the resulting trajectory errors built up over the cruise until the spacecraft was lost on arrival at Mars. Specification: <a href="${c.readme('iv-free-names-and-units')}">IV Free names and units</a>.</p>
`, [inline(hl, '[3ₜ ⇒ rₜ] : sick'), 'A name bound nowhere stays a symbol.'])}

${step(6, `
<p>The notation is what a person writes on paper or a whiteboard. The language is the same text with every ambiguity removed, so a machine can read it. It is ASCII, so that it can be typed on any keyboard and compared with any diff tool, and it accepts the Unicode spellings as aliases. Every program in the language is also notation, and both read it the same way:</p>
<div class="pair">
<figure>${code(hl, v.signal.source, { label: 'signal.isn in the notation', file: v.signal.file })}<figcaption>Notation</figcaption></figure>
<figure>${code(hl, v.signalAscii.source, { label: 'signal.isn in the language', file: v.signalAscii.file })}<figcaption>Language</figcaption></figure>
</div>
<p>The reference reader gives both the same reading, from the same line, at every coordinate from ${c.fmt(v.signal.axis.min)} to ${c.fmt(v.signal.axis.max)} in steps of 1/${v.signal.axis.den}.</p>
<table>
<caption>Spellings</caption>
<thead><tr><th scope="col">Notation</th><th scope="col">Language</th></tr></thead>
<tbody>${[['⇒', '=>'], ['ₜ', '_t'], ['∞', 'inf'], ['·', '*'], ['−', '-'], ['²', '^2']].map(([u, s]) => `<tr><td>${nt(u)}</td><td>${nt(s)}</td></tr>`).join('')}</tbody>
</table>
<p>Where the notation is ambiguous, the language says so. Juxtaposition, as in ${nt('2v')}, is a product on paper and an error in the language:</p>
${code(hl, v.juxtaposition.source, { label: v.juxtaposition.file, file: v.juxtaposition.file })}
${terminal([`isn check ${v.juxtaposition.file}`], v.juxtaposition.check.output)}
<p>Specification: <a href="${c.readme('viia-from-notation-to-language')}">VII.A From notation to language</a> and <a href="${c.readme('viig-diagnostics')}">VII.G Diagnostics</a>.</p>
`, [inline(hl, '[0_t => 5_t] : 1'), 'The language: the same text, typed on any keyboard.'])}

<aside class="cta-block" aria-labelledby="write-one">
<h2 id="write-one" class="no-anchor">Now write your own</h2>
<p>Install the reader, save a first file, check it and read it: four commands, on the install page.</p>
<a class="button" href="${c.base}install/">Install and write a first file</a>
</aside>
</div>
</div>

<section class="section" data-motion="section" aria-labelledby="read-on">
<p class="kicker">Further</p>
<h2 id="read-on">Read on in the specification</h2>
<p>The specification goes further than these seven steps:</p>
<ul>
<li><a href="${c.readme('iie-nesting')}">II.E Nesting</a>: children read at the parent's coordinate and clipped by its scope.</li>
<li><a href="${c.readme('iiib-reading-behind-and-ahead')}">III.B Reading behind and ahead</a>: shifted self-calls, and the recurrences they give.</li>
<li><a href="${c.readme('v-patterns')}">V Patterns</a>: comparisons instead of ${nt('if')}, events, state machines and requirement monitors.</li>
<li><a href="${c.readme('vi-shorthands')}">VI Shorthands</a>, and the condition under which each means the same thing.</li>
<li><a href="${c.readme('viid-how-a-reading-is-computed')}">VII.D How a reading is computed</a>.</li>
<li><a href="${c.readme('viii-formal-proofs')}">VIII Formal proofs</a> of the rules the rest of the document leans on.</li>
</ul>
</section>
`,
  };
}
