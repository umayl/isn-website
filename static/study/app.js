(() => {
  const { STEPS, FILES, THESIS_HTML } = window.ISN_STUDY_DATA;
  const { initThreeRig, updateThreeRig, reset: resetRig } = window.ISN_RIG_ENGINE;

  const state = {
    stepIdx: 0,
    autoPlay: true,
    stepElapsed: 0,
    lastTs: performance.now(),
    file: "ball",
    view: "lanes",
    t: 2.25,
    rest: 0.5,
    trailIdx: 2,
    forked: false,
    cardMode: "bounce",
    devMode: false,
    themeName: "warm_cream",
    hoveredLimb: null,
    dragging: false,
    transitioning: false,
    dwellVisible: true,
    dwellTimer: null,
    lastClickMs: 0
  };

  function debounceClick(fn, wait = 240) {
    return (...args) => {
      const now = performance.now();
      if (now - state.lastClickMs < wait) return;
      state.lastClickMs = now;
      fn(...args);
    };
  }

  const els = {
    pathToggle: document.getElementById("path-toggle"),
    pathText: document.getElementById("path-text"),
    permBadge: document.getElementById("perm-badge"),
    envTree: document.getElementById("env-tree"),
    overrideStrip: document.getElementById("override-strip"),
    overrideValue: document.getElementById("override-value"),
    codeSheet: document.getElementById("code-sheet"),
    rightStage: document.getElementById("right-stage"),
    stageVeil: document.getElementById("stage-veil"),
    openThesisBtn: document.getElementById("open-thesis-btn"),
    viewDropdownBtn: document.getElementById("view-dropdown-btn"),
    viewDropdownMenu: document.getElementById("view-dropdown-menu"),
    vdOpenCatalog: document.getElementById("vd-open-catalog"),
    stepIndex: document.getElementById("step-index"),
    stepKicker: document.getElementById("step-kicker"),
    stepTitle: document.getElementById("step-title"),
    stepBody: document.getElementById("step-body"),
    prevBtn: document.getElementById("prev-btn"),
    nextBtn: document.getElementById("next-btn"),
    autoBtn: document.getElementById("auto-btn"),
    progressFill: document.getElementById("progress-fill"),
    stageSubtitle: document.getElementById("stage-subtitle"),
    tNum: document.getElementById("t-num"),
    svg: document.getElementById("stage-svg"),
    gGuides: document.getElementById("layer-guides"),
    gScopes: document.getElementById("layer-scopes"),
    gCurve: document.getElementById("layer-curve"),
    gDomain: document.getElementById("layer-domain"),
    gScrubber: document.getElementById("layer-scrubber"),
    gLeaders: document.getElementById("layer-leaders"),
    gTrail: document.getElementById("layer-trail"),
    card: document.getElementById("inspect-card"),
    cardTitle: document.getElementById("card-title"),
    cardSub: document.getElementById("card-sub"),
    cardLineBadge: document.getElementById("card-line-badge"),
    cardRows: document.getElementById("card-rows"),
    cardPreviewSlot: document.getElementById("card-preview-slot"),
    cardActions: document.getElementById("card-actions"),
    overlay: document.getElementById("stage-overlay")
  };

  function closeViewDropdown() {
    if (!els.viewDropdownMenu.hidden) {
      els.viewDropdownMenu.hidden = true;
      els.viewDropdownBtn.setAttribute("aria-expanded", "false");
    }
  }

  function syncViewDropdownUI() {
    document.querySelectorAll(".vd-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === state.view);
    });
    const baseName = {
      ball: "falling ball",
      combat: "heavy_slash.isn",
      orbital: "ascent_fret.isn"
    }[state.file];
    if (baseName) {
      const viewLabel = state.view === "orbit" ? "radial orbit (_view: orbit)" : "default lanes";
      els.stageSubtitle.textContent = `${baseName}  ·  ${viewLabel}`;
    }
  }

  // Stage-only veil transition so changing views never unnecessarily mutates the investor card
  function runStageTransition(mutateFn, animateInvestorText = false) {
    if (state.transitioning) {
      mutateFn();
      return;
    }
    state.transitioning = true;
    els.stageVeil.classList.add("active");
    els.stageSubtitle.classList.add("text-fade");
    if (animateInvestorText) {
      els.stepTitle.classList.add("text-fade");
      els.stepBody.classList.add("text-fade");
    }

    setTimeout(() => {
      mutateFn();
      els.stageVeil.classList.remove("active");
      els.stageSubtitle.classList.remove("text-fade");
      if (animateInvestorText) {
        els.stepTitle.classList.remove("text-fade");
        els.stepBody.classList.remove("text-fade");
      }
      state.transitioning = false;
    }, 240);
  }

  function switchView(nextView) {
    closeViewDropdown();
    if (state.view === nextView) return;
    runStageTransition(() => {
      state.view = nextView;
      syncViewDropdownUI();
      renderCode();
      renderStage();
    }, false);
  }

  function evalDrop(t, rest) {
    const g = 9.8;
    if (t <= 1.0) return Math.max(0, 4.9 - 0.5 * g * t * t);
    let tStart = 1.0;
    let v = 9.8 * rest;
    for (let b = 0; b < 5; b++) {
      const dur = (2 * v) / g;
      if (t <= tStart + dur) {
        const dt = t - tStart;
        return Math.max(0, v * dt - 0.5 * g * dt * dt);
      }
      tStart += dur;
      v *= rest;
    }
    return 0;
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function clientToSvg(clientX, clientY) {
    const ctm = els.svg.getScreenCTM();
    if (!ctm) return { x: 200, y: 200 };
    const pt = els.svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(ctm.inverse());
  }

  function svgToStagePx(svgX, svgY) {
    const ctm = els.svg.getScreenCTM();
    const stageRect = els.rightStage.getBoundingClientRect();
    if (!ctm) return { x: 200, y: 200 };
    const pt = els.svg.createSVGPoint();
    pt.x = svgX;
    pt.y = svgY;
    const screenPt = pt.matrixTransform(ctm);
    return {
      x: screenPt.x - stageRect.left,
      y: screenPt.y - stageRect.top
    };
  }

  function stagePxToSvg(pxX, pxY) {
    const stageRect = els.rightStage.getBoundingClientRect();
    return clientToSvg(stageRect.left + pxX, stageRect.top + pxY);
  }

  function setAutoPlay(val) {
    state.autoPlay = val;
    els.autoBtn.textContent = val ? "Pause" : "Resume";
    els.autoBtn.classList.toggle("is-playing", val);
  }

  function setTheme(name) {
    state.themeName = name;
    document.body.classList.toggle("theme-dark-ink", name === "dark_ink");
    resetRig();
    lastRenderedCardMode = null;
  }

  function renderCode() {
    const f = FILES[state.file] || FILES.ball;
    els.pathText.textContent = f.path;
    els.permBadge.textContent = f.perm.replace("read-only*", "read-only *");
    els.permBadge.classList.toggle("readonly", f.readonly);

    const hasOverride = state.file === "ball" && state.view === "orbit";
    els.overrideStrip.hidden = !hasOverride;
    if (hasOverride) {
      els.overrideValue.textContent = "_view: orbit";
    }

    const lines = f.lines(state);
    els.codeSheet.innerHTML = lines.map((l, idx) => {
      const limbHit = state.hoveredLimb && l.limb === state.hoveredLimb;
      const cls = `code-line ${l.cls} ${limbHit ? "limb-highlight" : ""}`;
      const srcHtml = l.accent ? `<span class="accent">${l.text}</span>` : l.text;
      return `<div class="${cls}" style="--i:${idx}"><span class="ln">${l.ln}</span><span class="src">${srcHtml}</span></div>`;
    }).join("");
  }

  function openFile(fileKey) {
    closeViewDropdown();
    runStageTransition(() => {
      state.file = fileKey;
      state.hoveredLimb = null;
      resetRig();
      lastRenderedCardMode = null;

      if (fileKey === "theme_ink") setTheme("dark_ink");
      else if (fileKey === "theme_cream") setTheme("warm_cream");

      const interactiveFiles = ["ball", "combat", "orbital"];
      if (!interactiveFiles.includes(fileKey)) {
        state.cardMode = "none";
        state.dwellVisible = false;
      } else {
        state.cardMode = fileKey === "combat" ? "roblox" : "bounce";
        state.dwellVisible = true;
      }

      document.querySelectorAll(".tree-item").forEach((b) => {
        b.classList.toggle("active", b.dataset.file === fileKey);
      });

      const subMap = {
        thesis: "thesis.visn  ·  architecture & product thesis",
        workbench: "workbench.isn  ·  root layer stack",
        orbital: "ascent_fret.isn  ·  nasa_orbital safety monitor",
        settings: "config/prefs.isn  ·  self-hosted preferences ledger",
        theme_cream: "config/themes/warm_cream.visn  ·  active theme specimen",
        theme_ink: "config/themes/dark_ink.visn  ·  cloned dark specimen",
        catalog: "packages/isn.lock  ·  package & view catalog",
        pkg_roblox: "packages/roblox.visn  ·  hook manifest",
        pkg_hook: "system/api/package_hook.isn  ·  pure ISN contract",
        view_hook: "system/api/view_hook.isn  ·  default view resolver",
        stdlib_math: "system/libs/math.isn  ·  zero baked-in std",
        cascade: "system/views/cascade_view.visn  ·  E ++ F stack",
        card: "system/ui/card.visn  ·  self-hosted card primitive",
        tour_01: "system/tour/01_axis_and_scopes.isn  ·  interactive lesson",
        site: "isn-lang.org/site.visn  ·  unfolded live"
      };
      if (subMap[fileKey]) els.stageSubtitle.textContent = subMap[fileKey];
      else syncViewDropdownUI();

      renderCode();
      renderOverlay();
      renderStage();
    }, false);
  }

  function applyStep(idx, useVeil = true) {
    closeViewDropdown();
    const perform = () => {
      state.stepIdx = idx;
      state.stepElapsed = 0;
      const s = STEPS[idx];
      state.file = s.file;
      state.view = s.view;
      state.t = s.t;
      state.rest = s.rest;
      state.trailIdx = s.trailIdx;
      state.forked = s.forked;
      state.cardMode = s.cardMode;
      state.hoveredLimb = null;
      state.dwellVisible = s.cardMode !== "none";
      resetRig();
      lastRenderedCardMode = null;

      document.querySelectorAll(".tree-item").forEach((b) => {
        b.classList.toggle("active", b.dataset.file === state.file);
      });

      els.stepIndex.textContent = s.index;
      els.stepKicker.textContent = s.kicker;
      els.stepTitle.textContent = s.title;
      els.stepBody.textContent = s.body;
      els.stageSubtitle.textContent = s.subtitle;
      syncViewDropdownUI();

      renderCode();
      renderOverlay();
      renderStage();
    };

    if (useVeil) runStageTransition(perform, true);
    else perform();
  }

  function renderOverlay() {
    const overlayFiles = ["thesis", "cascade", "catalog", "settings", "site", "workbench", "theme_cream", "theme_ink", "pkg_roblox", "pkg_hook", "view_hook", "stdlib_math", "card", "tour_01"];
    if (!overlayFiles.includes(state.file)) {
      els.overlay.hidden = true;
      return;
    }
    els.overlay.hidden = false;

    if (state.file === "thesis") {
      els.overlay.innerHTML = THESIS_HTML;
      return;
    }

    if (state.file === "cascade") {
      const layers = [
        { name: "system / libs  (math, logic, streams, text)", role: "base layer", win: false },
        { name: "system / api   (package_hook, view_hook)", role: "contracts", win: false },
        { name: "system / ui    (shell, card, sdf, rasterizer)", role: "primitives", win: false },
        { name: `config / themes / ${state.themeName}.visn`, role: "paper / ink", win: false },
        { name: "projects / falling_ball.isn  (active sheet)", role: "LATER WINS ↑", win: true }
      ];
      els.overlay.innerHTML = `<div class="cascade-stack">${layers.map((l, i) => `
        <div class="cascade-band ${l.win ? "top-winner" : ""}" style="--p:${i}">
          <span>${l.name}</span>
          <span style="color:${l.win ? "var(--coral)" : "var(--ink-mid)"}">${l.role}</span>
        </div>`).join("")}</div>`;
      return;
    }

    if (state.file === "catalog") {
      els.overlay.innerHTML = `
        <div class="ledger-sheet">
          <div class="ledger-head">
            <h2 class="ledger-title">Shared Package &amp; View Catalog</h2>
            <span class="ledger-sub">packages/isn.lock &middot; mounts domain previews &amp; custom .visn views</span>
          </div>
          <div class="ledger-row" style="--p:0">
            <div class="ledger-pkg">roblox_combat<small>MIT &middot; Preview Hook</small></div>
            <div class="ledger-desc">Multi-phase combat state machines, hitbox windows, and hooked 3D rig previews with limb provenance.</div>
            <div class="ledger-tier">Free</div>
            <div class="ledger-act"><button class="pill-btn active" data-jump="3">Inspect 3D Rig &rarr;</button></div>
          </div>
          <div class="ledger-row" style="--p:1">
            <div class="ledger-pkg">nasa_orbital<small>MIT &middot; Preview + Monitor</small></div>
            <div class="ledger-desc">Multi-stage ascent trajectories, thrust gimbal previews, and exact-rational FRET runtime safety monitors.</div>
            <div class="ledger-tier">Free</div>
            <div class="ledger-act"><button class="pill-btn" data-open="orbital">Open Example &rarr;</button></div>
          </div>
          <div class="ledger-row" style="--p:2">
            <div class="ledger-pkg">quant_surface<small>Commercial &middot; 2D Field View</small></div>
            <div class="ledger-desc">2D parameter field view lens for multi-leg option payoff surfaces, Greeks sensitivity, and exact backtesting.</div>
            <div class="ledger-tier commercial">$49 / seat</div>
            <div class="ledger-act"><button class="pill-btn">Mount License</button></div>
          </div>
          <div class="ledger-row" style="--p:3">
            <div class="ledger-pkg">audio_poly_orbit<small>Commercial &middot; Radial View</small></div>
            <div class="ledger-desc">Circular radial polyrhythmic sequencer view, ADSR envelopes, and live harmonic spectrum inspection cards.</div>
            <div class="ledger-tier commercial">$19 / seat</div>
            <div class="ledger-act"><button class="pill-btn">Mount License</button></div>
          </div>
        </div>`;
      els.overlay.querySelectorAll("[data-jump]").forEach((btn) => {
        btn.addEventListener("click", debounceClick(() => {
          setAutoPlay(false);
          applyStep(Number(btn.dataset.jump));
        }));
      });
      els.overlay.querySelectorAll("[data-open]").forEach((btn) => {
        btn.addEventListener("click", debounceClick(() => {
          setAutoPlay(false);
          openFile(btn.dataset.open);
        }));
      });
      return;
    }

    if (["settings", "theme_cream", "theme_ink"].includes(state.file)) {
      const isDark = state.themeName === "dark_ink";
      els.overlay.innerHTML = `
        <div class="ledger-sheet">
          <div class="ledger-head">
            <h2 class="ledger-title">Self-Hosted Preferences &amp; Theme Specimens</h2>
            <span class="ledger-sub">config/prefs.isn &middot; evaluated via settings_view.visn</span>
          </div>
          <div class="ledger-row" style="--p:0">
            <div class="ledger-pkg">dev_mode<small>System Guardrail</small></div>
            <div class="ledger-desc">Unlocks live self-editing of read-only * system views, inspection cards, and SDF primitives with syntax rollback.</div>
            <div class="ledger-tier">${state.devMode ? "on (unlocked)" : "off (safe)"}</div>
            <div class="ledger-act"><button id="toggle-dev" class="pill-btn ${state.devMode ? "active" : ""}">Toggle dev_mode</button></div>
          </div>
          <div class="ledger-row" style="--p:1">
            <div class="ledger-pkg">default_theme<small>config/themes/*.visn</small></div>
            <div class="ledger-desc">
              <span class="swatch-row">
                <span class="swatch" style="background:#f5f3ee"></span>
                <span class="swatch" style="background:#171715"></span>
                <span class="swatch" style="background:#c84b3c"></span>
                &nbsp;Active specimen: <strong>${state.themeName}.visn</strong>
              </span>
            </div>
            <div class="ledger-tier">${isDark ? "Dark Ink" : "Warm Cream"}</div>
            <div class="ledger-act"><button id="clone-theme" class="pill-btn active">${isDark ? "Switch Warm Cream" : "Clone Dark Ink [ + ]"}</button></div>
          </div>
        </div>`;
      document.getElementById("toggle-dev")?.addEventListener("click", debounceClick(() => {
        state.devMode = !state.devMode;
        renderCode();
        renderOverlay();
      }));
      document.getElementById("clone-theme")?.addEventListener("click", debounceClick(() => {
        setTheme(isDark ? "warm_cream" : "dark_ink");
        renderCode();
        renderOverlay();
        renderStage();
      }));
      return;
    }

    if (state.file === "site") {
      const h = evalDrop(state.t, 0.5).toFixed(4);
      els.overlay.innerHTML = `
        <div class="site-specimen">
          <div class="site-banner">
            <span>ISN-LANG.ORG  &middot;  AUTHORED IN PURE .ISN &amp; .VISN</span>
            <span>SCROLL-AS-T: ${state.t.toFixed(2)}t</span>
          </div>
          <h2 class="site-hero-h">One notation for smooth and sudden change.</h2>
          <p class="site-hero-p">This landing page runs on the exact same deterministic scene graph as the workbench&mdash;zero HTML/CSS/JS UI logic. Scrub the page or unfold any diagram directly into the editor.</p>
          <div class="site-demo-strip">
            <div>
              <div style="font-family:var(--font-mono);font-size:10px;color:var(--ink-mid);margin-bottom:4px">LIVE SITE EVALUATION</div>
              <div style="font-family:var(--font-serif);font-size:26px">ball(${state.t.toFixed(2)}t) = ${h}</div>
            </div>
            <div style="display:flex;align-items:center;justify-content:flex-end">
              <button id="unfold-btn" class="pill-btn active">Unfold in Workbench &rarr;</button>
            </div>
          </div>
        </div>`;
      document.getElementById("unfold-btn")?.addEventListener("click", debounceClick(() => {
        setAutoPlay(false);
        applyStep(0);
      }));
      return;
    }

    const f = FILES[state.file];
    els.overlay.innerHTML = `
      <div class="ledger-sheet">
        <div class="ledger-head">
          <h2 class="ledger-title">${f.path}</h2>
          <span class="ledger-sub">${f.perm.replace("read-only*", "read-only *")} &middot; self-hosted OS source</span>
        </div>
        <p class="thesis-p" style="margin-top:12px">
          Every standard library function, package hook contract, and UI component lives inside <code>system/</code> as plain, inspectable <code>.isn</code> / <code>.visn</code> code rather than hidden compiler or GUI framework internals.
        </p>
        <div style="margin-top:14px">
          <button id="back-to-sim" class="pill-btn active">&larr; Return to Active Simulation</button>
        </div>
      </div>`;
    document.getElementById("back-to-sim")?.addEventListener("click", debounceClick(() => applyStep(0)));
  }

  let lastRenderedCardMode = null;

  function renderStage() {
    const isOrbit = state.view === "orbit";
    const isDark = document.body.classList.contains("theme-dark-ink");
    const inkCol = isDark ? "#f0ede6" : "#1a1917";
    const midCol = isDark ? "#9a968c" : "#6e6c65";
    const faintCol = isDark ? "#636058" : "#a8a59c";
    const hairCol = isDark ? "#2f2e29" : "#d6d3ca";
    const paperCol = isDark ? "#171715" : "#f5f3ee";
    const coralCol = isDark ? "#e06353" : "#c84b3c";

    els.tNum.textContent = state.t.toFixed(2);
    els.gGuides.innerHTML = "";
    els.gScopes.innerHTML = "";
    els.gCurve.innerHTML = "";
    els.gDomain.innerHTML = "";
    els.gScrubber.innerHTML = "";
    els.gLeaders.innerHTML = "";
    els.gTrail.innerHTML = "";

    const interactiveFiles = ["ball", "combat", "orbital"];
    const hideCurves = !interactiveFiles.includes(state.file);

    const lx0 = 150, lx1 = 1180, lyBase = 530, lyScale = 76;
    const ocx = 660, ocy = 675, rBase = 255, rScale = 46;

    // 1. Walk-Back Branching Trail
    const nodes = [
      { label: "seen written", sub: "" },
      { label: "read scope", sub: "[2t ⇒ 3t]" },
      { label: "read drop", sub: "" },
      { label: "proved drop", sub: "" },
      { label: "gap inspected", sub: "[1.5t ⇒ 2t]" }
    ];
    const trailY = 855;
    const spacing = 195;
    const startX = 680 - ((nodes.length - 1) * spacing) / 2;

    els.gTrail.appendChild(svgEl("line", {
      x1: startX, y1: trailY, x2: startX + (nodes.length - 1) * spacing, y2: trailY,
      stroke: hairCol, "stroke-width": 1
    }));

    let activeNodePos = { x: startX + state.trailIdx * spacing, y: trailY };

    nodes.forEach((n, i) => {
      const nx = startX + i * spacing;
      const isAct = i === state.trailIdx;
      const gNode = svgEl("g", { style: "cursor:pointer" });

      gNode.appendChild(svgEl("rect", {
        x: nx - 64, y: trailY - 22, width: 128, height: 68, fill: "transparent"
      }));

      if (isAct) {
        gNode.appendChild(svgEl("circle", {
          cx: nx, cy: trailY, r: 9.5, fill: "none", stroke: inkCol, "stroke-width": 0.9
        }));
      }
      gNode.appendChild(svgEl("circle", {
        cx: nx, cy: trailY, r: isAct ? 4 : 3.2,
        fill: isAct ? inkCol : paperCol, stroke: inkCol, "stroke-width": 1.1
      }));
      const txt = svgEl("text", {
        x: nx, y: trailY + 23, "text-anchor": "middle",
        fill: isAct ? inkCol : midCol,
        "font-family": "Inter, sans-serif", "font-size": 11.5,
        "font-weight": isAct ? "600" : "400"
      });
      txt.textContent = n.label;
      gNode.appendChild(txt);

      if (n.sub) {
        const sub = svgEl("text", {
          x: nx, y: trailY + 39, "text-anchor": "middle",
          fill: faintCol, "font-family": "JetBrains Mono, monospace", "font-size": 9.8
        });
        sub.textContent = n.sub;
        gNode.appendChild(sub);
      }

      gNode.addEventListener("pointerdown", (e) => e.stopPropagation());
      gNode.addEventListener("click", debounceClick((e) => {
        e.stopPropagation();
        setAutoPlay(false);
        state.trailIdx = i;
        state.dwellVisible = true;
        if (!interactiveFiles.includes(state.file)) state.file = "ball";
        if (i === 4) {
          state.file = "ball";
          state.t = 1.75;
          state.cardMode = "gap";
        } else if (i === 3) {
          state.file = "ball";
          state.forked = true;
          state.rest = 0.75;
          state.t = 2.25;
          state.cardMode = "bounce";
        } else if (i === 1) {
          state.file = "ball";
          state.t = 2.40;
          state.cardMode = "bounce";
        } else if (i === 0) {
          state.file = "ball";
          state.t = 0.65;
          state.cardMode = "bounce";
        } else {
          state.cardMode = state.file === "combat" ? "roblox" : "bounce";
        }
        syncViewDropdownUI();
        renderCode();
        renderOverlay();
        renderStage();
      }));
      els.gTrail.appendChild(gNode);
    });

    if (state.forked && state.file === "ball") {
      const bx = startX + 2 * spacing;
      const by = trailY - 46;
      const gBranch = svgEl("g", { style: "cursor:pointer" });
      gBranch.appendChild(svgEl("path", {
        d: `M ${bx} ${trailY} L ${bx} ${by} L ${bx + 20} ${by}`,
        fill: "none", stroke: coralCol, "stroke-width": 1.1
      }));
      gBranch.appendChild(svgEl("circle", { cx: bx + 20, cy: by, r: 3.5, fill: coralCol }));
      const bLbl = svgEl("text", {
        x: bx + 30, y: by + 4, fill: coralCol,
        "font-family": "JetBrains Mono, monospace", "font-size": 10.2
      });
      bLbl.textContent = `restitution: v/2 → ${state.rest.toFixed(2)}·v`;
      gBranch.appendChild(bLbl);
      gBranch.addEventListener("pointerdown", (e) => e.stopPropagation());
      gBranch.addEventListener("click", debounceClick((e) => {
        e.stopPropagation();
        setAutoPlay(false);
        state.forked = !state.forked;
        state.rest = state.forked ? 0.75 : 0.5;
        renderCode();
        renderStage();
      }));
      els.gTrail.appendChild(gBranch);
    }

    if (hideCurves || state.cardMode === "none") {
      els.card.classList.add("is-hidden");
      lastRenderedCardMode = null;
      return;
    }

    // 2. Orbit Guides OR Linear Lanes Axis
    if (isOrbit && state.file === "ball") {
      [1.0, 1.38, 1.76].forEach((mult) => {
        const rr = rBase * mult;
        els.gGuides.appendChild(svgEl("path", {
          d: `M ${ocx - rr} ${ocy} A ${rr} ${rr} 0 0 1 ${ocx + rr} ${ocy}`,
          fill: "none", stroke: hairCol, "stroke-width": 0.9,
          "stroke-dasharray": "4 4", "pointer-events": "none"
        }));
      });
      els.gGuides.appendChild(svgEl("line", {
        x1: ocx - rBase * 1.85, y1: ocy, x2: ocx + rBase * 1.85, y2: ocy,
        stroke: hairCol, "stroke-width": 0.9, "pointer-events": "none"
      }));
    } else {
      els.gGuides.appendChild(svgEl("line", {
        x1: lx0, y1: lyBase, x2: lx1, y2: lyBase,
        stroke: hairCol, "stroke-width": 1, "pointer-events": "none"
      }));
      const maxTick = state.file === "combat" ? 0.45 : (state.file === "orbital" ? 60 : 3.0);
      for (let i = 0; i <= 3; i++) {
        const tv = (i / 3) * maxTick;
        const tx = lx0 + (i / 3) * (lx1 - lx0);
        els.gGuides.appendChild(svgEl("line", {
          x1: tx, y1: lyBase - 5, x2: tx, y2: lyBase + 5,
          stroke: midCol, "stroke-width": 0.9, "pointer-events": "none"
        }));
        const tl = svgEl("text", {
          x: tx, y: lyBase + 22, "text-anchor": "middle",
          fill: midCol, "font-family": "JetBrains Mono, monospace", "font-size": 10.5,
          "pointer-events": "none"
        });
        tl.textContent = state.file === "combat" ? `${tv.toFixed(2)}t` : `${Math.round(tv)}t`;
        els.gGuides.appendChild(tl);
      }
    }

    // 3. Domain Visualization
    let anchorPt = { x: 660, y: 400 };
    let valAtT = 0;

    if (state.file === "ball") {
      if (!isOrbit) {
        const ty1 = lyBase + 52;
        const ty2 = lyBase + 90;
        const lbl1 = svgEl("text", { x: 82, y: ty1 + 4, fill: midCol, "font-size": 11, "pointer-events": "none" });
        lbl1.textContent = "drop";
        els.gScopes.appendChild(lbl1);
        els.gScopes.appendChild(svgEl("line", {
          x1: lx0, y1: ty1, x2: lx1, y2: ty1, stroke: midCol, "stroke-width": 1.6, "pointer-events": "none"
        }));

        const lbl2 = svgEl("text", { x: 82, y: ty2 + 4, fill: midCol, "font-size": 11, "pointer-events": "none" });
        lbl2.textContent = "seen";
        els.gScopes.appendChild(lbl2);
        const gx0 = lx0 + (1.5 / 3.0) * (lx1 - lx0);
        const gx1 = lx0 + (2.0 / 3.0) * (lx1 - lx0);
        els.gScopes.appendChild(svgEl("line", {
          x1: lx0, y1: ty2, x2: gx0, y2: ty2, stroke: midCol, "stroke-width": 1.6, "pointer-events": "none"
        }));
        els.gScopes.appendChild(svgEl("line", {
          x1: gx1, y1: ty2, x2: lx1, y2: ty2, stroke: midCol, "stroke-width": 1.6, "pointer-events": "none"
        }));
        els.gScopes.appendChild(svgEl("rect", {
          x: gx0, y: ty2 - 9, width: gx1 - gx0, height: 18,
          fill: "url(#gap-hatch)", stroke: coralCol, "stroke-width": 0.9, "pointer-events": "none"
        }));
      }

      const pts = [];
      const N = 260;
      for (let i = 0; i <= N; i++) {
        const st = (i / N) * 3.0;
        const sy = evalDrop(st, state.rest);
        if (isOrbit) {
          const ang = Math.PI + (st / 3.0) * Math.PI;
          const rad = rBase + sy * rScale;
          pts.push(`${(ocx + rad * Math.cos(ang)).toFixed(1)},${(ocy + rad * Math.sin(ang)).toFixed(1)}`);
        } else {
          const lx = lx0 + (st / 3.0) * (lx1 - lx0);
          const ly = lyBase - sy * lyScale;
          pts.push(`${lx.toFixed(1)},${ly.toFixed(1)}`);
        }
      }
      els.gCurve.appendChild(svgEl("polyline", {
        points: pts.join(" "), fill: "none", stroke: inkCol, "stroke-width": 1.9, "pointer-events": "none"
      }));

      valAtT = evalDrop(state.t, state.rest);
      if (isOrbit) {
        const aang = Math.PI + (state.t / 3.0) * Math.PI;
        const arad = rBase + valAtT * rScale;
        anchorPt = { x: ocx + arad * Math.cos(aang), y: ocy + arad * Math.sin(aang) };
      } else {
        anchorPt = {
          x: lx0 + (state.t / 3.0) * (lx1 - lx0),
          y: lyBase - valAtT * lyScale
        };
      }
    } else if (state.file === "combat") {
      const phases = [
        { name: "windup (-45°)", s: 0.0, e: 0.13, col: midCol, active: false },
        { name: "ACTIVE HITBOX (+65°)", s: 0.13, e: 0.23, col: coralCol, active: true },
        { name: "recovery (0°)", s: 0.23, e: 0.42, col: midCol, active: false }
      ];
      phases.forEach((ph) => {
        const px0 = lx0 + (ph.s / 0.45) * (lx1 - lx0);
        const px1 = lx0 + (ph.e / 0.45) * (lx1 - lx0);
        els.gDomain.appendChild(svgEl("rect", {
          x: px0, y: 410, width: px1 - px0, height: 52, rx: 4,
          fill: ph.active ? "rgba(200,75,60,0.09)" : (isDark ? "#21201d" : "#ece9e1"),
          stroke: ph.col, "stroke-width": ph.active ? 1.4 : 0.9, "pointer-events": "none"
        }));
        const pt = svgEl("text", {
          x: (px0 + px1) / 2, y: 440, "text-anchor": "middle",
          fill: ph.active ? coralCol : inkCol,
          "font-family": "JetBrains Mono, monospace", "font-size": 11,
          "font-weight": ph.active ? "500" : "400", "pointer-events": "none"
        });
        pt.textContent = ph.name;
        els.gDomain.appendChild(pt);
      });
      const sx = lx0 + (state.t / 0.45) * (lx1 - lx0);
      anchorPt = { x: sx, y: 436 };
    } else if (state.file === "orbital") {
      const vx0 = lx0 + (28 / 60) * (lx1 - lx0);
      const vx1 = lx0 + (34 / 60) * (lx1 - lx0);
      els.gDomain.appendChild(svgEl("rect", {
        x: vx0, y: 240, width: vx1 - vx0, height: lyBase - 240,
        fill: "url(#gap-hatch)", stroke: coralCol, "stroke-width": 1, "pointer-events": "none"
      }));
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const st = (i / 120) * 60;
        const alt = Math.pow(st / 60, 1.55) * 4.2;
        pts.push(`${(lx0 + (st / 60) * (lx1 - lx0)).toFixed(1)},${(lyBase - alt * lyScale).toFixed(1)}`);
      }
      els.gCurve.appendChild(svgEl("polyline", {
        points: pts.join(" "), fill: "none", stroke: inkCol, "stroke-width": 1.9, "pointer-events": "none"
      }));
      const st = Math.min(60, Math.max(0, state.t * 20));
      const alt = Math.pow(st / 60, 1.55) * 4.2;
      anchorPt = { x: lx0 + (st / 60) * (lx1 - lx0), y: lyBase - alt * lyScale };
      valAtT = alt;
    }

    // 4. Vertical Scrubber & Strictly Scoped Drag Handle (ew-resize ONLY on the scrubber itself)
    const gScrubHandle = svgEl("g", { class: "scrubber-drag-handle" });

    if (!isOrbit || state.file !== "ball") {
      gScrubHandle.appendChild(svgEl("line", {
        x1: anchorPt.x, y1: 185, x2: anchorPt.x, y2: lyBase + 106,
        stroke: "transparent", "stroke-width": 20
      }));
      gScrubHandle.appendChild(svgEl("line", {
        x1: anchorPt.x, y1: 185, x2: anchorPt.x, y2: lyBase + 106,
        stroke: midCol, "stroke-width": 0.9, "stroke-dasharray": "2 2", "pointer-events": "none"
      }));
    }

    gScrubHandle.appendChild(svgEl("circle", {
      cx: anchorPt.x, cy: anchorPt.y, r: 16, fill: "transparent"
    }));
    gScrubHandle.appendChild(svgEl("circle", {
      cx: anchorPt.x, cy: anchorPt.y, r: 4.5, fill: inkCol, "pointer-events": "none"
    }));

    gScrubHandle.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      state.dragging = true;
      setAutoPlay(false);
      scrubFromEvent(e);
    });
    els.gScrubber.appendChild(gScrubHandle);

    const placeLeft = anchorPt.x > 660;
    const readLbl = svgEl("text", {
      x: placeLeft ? anchorPt.x - 12 : anchorPt.x + 12,
      y: anchorPt.y - 14,
      "text-anchor": placeLeft ? "end" : "start",
      fill: inkCol,
      "font-family": "JetBrains Mono, monospace", "font-size": 11, "pointer-events": "none"
    });
    readLbl.textContent = state.file === "combat"
      ? `slash(${state.t.toFixed(2)}t) · active_hitbox`
      : (state.file === "orbital" ? `alt  ${valAtT.toFixed(2)} km` : `drop  ${valAtT.toFixed(5)}`);
    els.gScrubber.appendChild(readLbl);

    // 5. Populate Inspection Card
    const isGap = state.cardMode === "gap";
    els.card.classList.toggle("coral-card", isGap);

    if (state.cardMode === "bounce") {
      els.cardTitle.textContent = state.file === "orbital" ? "Max-Q Monitor · ascent_fret" : "Bounce 2 · bounce(1t, 4.9)";
      els.cardSub.textContent = state.file === "orbital" ? "from: ascent_fret.isn : line 4" : "from: falling_ball.isn : line 7";
      els.cardLineBadge.textContent = state.file === "orbital" ? "line 4" : "line 7";
      els.cardPreviewSlot.hidden = true;
      els.cardRows.innerHTML = state.file === "orbital"
        ? `<div class="card-row"><span class="k">Violation Window</span><span class="v override-accent">[28t &rArr; 34t]</span></div>
           <div class="card-row"><span class="k">Altitude</span><span class="v">${valAtT.toFixed(3)} km</span></div>`
        : `<div class="card-row"><span class="k">Scope</span><span class="v">[1.6t &rArr; 2.4t]</span></div>
           <div class="card-row"><span class="k">Reading</span><span class="v">${valAtT.toFixed(5)}</span></div>
           <div class="card-row"><span class="k">Restitution</span><span class="v ${state.forked ? "override-accent" : ""}">${state.forked ? "v/2 &rarr; 0.75&middot;v" : "v / 2"}</span></div>`;
      if (lastRenderedCardMode !== "bounce") {
        els.cardActions.innerHTML = `
          <button id="act-override" class="card-action-btn"><span>Toggle restitution override (0.75&middot;v)</span><span>&rarr;</span></button>
          <button id="act-view" class="card-action-btn"><span>Switch step view (lanes &harr; orbit)</span><span>&rarr;</span></button>`;
        document.getElementById("act-override")?.addEventListener("click", debounceClick(() => {
          state.forked = !state.forked;
          state.rest = state.forked ? 0.75 : 0.5;
          renderCode();
          renderStage();
        }));
        document.getElementById("act-view")?.addEventListener("click", debounceClick(() => {
          switchView(state.view === "lanes" ? "orbit" : "lanes");
        }));
      }
    } else if (state.cardMode === "gap") {
      els.cardTitle.textContent = "seen has no value here";
      els.cardSub.textContent = "gap · [1.5t ⇒ 2t]";
      els.cardLineBadge.textContent = "lines 11–12";
      els.cardPreviewSlot.hidden = true;
      els.cardRows.innerHTML = `
        <div class="card-row"><span class="k">Status</span><span class="v override-accent">undefined (deliberate gap)</span></div>
        <div class="card-row"><span class="k">Provenance</span><span class="v">no scope covers ${state.t.toFixed(2)}t</span></div>`;
      if (lastRenderedCardMode !== "gap") {
        els.cardActions.innerHTML = `
          <button id="act-gap-fix" class="card-action-btn"><span>Inspect bounce 2 instead</span><span>&rarr;</span></button>`;
        document.getElementById("act-gap-fix")?.addEventListener("click", debounceClick(() => {
          state.cardMode = "bounce";
          state.trailIdx = 2;
          renderCode();
          renderStage();
        }));
      }
    } else if (state.cardMode === "roblox") {
      els.cardTitle.textContent = "Active Hitbox · slash(0t)";
      els.cardSub.textContent = "hooked: packages/roblox.visn";
      els.cardLineBadge.textContent = "lines 4–5";
      els.cardRows.innerHTML = `
        <div class="card-row"><span class="k">Window</span><span class="v">[0.13t &rArr; 0.23t]</span></div>
        <div class="card-row"><span class="k">Sword Angle</span><span class="v override-accent">+65&deg; (active)</span></div>`;
      els.cardPreviewSlot.hidden = false;
      if (lastRenderedCardMode !== "roblox") {
        initThreeRig(
          els.cardPreviewSlot,
          state,
          (limb) => { state.hoveredLimb = limb; renderCode(); },
          debounceClick(() => { setAutoPlay(false); openFile("pkg_roblox"); })
        );
        els.cardActions.innerHTML = `
          <button id="act-goto-pkg" class="card-action-btn"><span>Open packages/roblox.visn</span><span>&rarr;</span></button>`;
        document.getElementById("act-goto-pkg")?.addEventListener("click", debounceClick(() => {
          setAutoPlay(false);
          openFile("pkg_roblox");
        }));
      }
      updateThreeRig(state.t);
    }
    lastRenderedCardMode = state.cardMode;

    // 6. Sync Card Location & Straight Orthogonal Leaders
    const targetSvgPt = isGap
      ? { x: lx0 + (1.75 / 3.0) * (lx1 - lx0), y: lyBase + 90 }
      : anchorPt;

    const stageRect = els.rightStage.getBoundingClientRect();
    const anchorPx = svgToStagePx(targetSvgPt.x, targetSvgPt.y);
    const cardW = 340;
    const cardH = els.card.offsetHeight || 235;

    const cardOnLeft = anchorPx.x > stageRect.width * 0.48;
    let cardPxX = cardOnLeft ? anchorPx.x - cardW - 68 : anchorPx.x + 68;
    cardPxX = Math.max(28, Math.min(stageRect.width - cardW - 28, cardPxX));

    let cardPxY = isGap
      ? anchorPx.y - cardH - 44
      : Math.max(125, Math.min(stageRect.height - cardH - 135, anchorPx.y - cardH * 0.44));

    els.card.style.setProperty("--cx", `${cardPxX.toFixed(1)}px`);
    els.card.style.setProperty("--cy", `${cardPxY.toFixed(1)}px`);
    els.card.classList.toggle("is-hidden", !state.dwellVisible);

    if (state.dwellVisible) {
      const sideEdgePxX = cardOnLeft ? cardPxX + cardW : cardPxX;
      const sideEdgePxY = cardPxY + Math.min(48, cardH * 0.25);
      const cardSideSvg = stagePxToSvg(sideEdgePxX, sideEdgePxY);

      const botEdgePxX = cardPxX + cardW * 0.5;
      const botEdgePxY = cardPxY + cardH;
      const cardBotSvg = stagePxToSvg(botEdgePxX, botEdgePxY);

      const elbowX = targetSvgPt.x + (cardOnLeft ? -26 : 26);
      els.gLeaders.appendChild(svgEl("polyline", {
        points: `${targetSvgPt.x},${targetSvgPt.y} ${elbowX},${cardSideSvg.y} ${cardSideSvg.x},${cardSideSvg.y}`,
        fill: "none", stroke: isGap ? coralCol : inkCol, "stroke-width": 1.0, "pointer-events": "none"
      }));
      els.gLeaders.appendChild(svgEl("circle", {
        cx: cardSideSvg.x, cy: cardSideSvg.y, r: 2.4, fill: isGap ? coralCol : inkCol, "pointer-events": "none"
      }));

      const midRailY = (activeNodePos.y + cardBotSvg.y) * 0.5;
      els.gLeaders.appendChild(svgEl("polyline", {
        points: `${activeNodePos.x},${activeNodePos.y} ${activeNodePos.x},${midRailY} ${cardBotSvg.x},${midRailY} ${cardBotSvg.x},${cardBotSvg.y}`,
        fill: "none", stroke: faintCol, "stroke-width": 0.9, "stroke-dasharray": "3 3", "pointer-events": "none"
      }));
    }
  }

  // Event Wiring with Debounces
  els.pathToggle.addEventListener("click", debounceClick(() => {
    const open = els.envTree.hidden;
    els.envTree.hidden = !open;
    els.pathToggle.setAttribute("aria-expanded", String(open));
  }));

  els.viewDropdownBtn.addEventListener("click", debounceClick((e) => {
    e.stopPropagation();
    const open = els.viewDropdownMenu.hidden;
    els.viewDropdownMenu.hidden = !open;
    els.viewDropdownBtn.setAttribute("aria-expanded", String(open));
  }));

  document.querySelectorAll(".vd-item").forEach((btn) => {
    btn.addEventListener("click", debounceClick((e) => {
      e.stopPropagation();
      setAutoPlay(false);
      switchView(btn.dataset.view);
    }));
  });

  els.vdOpenCatalog?.addEventListener("click", debounceClick((e) => {
    e.stopPropagation();
    setAutoPlay(false);
    openFile("catalog");
  }));

  document.addEventListener("click", (e) => {
    if (!els.viewDropdownMenu.hidden && !els.viewDropdownMenu.contains(e.target) && !els.viewDropdownBtn.contains(e.target)) {
      closeViewDropdown();
    }
  });

  els.openThesisBtn?.addEventListener("click", debounceClick(() => {
    setAutoPlay(false);
    els.envTree.hidden = true;
    els.pathToggle.setAttribute("aria-expanded", "false");
    openFile("thesis");
  }));

  document.querySelectorAll(".tree-item").forEach((btn) => {
    btn.addEventListener("click", debounceClick(() => {
      setAutoPlay(false);
      els.envTree.hidden = true;
      els.pathToggle.setAttribute("aria-expanded", "false");
      const target = btn.dataset.file;
      const idx = STEPS.findIndex((s) => s.file === target);
      if (idx >= 0) applyStep(idx);
      else openFile(target);
    }));
  });

  document.querySelectorAll(".plus-btn").forEach((btn) => {
    btn.addEventListener("click", debounceClick(() => {
      setAutoPlay(false);
      els.envTree.hidden = true;
      els.pathToggle.setAttribute("aria-expanded", "false");
      const rule = btn.dataset.plus;
      if (rule === "packages") applyStep(5);
      else if (rule === "themes") {
        setTheme("dark_ink");
        openFile("settings");
      } else {
        applyStep(0);
      }
    }));
  });

  els.overrideValue.addEventListener("click", debounceClick(() => {
    setAutoPlay(false);
    switchView(state.view === "orbit" ? "lanes" : "orbit");
  }));

  els.prevBtn.addEventListener("click", debounceClick(() => {
    setAutoPlay(false);
    applyStep((state.stepIdx - 1 + STEPS.length) % STEPS.length);
  }, 260));

  els.nextBtn.addEventListener("click", debounceClick(() => {
    setAutoPlay(false);
    applyStep((state.stepIdx + 1) % STEPS.length);
  }, 260));

  els.autoBtn.addEventListener("click", debounceClick(() => {
    setAutoPlay(!state.autoPlay);
  }, 200));

  function scheduleDwellReveal() {
    state.dwellVisible = false;
    clearTimeout(state.dwellTimer);
    state.dwellTimer = setTimeout(() => {
      if (!state.dragging) state.dwellVisible = true;
    }, 220);
  }

  function scrubFromEvent(e) {
    if (!["ball", "combat", "orbital"].includes(state.file)) return;
    const svgPt = clientToSvg(e.clientX, e.clientY);
    const lx0 = 150, lx1 = 1180;
    const norm = Math.max(0, Math.min(1, (svgPt.x - lx0) / (lx1 - lx0)));
    state.t = state.file === "combat" ? norm * 0.42 : norm * 3.0;

    if (state.file === "ball") {
      const inGap = state.t >= 1.5 && state.t <= 2.0;
      state.cardMode = inGap ? "gap" : "bounce";
      state.trailIdx = inGap ? 4 : 2;
    }
    scheduleDwellReveal();
    renderCode();
  }

  window.addEventListener("pointermove", (e) => {
    if (state.dragging) scrubFromEvent(e);
  });
  window.addEventListener("pointerup", () => {
    if (state.dragging) {
      state.dragging = false;
      scheduleDwellReveal();
    }
  });

  const STEP_DURATION = 7500;
  function tick(now) {
    const dt = now - state.lastTs;
    state.lastTs = now;

    if (state.autoPlay) {
      state.stepElapsed += dt;
      const pct = Math.min(100, (state.stepElapsed / STEP_DURATION) * 100);
      els.progressFill.style.width = `${pct}%`;
      if (state.stepElapsed >= STEP_DURATION) {
        applyStep((state.stepIdx + 1) % STEPS.length);
      }
    }
    renderStage();
    requestAnimationFrame(tick);
  }

  applyStep(0, false);
  setAutoPlay(true);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.classList.remove("is-entering");
    });
  });
  requestAnimationFrame(tick);
})();
