**Author:** Oladapo Oyelaja  
**Date:** 25 December 2026

# isn-lang.org

The source of isn-lang.org, the website for [ISN](https://github.com/isn-lang/isn) (Interval-Scoped Notation). The site is static HTML written by one Node script, `build.mjs`, with no framework. Every ISN sample on it is read by the reference reader, `isn json` from isn-lang/isn, when the site is built, and every reading the pages show is the reader's answer. The build fails if a sample, a reading or a link is wrong.

## Pages

- `/`: what ISN is and a first stream, with links to the install page and to the status on the roadmap;
- `/learn/`: ISN in seven steps, from one axis to the language, with links into the ISN README;
- `/install/`: installing the reader with Cargo, checking a first file, reading it over JSON, and the VS Code extension;
- `/ecosystem/`: the repositories built on ISN: the specification and reference reader, VISN, the editor extension and the planned workbench;
- `/visn/`: VISN, a view of the ball read by the reader, and what of VISN is built and what is planned;
- `/library/`: community `.isn` files discovered in public repositories tagged `visn-view`;
- `/roadmap/`: what is built and tested now, what comes next, and the horizon, from [`src/content/roadmap.mjs`](src/content/roadmap.mjs) and [`src/content/status.mjs`](src/content/status.mjs);
- `/changelog/`: what changed in each project, newest first, from [`src/content/changelog.mjs`](src/content/changelog.mjs);
- `/study/`: the latest V3 motion study first, with descriptions and an archive of earlier A–C and interactive explorations. The MP4 is a scripted design concept, not a recording of released software. The earlier interactive study's sheets are in [`src/content/study.mjs`](src/content/study.mjs); every reading it shows is read by the build (`src/lib/study.mjs`) and [`src/js/study.js`](src/js/study.js) only moves between them;
- `404.html`: the page served, with status 404, for any path that has no file.

The pages are the modules in [`src/pages/`](src/pages/), listed in `PAGES` in `build.mjs`.

A sample with an axis has a slider over a finite, precomputed display range and step; these are choices for the example, not limits in ISN. It shows the reference reader's answer at each sampled coordinate; `src/js/site.js` only shows those build-time readings and does not interpolate or read new coordinates. Without JavaScript, the slider is hidden and the sample shows its reading at one coordinate.

The readout and accessible slider value name both the query and its read coordinate. Where an example explicitly passes that coordinate as an argument, the displayed query changes with each precomputed frame; exact rational coordinates are not rounded.

On touch screens, swipe vertically over the chart or slider to scroll, drag sideways to scrub through samples, or tap near a marked instant to reach it. The slider remains keyboard-operable one sample at a time.

On the home example, hovering or focusing a source line identifies its scope and whether it is listed as a direct source of a displayed value, without moving the coordinate. It does not claim to trace every dependency. Lines can be selected individually or as a Shift range, then copied; keyboard users can move between lines with the arrow keys. If clipboard access fails, the selected source is available for manual copying. Without JavaScript the source remains selectable normally.

## Building

Node and npm (CI uses Node 26), and the reader:

```
cargo install --locked --git https://github.com/isn-lang/isn --rev <rev> isn
```

where `<rev>` is the revision in [`isn-rev`](isn-rev). Then:

```
npm ci
npm run build
npm test
```

`npm run build` writes the site to `dist/`. `npm run test:unit` runs the focused local tests. `npm test` runs those tests, builds the site, then serves `dist/` the way Cloudflare will and loads every page in a browser, including navigation and layout checks (see [Checks](#checks)).

The build reads these environment variables:

- `ISN_BIN`: the reader to run. The default is `isn` on the path. A reader built in a checkout of isn-lang/isn, such as `../isn/target/release/isn`, works too; the build warns if that checkout is not at the pinned revision;
- the build probes that bare `t` remains a free name and that explicit coordinate inputs work, rejecting readers that retain the earlier implicit-`t` behavior;
- `ISN_REPO`: a checkout of isn-lang/isn that has the pinned revision. The default is `../isn`. Without one, the build fetches `README.md` at that revision from GitHub;
- `ISN_README`: a `README.md` to check sample section names against instead;
- `BASE_PATH`: the path the site is served under. The default is `/`.

`npm test` reads `BROWSER`, the installed browser it drives through Playwright: `msedge` by default on Windows and `chrome` elsewhere. No browser is downloaded.

Readings are cached in `.cache/isn/`, one file per reader binary, keyed by the binary's hash. A rebuild with the same reader runs nothing; a new reader starts with an empty cache.

Project-status and historical changelog descriptions are checked separately against the published repositories; they can describe work newer than `isn-rev`. The reader pin controls site example verification, not the date of those status descriptions.

## Community views

[`/library/`](https://isn-lang.org/library/) is built from `static/community-index.json`, also served at `/community-index.json`; neither the page nor its build-time consumer calls the GitHub API. It lists public repositories tagged `visn-view` with a detected open licence, recording each regular `.isn` file's commit, licence, stars, owner avatar and `isn check` result. Avatars are self-hosted. A passing check does not certify VISN vocabulary or suitability.

The deployment workflow rebuilds the index daily, on manual dispatch on `main`, and on pushes to `main`, using the pinned reader in a network-disabled container. Failure prevents deployment, preserving the previously published site. Local/PR builds use the checked-in bootstrap index, which is explicitly marked not yet generated. See [`scripts/community-index.md`](scripts/community-index.md) for the schema, offline tests, explicit live-generation command, isolation, licence detection and discovery limitations.

## Checks

`npm run build` exits with an error, and lists the problems, if any of these fails:

- every sample in [`src/content/examples.mjs`](src/content/examples.mjs) is read by the reader. A valid sample must report no error, and an error sample must report exactly the errors it lists;
- every reading of every concept-study sheet in [`src/content/study.mjs`](src/content/study.mjs) must report no error; `npm run test:unit` also runs `isn check` on each of those sheets (`scripts/study-snippets.test.mjs`);
- every reading the copy quotes must match the reader's at that coordinate, and so must the source line of each value, where the copy names one;
- where a reading is a block, the values shown for its keys must, put back together, give the reader's display of the whole block;
- samples shown as equivalent must read the same at every coordinate of the slider;
- every error sample is also run through `isn check`, which must exit with status 1. The output the pages show is that command's own output, captured at build time;
- every section of the ISN README a sample names must exist;
- GitHub file or directory links point to the repository's main page, except the library's exact indexed `.isn` files at their recorded commits;
- every internal link must reach a built page, and every `#anchor` an element on it;
- no id is used twice on a page, and every `for`, `aria-labelledby`, `aria-describedby` and `aria-controls` names an id the page has;
- nothing is loaded from another origin: no CDN, font host or analytics;
- every character set in code must be in the notation face;
- page weight is reported, counting text gzipped and the fonts as WOFF2; it is not capped. Speed is gated by Core Web Vitals in the smoke test.

`npm test` then serves `dist/` with a local server that stands in for Cloudflare's static assets, and checks:

- pointer selection on controls and changing instrument values, while prose, non-interactive examples, commands and exact values remain selectable; keyboard and touch input and the no-script fallback are also exercised at desktop and mobile widths;
- every page answers 200 with the `Content-Security-Policy` header from `dist/_headers`, and a `Cache-Control` with one `max-age` and `no-transform`, with the rules applied in Cloudflare's order;
- every file a page or the stylesheet refers to answers 200, and files under `/assets/` are cached as immutable;
- a missing page, a missing page under a folder and a missing asset each answer 404 with the 404 page;
- a folder without its trailing slash redirects to it, and `/_headers` is not served;
- in the browser, every page has an `h1`, logs no error or warning and has no failed request, stays light under either system color scheme, and loads the notation face wherever it shows code; every slider changes its reading when moved;
- the ecosystem menu's hover fill covers its row; roadmap status shapes are bracketed and described as schematic; the long rational has an explicitly approximate display with its exact value available; and the shared byline includes the lowercase handle;
- playback verifies that the visible and accessible rows match each precomputed reader frame, and reports state-change intervals separately from CDP screencast-captured compositor intervals; screencast capture timing is not a monitor-refresh or FPS guarantee;
- on every page, at 390×844 and 1440×900, from a cold cache over DevTools' Slow 4G, Largest Contentful Paint is at most 2.5 s and Cumulative Layout Shift at most 0.1.

## Theme and fonts

The stylesheet maps the workbench's editorial theme to role-based tokens. The site is light; code blocks are dark. The timeline uses line weight and pattern for the scope, winning line, point and gap; only gaps use the meaning colour. When the system requests reduced motion, the cursor jumps directly to its new position and the winning marks crossfade. The home-page player starts only on request and advances through reader-verified samples spaced 0.025 coordinate units apart, at a nominal 0.9 units per second without an extra dwell at named instants. Hovering or focusing the figure does not silently pause it; its readout and accessible value are never interpolated. The smoke test reports sample-state intervals separately from CDP-captured compositor screencast-frame intervals; those captures are not a monitor-refresh or FPS guarantee.

Text is set in Instrument Sans, and notation in Victor Mono. [`src/lib/fonts.mjs`](src/lib/fonts.mjs) subsets the vendored sources to WOFF2 at build time, using the actual pages to check coverage in the notation face. Both fonts are self-hosted; their SIL Open Font License 1.1 notices are in [`fonts/`](fonts/) and published under `/assets/` alongside the fonts.

The favicon uses the light site colors on both light and dark browser tabs; it does not follow the system scheme. [`static/favicon.svg`](static/favicon.svg) is the source for themed uses too: `--isn-icon-surface` colors the background, `--isn-icon-ink` the axis, `--isn-icon-current-wash` the scope fill, and `--isn-icon-current` the scope outline and cursor. A host such as the workbench can set those properties on an inline SVG from its selected theme. For a themed favicon, it can set them on the SVG root, serialize it and update the icon URL when the theme changes; page CSS does not inherit into an SVG loaded as an image or favicon. Such a URL must also be permitted by the host's content security policy. The ICO is a fixed-color fallback.

For workbench themes, resolve references to colors first, then set all four properties: use `global.surface.ground` for surface and `global.ink.1` for ink. Use `global.meaning.current` for current when present, otherwise the resolved ink; use `global.meaning.currentWash` for current-wash when present, otherwise the resolved surface. This avoids falling back to the website's blue on themes that omit those optional roles. The chosen foreground and background still need enough contrast at icon size.

## Highlighting

Samples are highlighted with [Shiki](https://shiki.style) at build time, using the TextMate grammar in [`grammar/`](grammar). The grammar is copied from a commit of [isn-lang/vscode-isn](https://github.com/isn-lang/vscode-isn), recorded in [`grammar/SOURCE`](grammar/SOURCE). `npm run sync-grammar -- <revision> [path]` copies it again from that commit of `../vscode-isn`, or of the checkout at the path given; it reads the commit with git, never the working tree. Each grammar scope maps to a role in [`src/lib/highlight.mjs`](src/lib/highlight.mjs): a top-level binding, `entity.name.function.binding.isn`, is a definition, as a stream name is.

## Deploying

The site is a Cloudflare Worker with static assets only, configured in [`wrangler.jsonc`](wrangler.jsonc): `dist/` is served as built, with the headers in `dist/_headers` and with `404.html` for missing paths. No route or custom domain is configured.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push and pull request, daily at 06:17 UTC, and on manual dispatch. It installs the reader at the revision in `isn-rev`, cached by that revision, and runs `npm test` in Chrome. Non-PR runs on `main` refresh the community index and deploy with Wrangler. The deploy needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; without them, the site is still built and checked, and the deploy is skipped with a notice.

The build writes a Content-Security-Policy that loads scripts, stylesheets, fonts and images only from the site's own origin. It also allows inline style attributes, which position the scopes, ticks and cursor on the timelines. Every response is sent with `Cache-Control: no-transform`, so Cloudflare does not inject its Web Analytics beacon: the site uses no analytics, and the policy would block the beacon and log an error.

## Changing the reader

`isn-rev` pins the revision of isn-lang/isn that reads every sample. To move it, change the revision, rebuild with a reader built from it, and fix any sample or link the build reports. The copy describes what isn-lang/isn builds and plans at that revision; it is checked by hand against the README and `ROADMAP.md`.

## License

MIT. Instrument Sans and Victor Mono are under the SIL Open Font License 1.1. The grammar in `grammar/` is from isn-lang/vscode-isn, under MIT.
