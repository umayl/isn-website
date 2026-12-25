import { code, esc, nt, terminal } from '../lib/render.mjs';

// Install, in the order a newcomer needs it. The command is pinned to the
// revision every reading on the site came from, and the JSON below was
// returned by that reader when the site was built.
export default function install(c) {
  const { hl, v } = c;
  const request = JSON.stringify(c.json.request);
  const response = JSON.stringify(c.json.response, null, 2);
  const short = c.rev.slice(0, 7);
  return {
    path: '/install/',
    title: 'Install',
    description: 'Install the ISN reference reader with Cargo, check a first file, read it over JSON, and add the VS Code extension.',
    body: `
<header class="page-head">
<p class="kicker">Install</p>
<h1>Install the reader</h1>
<p class="lede">The reference reader is a Rust library and the command ${nt('isn')}. It is built from source with Cargo; there are no prebuilt binaries yet.</p>
</header>

<ol class="install-steps">
<li class="section" data-motion="section">
<h2 id="rust">Install Rust</h2>
<p>The reader needs Rust and Cargo. If ${nt('cargo --version')} prints a version, skip this step; otherwise install them with <a href="https://rustup.rs">rustup<span class="ext" aria-hidden="true">↗</span></a>.</p>
</li>
<li class="section" data-motion="section">
<h2 id="cargo">Build and install ${nt('isn')}</h2>
<p>This builds the reader at <code>${esc(short)}</code>, the revision that read every example on this site, so what you see locally matches what the site shows. Cargo compiles it from source, which takes a few minutes the first time.</p>
${terminal([c.install], null, { label: 'Install command' })}
</li>
<li class="section" data-motion="section">
<h2 id="first-file">Write a first file</h2>
<p>Save this as ${nt(v.signal.file)}. It is written in the language spelling, which any keyboard can type: ${nt('_t')} for ${nt('ₜ')} and ${nt('=>')} for ${nt('⇒')}. The reader accepts both spellings.</p>
${code(hl, v.signalAscii.source, { label: v.signalAscii.file, file: v.signalAscii.file })}
</li>
<li class="section" data-motion="section">
<h2 id="check">Check it</h2>
${terminal([`isn check ${v.signal.file}`], null, { label: 'Check command' })}
<p>${nt('isn check')} prints nothing and exits with 0 when a file has no errors. Otherwise it prints each error with its line and, where one exists, a fix, and exits with 1.</p>
</li>
<li class="section" data-motion="section">
<h2 id="read">Read it</h2>
<p>${nt('isn json')} answers one request on standard input: a source, a query and a coordinate go in; the reading comes out with its <em>provenance</em>, the place in the source that supplied the value. This request reads ${nt('signal')} at 3:</p>
${terminal([`isn json < request.json`], null, { label: 'Read command' })}
<pre class="code" data-label="request.json"><code>${esc(request)}</code></pre>
<p>The reader at <code>${esc(short)}</code> answered, when this site was built:</p>
<pre class="code" data-label="The response"><code>${esc(response)}</code></pre>
<p>The value is ${nt(c.json.response.display ?? '')}, supplied by line ${c.json.response.reading?.from?.line ?? ''}: the single instant ${nt('[3ₜ]')}, written last, wins at 3. <a href="${c.jsonDoc}">The JSON interface<span class="ext" aria-hidden="true">↗</span></a> documents every field.</p>
</li>
<li class="section" data-motion="section">
<h2 id="editor">Editor support</h2>
<p>What exists today is highlighting: a TextMate grammar for ${nt('.isn')} files in <a href="https://github.com/umayl/vscode-isn">umayl/vscode-isn<span class="ext" aria-hidden="true">↗</span></a>, tested by 177 scope assertions. The same grammar highlights every sample on this site. The VS Code extension that carries it is not on the Marketplace yet; build it from the repository and install the package it makes:</p>
${terminal(['npm ci', 'npm run package', 'code --install-extension isn-0.1.0.vsix'], null, { label: 'Extension commands' })}
<p><span class="badge">Next</span> Squiggles, hovers and quick fixes, through ${nt('isn lsp')}: a language server that translates the Language Server Protocol to the core's ${nt('api::respond')} and adds nothing of its own, so an editor shows exactly what ${nt('isn check')} prints. Planned, not built: <a href="${c.roadmap}#v-editor-support">ROADMAP.md, V. Editor support<span class="ext" aria-hidden="true">↗</span></a>.</p>
</li>
<li class="section" data-motion="section">
<h2 id="visn">VISN, optionally</h2>
<p>${nt('visn scene')} reads a view at a coordinate and writes a scene a renderer can draw. It installs the same way, from <a href="https://github.com/umayl/visn">umayl/visn<span class="ext" aria-hidden="true">↗</span></a>:</p>
${terminal(['cargo install --locked --git https://github.com/umayl/visn visn'], null, { label: 'VISN install command' })}
<p><a href="${c.base}visn/">What VISN adds</a></p>
</li>
</ol>

<aside class="cta-block" aria-labelledby="next-step">
<h2 id="next-step" class="no-anchor">Next: learn the notation</h2>
<p>Seven short steps, each a real example read by the reader you just installed.</p>
<a class="button" href="${c.base}learn/">Start with step 1</a>
</aside>
`,
  };
}
