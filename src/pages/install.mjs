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
<p class="lede">The reference reader is a Rust library and the command ${nt('isn')}. Get <a href="https://github.com/isn-lang/isn/releases">a prebuilt release<span class="ext" aria-hidden="true">↗</span></a>, or follow the Cargo steps below to build the revision used by this site.</p>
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
<p>The TextMate grammar in <a href="https://github.com/isn-lang/vscode-isn">isn-lang/vscode-isn<span class="ext" aria-hidden="true">↗</span></a> highlights ${nt('.isn')} files; a version of it highlights samples on this site. The extension is not on the Marketplace yet; build it from the repository and install the package it makes:</p>
${terminal(['npm ci', 'npm run package', 'code --install-extension isn-0.1.0.vsix'], null, { label: 'Extension commands' })}
<p>The extension can also launch a locally installed ${nt('isn lsp')}. Put a compatible executable on the extension host's PATH or set ISN: Server Path; highlighting works without it. Diagnostics and other features depend on the server's capabilities; dynamic hover requires an explicit coordinate. The current server offers quick fixes for diagnostics that provide them when the client supports versioned edits; broader coverage remains planned. See the extension README for setup and <a href="${c.roadmap}">ROADMAP.md, V. Editor support<span class="ext" aria-hidden="true">↗</span></a> for remaining integration.</p>
</li>
<li class="section" data-motion="section">
<h2 id="visn">VISN, optionally</h2>
<p>${nt('visn scene')} reads a view at a coordinate and writes a scene a renderer can draw. It installs the same way, from <a href="https://github.com/isn-lang/visn">isn-lang/visn<span class="ext" aria-hidden="true">↗</span></a>:</p>
${terminal(['cargo install --locked --git https://github.com/isn-lang/visn visn'], null, { label: 'VISN install command' })}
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
