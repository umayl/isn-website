window.ISN_STUDY_DATA = {
  STEPS: [
    {
      index: "01 / 07",
      kicker: "INTERVAL-SCOPED NOTATION",
      title: "Smooth motion and sudden impact on one axis.",
      body: "Every value holds across a scope on t. Overlapping scopes settle key by key—and every reading traces directly to the line that won it.",
      file: "ball",
      view: "lanes",
      t: 2.25,
      rest: 0.5,
      trailIdx: 2,
      forked: false,
      cardMode: "bounce",
      subtitle: "falling ball  ·  default lanes"
    },
    {
      index: "02 / 07",
      kicker: "GAPS & BRANCHING TRAIL",
      title: "Deliberate gaps stay visible, and overrides fork history.",
      body: "Uncovered intervals like [1.5t ⇒ 2t] never fill silently. Applying a live override (restitution: v/2 → 0.75·v) branches a causal node beneath the walk-back rail.",
      file: "ball",
      view: "lanes",
      t: 1.75,
      rest: 0.75,
      trailIdx: 4,
      forked: true,
      cardMode: "gap",
      subtitle: "falling ball  ·  gap & branched override"
    },
    {
      index: "03 / 07",
      kicker: "THE VIEW SYSTEM (_view)",
      title: "Declare _view: orbit in the file—or switch per trail step.",
      body: "Views are pure .visn coordinate projections. Declaring _view: orbit surfaces a silent override strip and projects time onto a 180° radial arc without touching the simulation.",
      file: "ball",
      view: "orbit",
      t: 2.25,
      rest: 0.75,
      trailIdx: 2,
      forked: true,
      cardMode: "bounce",
      subtitle: "falling ball  ·  radial orbit (_view: orbit)"
    },
    {
      index: "04 / 07",
      kicker: "HOOKED 3D PREVIEWS (PACKAGES)",
      title: "Domain packages hook live 3D previews into the card.",
      body: "Combat state machines stay on a standard timeline while packages/roblox hooks a 3D rig into the inspection card—driven directly by scrubbing t, with bidirectional limb provenance.",
      file: "combat",
      view: "lanes",
      t: 0.18,
      rest: 0.5,
      trailIdx: 2,
      forked: false,
      cardMode: "roblox",
      subtitle: "heavy_slash.isn  ·  hooked 3D rig preview"
    },
    {
      index: "05 / 07",
      kicker: "SELF-HOSTED OS INTERNALS",
      title: "Inspect the workbench's own layer cascade visually.",
      body: "Opening system/views/cascade_view.visn renders the deterministic precedence stack (libs ++ ui ++ views ++ theme ++ project) where later layers win key by key.",
      file: "cascade",
      view: "lanes",
      t: 1.0,
      rest: 0.5,
      trailIdx: 1,
      forked: false,
      cardMode: "none",
      subtitle: "system/views/cascade_view.visn  ·  E ++ F stack"
    },
    {
      index: "06 / 07",
      kicker: "SETTINGS & COMMERCIAL PACKAGES",
      title: "Preferences and marketplace packs are pure .isn sheets.",
      body: "Click [ + ] on packages/ to browse free MIT bundles alongside commercial extensions ($49/$19), or clone a theme specimen in config/prefs.isn.",
      file: "catalog",
      view: "lanes",
      t: 1.0,
      rest: 0.5,
      trailIdx: 1,
      forked: false,
      cardMode: "none",
      subtitle: "packages/isn.lock  ·  package ledger"
    },
    {
      index: "07 / 07",
      kicker: "ZERO-WALL ARCHITECTURE",
      title: "isn-lang.org itself is authored in pure ISN & VISN.",
      body: "No separate React playground or static docs wrapper. Visitors scrub scroll-as-t diagrams directly on the site—and unfold the live landing sheet straight into the workbench.",
      file: "site",
      view: "lanes",
      t: 1.45,
      rest: 0.5,
      trailIdx: 3,
      forked: false,
      cardMode: "none",
      subtitle: "isn-lang.org/site.visn  ·  unfolded live"
    }
  ],

  FILES: {
    thesis: {
      path: ". / thesis.visn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "_view: editorial_memo", cls: "silent-override" },
        { ln: 2, text: "thesis(scroll_t) {", cls: "causal" },
        { ln: 3, text: "  [0t => 1t] : philosophy_and_language_purity,", cls: "win" },
        { ln: 4, text: "  [1t => 2t] : universal_pixel_provenance,", cls: "causal" },
        { ln: 5, text: "  [2t => 3t] : exhaustive_domain_usecases,", cls: "causal" },
        { ln: 6, text: "  [3t => 4t] : self_hosting_and_roadmap,", cls: "causal" },
        { ln: 7, text: "}", cls: "muted" }
      ]
    },
    workbench: {
      path: ". / workbench.isn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Root OS entrypoint stacking deterministic layers", cls: "muted" },
        { ln: 2, text: "use system/libs/math", cls: "causal" },
        { ln: 3, text: "use system/api/package_hook", cls: "causal" },
        { ln: 4, text: "use system/ui/shell", cls: "win" },
        { ln: 5, text: "boot: libs ++ api ++ ui ++ views ++ theme ++ prefs ++ packages ++ active_sheet", cls: "win" }
      ]
    },
    ball: {
      path: ". / projects / falling_ball.isn",
      perm: "writable",
      readonly: false,
      lines: (st) => {
        const list = [];
        if (st.view === "orbit") {
          list.push({ ln: 1, text: "_view: orbit", cls: "silent-override" });
        }
        const o = st.view === "orbit" ? 1 : 0;
        list.push(
          { ln: 1 + o, text: "g: 9.8", cls: "causal" },
          { ln: 2 + o, text: "drop(t) {", cls: "causal" },
          { ln: 3 + o, text: "  [0t => 1t] : 4.9 - g * t^2 / 2,", cls: "muted" },
          { ln: 4 + o, text: "  [1t =>] : bounce(1t, 4.9),", cls: "causal" },
          { ln: 5 + o, text: "}", cls: "muted" },
          { ln: 6 + o, text: "bounce(xt, v) {", cls: "causal" },
          { ln: 7 + o, text: "  [xt => xt + (2*v/g)t] : v*(t - x) - g*(t - x)^2/2,", cls: st.cardMode === "bounce" ? "win" : "causal" },
          { ln: 8 + o, text: `  [xt + (2*v/g)t =>] : bounce(..., v * ${st.rest.toFixed(2)}),`, cls: st.forked ? "win" : "muted", accent: st.forked },
          { ln: 9 + o, text: "}", cls: "muted" },
          { ln: 10 + o, text: "seen() {", cls: "causal" },
          { ln: 11 + o, text: "  [0t => 1.5t] : drop(t),", cls: st.cardMode === "gap" ? "win" : "muted" },
          { ln: 12 + o, text: "  [2t =>] : drop(t),", cls: st.cardMode === "gap" ? "win" : "muted" },
          { ln: 13 + o, text: "}", cls: "muted" }
        );
        return list;
      }
    },
    combat: {
      path: ". / projects / heavy_slash.isn",
      perm: "writable",
      readonly: false,
      lines: (st) => [
        { ln: 1, text: "use roblox_combat", cls: "causal" },
        { ln: 2, text: "slash(xt) {", cls: "causal" },
        { ln: 3, text: "  [xt => xt + 0.13t] : { phase: windup, angle: -45 },", cls: st.t < 0.13 ? "win" : "muted" },
        { ln: 4, text: "  [xt + 0.13t => xt + 0.23t] : {", cls: (st.t >= 0.13 && st.t <= 0.23) ? "win" : "causal", limb: "sword" },
        { ln: 5, text: "    phase: active_hitbox, angle: 65, reticle: on", cls: (st.t >= 0.13 && st.t <= 0.23) ? "win" : "causal", limb: "reticle" },
        { ln: 6, text: "  },", cls: "muted" },
        { ln: 7, text: "  [xt + 0.23t => xt + 0.42t] : { phase: recovery, angle: 0 },", cls: st.t > 0.23 ? "win" : "muted", limb: "torso" },
        { ln: 8, text: "}", cls: "muted" }
      ]
    },
    orbital: {
      path: ". / projects / ascent_fret.isn",
      perm: "writable",
      readonly: false,
      lines: () => [
        { ln: 1, text: "use nasa_orbital", cls: "causal" },
        { ln: 2, text: "max_q_violation(t) {", cls: "causal" },
        { ln: 3, text: "  [=>] : 0,", cls: "muted" },
        { ln: 4, text: "  [28t => 34t] : 1, // dynamic pressure > 35 kPa", cls: "win", accent: true },
        { ln: 5, text: "}", cls: "muted" }
      ]
    },
    cascade: {
      path: ". / system / views / cascade_view.visn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Self-hosted OS layer precedence visualizer", cls: "muted" },
        { ln: 2, text: "stack: libs ++ api ++ ui ++ views ++ theme ++ project", cls: "win" },
        { ln: 3, text: "band(layer, idx) {", cls: "causal" },
        { ln: 4, text: "  [=>] : { mark: rect, y: 160 + idx * 88, h: 64 },", cls: "win" },
        { ln: 5, text: "}", cls: "muted" }
      ]
    },
    settings: {
      path: ". / config / prefs.isn",
      perm: "writable",
      readonly: false,
      lines: (st) => [
        { ln: 1, text: "_view: settings_view", cls: "silent-override" },
        { ln: 2, text: `dev_mode: ${st.devMode ? "on" : "off"}`, cls: "win", accent: st.devMode },
        { ln: 3, text: "default_view: lanes", cls: "causal" },
        { ln: 4, text: `default_theme: ${st.themeName}`, cls: "win" },
        { ln: 5, text: "scrub_speed: 1.0", cls: "muted" }
      ]
    },
    theme_cream: {
      path: ". / config / themes / warm_cream.visn",
      perm: "writable",
      readonly: false,
      lines: () => [
        { ln: 1, text: "paper: { r: 0.96, g: 0.95, b: 0.93 }", cls: "win" },
        { ln: 2, text: "ink:   { r: 0.10, g: 0.10, b: 0.09 }", cls: "causal" },
        { ln: 3, text: "coral: { r: 0.78, g: 0.29, b: 0.24 }", cls: "causal" }
      ]
    },
    theme_ink: {
      path: ". / config / themes / dark_ink.visn",
      perm: "writable",
      readonly: false,
      lines: () => [
        { ln: 1, text: "paper: { r: 0.09, g: 0.09, b: 0.08 }", cls: "win" },
        { ln: 2, text: "ink:   { r: 0.94, g: 0.93, b: 0.90 }", cls: "causal" },
        { ln: 3, text: "coral: { r: 0.88, g: 0.39, b: 0.33 }", cls: "accent" }
      ]
    },
    catalog: {
      path: ". / packages / isn.lock",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "_view: catalog_view", cls: "silent-override" },
        { ln: 2, text: "mounted: [", cls: "causal" },
        { ln: 3, text: "  roblox_combat,   // MIT · 3D rig & hitbox previews", cls: "win" },
        { ln: 4, text: "  nasa_orbital,    // MIT · FRET safety monitors", cls: "causal" },
        { ln: 5, text: "  quant_surface,   // Commercial · $49 / seat", cls: "win", accent: true },
        { ln: 6, text: "  audio_poly_orbit // Commercial · $19 / seat", cls: "causal" },
        { ln: 7, text: "]", cls: "muted" }
      ]
    },
    pkg_roblox: {
      path: ". / packages / roblox.visn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Domain package registering 3D card preview hook", cls: "muted" },
        { ln: 2, text: "roblox_pkg: register_package(roblox, {", cls: "causal" },
        { ln: 3, text: "  preview_tag: active_hitbox,", cls: "win" },
        { ln: 4, text: "  item_folder: [projects, roblox],", cls: "causal" },
        { ln: 5, text: "})", cls: "muted" }
      ]
    },
    pkg_hook: {
      path: ". / system / api / package_hook.isn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Pure ISN package contract (zero strings, zero .key)", cls: "muted" },
        { ln: 2, text: "register_package(pkg_id, manifest) { [=>] : manifest, }", cls: "win" }
      ]
    },
    view_hook: {
      path: ". / system / api / view_hook.isn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Context-aware default view resolver", cls: "muted" },
        { ln: 2, text: "resolve_default_view(folder, tag) {", cls: "causal" },
        { ln: 3, text: "  [=>] : default_lanes_view,", cls: "win" },
        { ln: 4, text: "  [eq(folder, [config])] : settings_view,", cls: "causal" },
        { ln: 5, text: "}", cls: "muted" }
      ]
    },
    stdlib_math: {
      path: ". / system / libs / math.isn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Zero baked-in std in compiler — inspectable ISN", cls: "muted" },
        { ln: 2, text: "abs(x) { [=>] : (x^2)^0.5, }", cls: "win" },
        { ln: 3, text: "clamp(x, lo, hi) { [=>] : min(max(x, lo), hi), }", cls: "causal" }
      ]
    },
    card: {
      path: ". / system / ui / card.visn",
      perm: "read-only *",
      readonly: true,
      lines: (st) => [
        { ln: 1, text: "// Self-hosted inspection card primitive", cls: "muted" },
        { ln: 2, text: "card(cx, cy, w, h, target) {", cls: "causal" },
        { ln: 3, text: "  [=>] : {", cls: "causal" },
        { ln: 4, text: "    bg: { mark: rect, x: cx, y: cy, w: w, h: h },", cls: "win" },
        { ln: 5, text: "    leader: { mark: ortho, from: target, to: card },", cls: "win" },
        { ln: 6, text: `    editable: ${st.devMode ? "unlocked" : "fork_required"}`, cls: st.devMode ? "win" : "muted", accent: st.devMode },
        { ln: 7, text: "  }", cls: "muted" },
        { ln: 8, text: "}", cls: "muted" }
      ]
    },
    tour_01: {
      path: ". / system / tour / 01_axis_and_scopes.isn",
      perm: "read-only *",
      readonly: true,
      lines: () => [
        { ln: 1, text: "// Self-guided interactive tour (auto-forks on edit)", cls: "muted" },
        { ln: 2, text: "signal() { [=>] : 0, [0t => 5t] : 1, [3t] : 2, }", cls: "win" }
      ]
    },
    site: {
      path: ". / isn-lang.org / site.visn",
      perm: "read-only *",
      readonly: true,
      lines: (st) => [
        { ln: 1, text: "// Pure ISN/VISN website — 0 HTML/JS UI logic", cls: "muted" },
        { ln: 2, text: "landing(scroll_t) {", cls: "causal" },
        { ln: 3, text: "  [0t => 1t] : editorial_hero(scroll_t),", cls: "causal" },
        { ln: 4, text: `  [1t => 2t] : ball_stream_live(${st.t.toFixed(2)}t),`, cls: "win" },
        { ln: 5, text: "  [2t => 3t] : unfold_in_workbench_callout,", cls: "causal" },
        { ln: 6, text: "}", cls: "muted" }
      ]
    }
  },

  THESIS_HTML: `
    <article class="thesis-scroll">
      <div class="thesis-eyebrow">ARCHITECTURE MEMO &amp; PRODUCT THESIS &middot; BAREBONES CONCEPT STUDY</div>
      <h1 class="thesis-h1">A language-based creative OS and deterministic notation for systems that change.</h1>
      <p class="thesis-lead">
        Conventional developer tools divide reality across incompatible silos: continuous physics lives in MATLAB or Simulink, discrete events and state machines live in imperative game scripts or diagram editors, formal requirements live in separate verification tools, and the user interface itself is locked behind millions of lines of black-box React, Electron, or Flutter code. ISN &amp; VISN v2 collapses every one of those walls into a single deterministic, inspectable scene graph where every pixel traces directly to the line of code that drew it.
      </p>

      <div class="thesis-section">
        <h2 class="thesis-h2">1. First Principles: Interval-Scoped Notation (ISN)</h2>
        <p class="thesis-p">
          ISN models both smooth continuous progression and sudden discrete change with a single construct: values placed over scopes along a universal axis <em>t</em>. A span such as <code>[0t &rArr; 5t]</code> holds continuously; a point such as <code>[3t]</code> captures an instantaneous event; an open-ended sink <code>[3t &rArr;]</code> holds terminal state; and uncovered intervals remain explicit, visible gaps (<code>undefined</code>) rather than silent zeros.
        </p>
        <p class="thesis-p">
          Where scopes overlap, precedence is settled deterministically: <strong>later declarations win, key by key</strong>. Numbers default to exact rationals (eliminating floating-point drift on boundary hits), free names stay symbolic until bound (acting as algebraic parameters and physical units), and the core semantics are mechanized in Lean 4 proofs.
        </p>
      </div>

      <div class="thesis-section">
        <h2 class="thesis-h2">2. Radical Language Purity &amp; Architectural Invariants</h2>
        <p class="thesis-p">
          To keep the core notation timeless, portable, and mathematically clean, ISN enforces strict invariants across its stack:
        </p>
        <div class="thesis-grid">
          <div class="thesis-box">
            <div class="thesis-box-title">Zero Strings &amp; Zero .key Dot-Access</div>
            <div class="thesis-box-body">No string literals and no postfix <code>obj.field</code> extraction. Identifiers, paths, and text buffers compose purely from bare symbols, symbol lists (<code>[config, themes]</code>), indexed glyph streams, and per-key block cascades.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Zero Baked-In Standard Library</div>
            <div class="thesis-box-body">The Rust compiler/evaluator kernel contains no hidden stdlib. Math, logic, stream combinators, and text-buffer state machines live inside <code>system/libs/</code> as visible, inspectable <code>.isn</code> files.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">.isn &mdash; Pure Headless Domain Logic</div>
            <div class="thesis-box-body">Strictly free of visual keys or UI imports. Guarantees that physics models, combat timelines, and requirement monitors export cleanly via <code>isn json</code> to Roblox, Unity, ROS2, or formal verifiers.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">.visn &mdash; Self-Hosted Visuals &amp; Shell</div>
            <div class="thesis-box-body">Views, card previews, themes, the workbench layout, SDF rasterization, and <code>isn-lang.org</code> itself are authored in <code>.visn</code> on a thin Rust/WASM hardware bridge.</div>
          </div>
        </div>
      </div>

      <div class="thesis-section">
        <h2 class="thesis-h2">3. Universal Pixel-to-Code Provenance &amp; Self-Hosting</h2>
        <p class="thesis-p">
          Because user models, installed domain packages, themes, the workbench's own UI components, and the public website all evaluate through one unified scene graph, <strong>every single pixel rendered on screen carries exact <code>from</code> provenance back to its source line span</strong>.
        </p>
        <p class="thesis-p">
          <strong>Editorial Calm Over IDE Clutter:</strong> Rather than docking managers, file tabs, right-click context menus, or floating code popups that obscure geometry, the workbench is a single borderless two-column sheet. A quiet, collapsible path header (<code>. / projects / default.isn &dtrif;</code>) expands the environment tree inline; causal hierarchy muting dims unrelated code to 0.25 opacity while illuminating winning lines at 1.0; and a branching bottom walk-back rail records every query, gap inspection, and temporary live override (<code>v/2 &rarr; 3&middot;v/4</code>).
        </p>
        <p class="thesis-p">
          <strong>Two Distinct Hookable Layers (Views vs. Previews) &amp; Safe <code>dev_mode</code>:</strong> <em>Views</em> (<code>_view: orbit</code>, <code>default</code>, or custom lenses from the View Catalog) project the full stage axis, while <em>Previews</em> hook live, interactive <code>.visn</code> domain rigs directly inside leader-line inspection cards. System internals are <code>read-only *</code> by default (offering one-click forks into user space), while toggling <code>dev_mode: on</code> unlocks live self-editing of the OS itself—protected by a compiled-in base layer if a syntax error occurs mid-keystroke.
        </p>
      </div>

      <div class="thesis-section">
        <h2 class="thesis-h2">4. Exhaustive Real-World Use Cases &amp; Domain Verticals</h2>
        <p class="thesis-p">
          Because ISN unifies continuous functions, discrete events, state machines, and formal requirements in one deterministic notation—and lets packages hook custom views, 3D previews, and starter templates—the platform scales across every time- and signal-driven industry:
        </p>
        <div class="thesis-grid">
          <div class="thesis-box">
            <div class="thesis-box-title">Game Development, Combat &amp; Animation</div>
            <div class="thesis-box-body">Multi-phase combat state machines (windup / active hitbox / recovery), input buffering, radial orbit cooldown wheels, live 3D character/weapon rig card previews with limb-level provenance, and headless JSON export into Roblox Studio, Unreal, and Unity.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Aerospace, Flight Control &amp; Safety Verification</div>
            <div class="thesis-box-body">Multi-stage ascent trajectories, orbital mechanics, thrust gimbal previews, exact-rational telemetry, and live runtime requirement monitors (inspired by NASA FRET) that highlight causal safety violations on the exact same timeline.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Robotics, Mechatronics &amp; Control Theory</div>
            <div class="thesis-box-body">Multi-joint forward/inverse kinematics, PID/LQR feedback loops, spring-damper dynamics, and articulated arm inspection previews with angle arcs, phase-space plots, and ROS2 export.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">VFX, Motion Design &amp; Procedural Shaders</div>
            <div class="thesis-box-body">Procedural animation curves, spring physics, particle lifecycles, signed-distance-field (SDF) morphing, and interactive curve/shader previews with zero timeline desync.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Audio Synthesis, DSP &amp; Polyrhythmic Sequencing</div>
            <div class="thesis-box-body">Sample-accurate ADSR envelopes, oscillators, filter sweeps, and circular radial orbit polyrhythmic sequencers paired with live waveform and harmonic spectrum card previews.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Quantitative Finance &amp; Derivative Payoffs</div>
            <div class="thesis-box-body">Multi-leg option payoff surfaces across 2D parameter fields, exact-rational backtesting without floating-point rounding drift, Greeks sensitivity curves, and auditable strategy provenance.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Biomedical &amp; Pharmacokinetic Modeling</div>
            <div class="thesis-box-body">Multi-dose pharmacokinetic concentration curves, therapeutic window monitors, cardiac pressure-volume loops, and physiological state transitions with explicit safety bounds.</div>
          </div>
          <div class="thesis-box">
            <div class="thesis-box-title">Digital Hardware &amp; Bus Timing Verification</div>
            <div class="thesis-box-body">Multi-lane clock and bus signal analyzers, setup/hold window checks, and automated discontinuity/gap detection across asynchronous hardware interfaces.</div>
          </div>
          <div class="thesis-box" style="grid-column: 1 / -1;">
            <div class="thesis-box-title">Interactive Technical Publishing &amp; Executable Documentation (isn-lang.org)</div>
            <div class="thesis-box-body">Scroll-scrubbed technical essays, interactive specifications, and self-inspectable landing pages authored in pure <code>.isn</code> / <code>.visn</code>—allowing readers to scrub timelines on the page or unfold any diagram straight into the live workbench with zero setup.</div>
          </div>
        </div>
      </div>

      <div class="thesis-section">
        <h2 class="thesis-h2">5. Business Model &amp; Roadmap</h2>
        <p class="thesis-p">
          <strong>Open Core + Commercial Package &amp; View Marketplace:</strong> The core ISN compiler/reader, MIT standard libraries, and base workbench remain open and auditable, driving bottom-up adoption across game studios, robotics teams, and researchers. Monetization centers on a curated marketplace of commercial vertical packages and custom views (quantitative finance, hardware timing, specialized 3D rig/CAD toolkits), enterprise verification profiles (<code>flight</code> and <code>requirements</code> strict modes), and hosted collaborative package registries.
        </p>
        <p class="thesis-p">
          <strong>What Is Built Today vs. Next Milestone:</strong> The Rust reference core (<code>isn check</code>, <code>isn read</code>, <code>isn json</code>, <code>isn lsp</code>), exact-rational &amp; symbolic evaluator, VS Code extension, and Lean 4 core semantics proofs are already built and tested. This funding unlocks the unified self-hosted ISN/VISN workbench, GPU/WASM shader lowering for 60&ndash;120fps pixel provenance, the View &amp; Package Catalog, and the pure-ISN <code>isn-lang.org</code> release.
        </p>
      </div>
    </article>
  `
};
