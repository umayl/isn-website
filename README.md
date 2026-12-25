**Author:** Oladapo Oyelaja  
**Date:** 25 December 2026

# isn-lang.org

The source of isn-lang.org, the website for [ISN](https://github.com/umayl/isn) (Interval-Scoped Notation). The site is static HTML written by one Node script, `build.mjs`, with no framework. Every ISN sample on it is read by the reference reader, `isn json` from umayl/isn, when the site is built, and every reading the pages show is the reader's answer. The build fails if a sample, a reading, a link or a page weight is wrong.

## Pages

- `/`: what ISN is, a first stream, how to install the reader and use `isn check` and `isn json`, and what is built so far;
- `/learn/`: ISN in six steps, from one axis to the language, with links into the ISN README;
- `/ecosystem/`: the repositories built on ISN, and what is built and what is planned in each;
- `/workbench/`: the planned workbench. Nothing of it is built, and the page says so;
- `/visn/`: VISN, a view of the ball read by the reader, and what of VISN is built and what is planned;
- `404.html`: the page served, with status 404, for any path that has no file.

A sample with an axis has a slider, which moves along the axis and shows the reading at every coordinate it can reach. Each of those readings was computed by the reader at build time; `src/js/site.js` only shows them. Without JavaScript, the slider is hidden and the sample shows its reading at one coordinate.

## Building

Node and npm (CI uses Node 26), and the reader:

```
cargo install --locked --git https://github.com/umayl/isn --rev <rev> isn
```

where `<rev>` is the revision in [`isn-rev`](isn-rev). Then:

```
npm ci
npm run build
npm test
```

`npm run build` writes the site to `dist/`. `npm test` builds it, then serves `dist/` the way Cloudflare will and loads every page in a browser (see [Checks](#checks)).

The build reads these environment variables:

- `ISN_BIN`: the reader to run. The default is `isn` on the path. A reader built in a checkout of umayl/isn, such as `../isn/target/release/isn`, works too; the build warns if that checkout is not at the pinned revision;
- `ISN_REPO`: a checkout of umayl/isn that has the pinned revision. The default is `../isn`. Without one, the build fetches `README.md` and `ROADMAP.md` at that revision from GitHub;
- `ISN_README`: a `README.md` to check links against instead;
- `BASE_PATH`: the path the site is served under. The default is `/`.

`npm test` reads `BROWSER`, the installed browser it drives through Playwright: `msedge` by default on Windows and `chrome` elsewhere. No browser is downloaded.

Readings are cached in `.cache/isn/`, one file per reader binary, keyed by the binary's hash. A rebuild with the same reader runs nothing; a new reader starts with an empty cache.

## Checks

`npm run build` exits with an error, and lists the problems, if any of these fails:

- every sample in [`src/content/examples.mjs`](src/content/examples.mjs) is read by the reader. A valid sample must report no error, and an error sample must report exactly the errors it lists;
- every reading the copy quotes must match the reader's at that coordinate, and so must the source line of each value, where the copy names one;
- where a reading is a block, the values shown for its keys must, put back together, give the reader's display of the whole block;
- samples shown as equivalent must read the same at every coordinate of the slider;
- every error sample is also run through `isn check`, which must exit with status 1. The output the pages show is that command's own output, captured at build time;
- every section of the ISN README a sample names must exist;
- every link into `README.md` and `ROADMAP.md` of umayl/isn must name a heading those files have at the pinned revision;
- every internal link must reach a built page, and every `#anchor` an element on it;
- no id is used twice on a page, and every `for`, `aria-labelledby`, `aria-describedby` and `aria-controls` names an id the page has;
- nothing is loaded from another origin: no CDN, font host or analytics;
- every character set in code must be in the notation face;
- a first visit to any one page, with its stylesheet, script and fonts, must download no more than 512 kB, counting text gzipped and the fonts as WOFF2. This is a backstop against an unsubset font or a raw image, not a budget: the build reports each page's weight, and speed is gated by Core Web Vitals in the smoke test.

`npm test` then serves `dist/` with a local server that stands in for Cloudflare's static assets, and checks:

- every page answers 200 with the `Content-Security-Policy` header from `dist/_headers`;
- every file a page or the stylesheet refers to answers 200, and files under `/assets/` are cached as immutable;
- a missing page, a missing page under a folder and a missing asset each answer 404 with the 404 page;
- a folder without its trailing slash redirects to it, and `/_headers` is not served;
- in the browser, every page has an `h1`, logs no error or warning and has no failed request, and loads the notation face wherever it shows code; every slider changes its reading when moved;
- on every page, at 390×844 and 1440×900, from a cold cache over DevTools' Slow 4G, Largest Contentful Paint (LCP) is at most 2.5 s and Cumulative Layout Shift (CLS) is at most 0.1.

## Content

The site is built from files in `src/`. The root pages are written as ES modules in [`src/pages/`](src/pages/), each exporting an `Html` element. Content like samples, diagrams and roadmaps lives in [`src/content/`](src/content/) as ES modules and JSON.

- [`src/content/examples.mjs`](src/content/examples.mjs): every ISN sample, error case, and checked reading shown on the pages;
- [`src/content/status.mjs`](src/content/status.mjs): what is built in each repository;
- [`src/content/roadmap.mjs`](src/content/roadmap.mjs): the roadmap timeline;
- [`src/content/changelog.mjs`](src/content/changelog.mjs): release history.

Fonts are vendored in [`fonts/`](fonts/) and subsetted at build time. The TextMate grammar for ISN, used by the syntax highlighter, is copied from [`umayl/vscode-isn`](https://github.com/umayl/vscode-isn) and stored in [`grammar/`](grammar/).

## Theme and fonts

The stylesheet maps the workbench's editorial theme to role-based tokens. Light and dark follow the system colour scheme. The timeline uses line weight and pattern for the scope, winning line, point and gap; only gaps use the meaning colour. When the system requests reduced motion, the cursor jumps directly to its new position and the winning marks crossfade.

Body text and captions are set in Newsreader (The Newsreader Project Authors), titles and coordinates in Bodoni Moda (The Bodoni Moda Project Authors), and notation in Victor Mono. [`src/lib/fonts.mjs`](src/lib/fonts.mjs) subsets the vendored sources to WOFF2 at build time, using the actual pages to check coverage in the notation face. All three fonts are self-hosted; their SIL Open Font License 1.1 notices are in [`fonts/`](fonts/) and published under `/assets/` alongside the fonts.

## Highlighting

Samples are highlighted with [Shiki](https://shiki.style) at build time, using the TextMate grammar in [`grammar/`](grammar). The grammar is copied from a commit of [umayl/vscode-isn](https://github.com/umayl/vscode-isn), recorded in [`grammar/SOURCE`](grammar/SOURCE). `npm run sync-grammar -- <revision> [path]` copies it again from that commit of `../vscode-isn`, or of the checkout at the path given; it reads the commit with git, never the working tree. Each grammar scope maps to a role in [`src/lib/highlight.mjs`](src/lib/highlight.mjs): a top-level binding, `entity.name.function.binding.isn`, is a definition, as a stream name is.

## Deploying

The site is a Cloudflare Worker with static assets only, configured in [`wrangler.jsonc`](wrangler.jsonc): `dist/` is served as built, with the headers in `dist/_headers` and with `404.html` for missing paths. No route or custom domain is configured.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push and pull request. It installs the reader at the revision in `isn-rev`, cached by that revision, and runs `npm test` in Chrome. On a push to `main`, it then deploys with Wrangler. The deploy needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; without them, the site is still built and checked, and the deploy is skipped with a notice.

The build writes a Content-Security-Policy that loads scripts, stylesheets, fonts and images only from the site's own origin. It also allows inline style attributes, which position the scopes, ticks and cursor on the timelines.

## Changing the reader

`isn-rev` pins the revision of umayl/isn that reads every sample. To move it, change the revision, rebuild with a reader built from it, and fix any sample or link the build reports. The copy describes what umayl/isn builds and plans at that revision; it is checked by hand against the README and `ROADMAP.md`.

## License

MIT. Newsreader, Bodoni Moda and Victor Mono are under the SIL Open Font License 1.1. The grammar in `grammar/` is from umayl/vscode-isn, under MIT.
