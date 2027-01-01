import { esc } from './render.mjs';

const earlier = [
  ['a', 'A · Instrument', 'An early full-width instrument: a large coordinate, scope lanes, attached readings and a branching choice trail. Its spatial hierarchy informs v3; its notation and behavior may be outdated.'],
  ['b', 'B · Orbit', 'An early orbital presentation of the same model, pairing concentric geometry with source code and provenance. V3 draws on this direction alongside Instrument, rather than treating it as a separate application.'],
  ['c', 'C · Notation', 'An earlier notation-led treatment with editorial source and readouts. This direction has largely been set aside in the current A/B synthesis and is retained as design history.'],
];

export function latestStudy(base) {
  const media = `${esc(base)}media/workbench-v3-revised.mp4`;
  return `<section class="workbench-study latest-study" id="latest-study" aria-labelledby="latest-study-title">
<p class="study-version">Latest study · V3 · 1 January 2027</p>
<h2 id="latest-study-title">One workspace, many views</h2>
<p>A motion study bringing Instrument and Orbit together: source beside the model, contextual inspection, hookable views, a shared catalog, editable workspace settings and a revisitable trail. UI actions and authored descriptions are two ways of changing the same workspace.</p>
<figure>
<video controls playsinline preload="none" width="1920" height="1200" poster="${esc(base)}media/workbench-v3-study.webp" aria-label="V3: latest ISN workbench motion study" aria-describedby="latest-study-caption">
<source src="${media}" type="video/mp4">
<a href="${media}">Download the V3 motion study</a>.
</video>
<figcaption id="latest-study-caption">Scripted design concept, not a recording of a released application. The catalog and interactions illustrate the intended workbench; they do not establish that those features are shipped.</figcaption>
</figure>
<p><a href="${media}">Download the MP4</a> · <a href="#earlier-studies">Earlier studies</a></p>
<details><summary>What the film explores</summary>
<ul>
<li>Reading a model, inspecting its source and changing a parameter.</li>
<li>Discovering community-made views, themes and packages through one catalog, then trying a contributed view on your own model.</li>
<li>Changing views through the UI and through an authored <code class="nt">_view</code> binding.</li>
<li>Editing workspace settings and themes, moving and resizing the source panel. Across themes, blue marks focus and rust marks exceptions such as a missing value.</li>
<li>Returning to earlier choices without losing the trail.</li>
<li>Tracing a modeled factory power overload to two overlapping jobs and comparing the schedules. Editing the axis unit label in either the UI or source changes the display, not the reading.</li>
</ul></details>
</section>`;
}

export function earlierStudies(base) {
  return `<section class="earlier-studies" id="earlier-studies" aria-labelledby="earlier-studies-title">
<h2 id="earlier-studies-title">Earlier studies</h2>
<p>Archived explorations, not the current design or a specification. V3 above is the latest direction; these clips show how it developed.</p>
<details><summary>Watch the earlier A–C studies</summary>
${earlier.map(([id, title, description]) => {
    const media = `${esc(base)}media/workbench-${id}`;
    return `<figure class="workbench-study">
<figcaption><strong>${esc(title)}</strong> · Archived</figcaption>
<p>${esc(description)}</p>
<video controls playsinline preload="none" width="1920" height="1200" aria-label="${esc(title)}: archived dark design study">
<source src="${media}-dark.mp4" type="video/mp4">
<a href="${media}-dark.mp4">Download the dark study</a>.
</video>
<details class="workbench-study-light"><summary>Watch the light version</summary>
<video controls playsinline preload="none" width="1920" height="1200" aria-label="${esc(title)}: archived light design study">
<source src="${media}-light.mp4" type="video/mp4">
<a href="${media}-light.mp4">Download the light study</a>.
</video></details>
</figure>`;
  }).join('\n')}
</details>
</section>`;
}
