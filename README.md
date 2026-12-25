**Author:** Oladapo Oyelaja  
**Date:** 25 December 2026

# isn-lang.org

The source of [isn-lang.org](https://isn-lang.org), the website for [ISN](https://github.com/umayl/isn) (Interval-Scoped Notation). The site is static HTML, built by one Node script with no framework. Every claim maps to evidence: each ISN sample is read by `isn json` at build time, every link is verified, and every page's weight is checked against a performance gate. The site demonstrates ISN and links to the repositories that build on it.

## Principles

**Static.** The site is a folder of HTML, CSS and fonts, served by Cloudflare as immutable assets. No backend, no dynamic rendering, no JavaScript frameworks. Build time is when samples are read and pages are checked.

**Claim-to-evidence map.** A sample in the page source links to its definition in `src/content/examples.mjs`. That file lists the ISN program, the reading at each coordinate the page shows, and—if the page shows an error—the exact errors `isn check` reports. At build time, the reader is called; if the reading or errors differ, the build fails and lists the problem.

**Light theme.** The site uses a light colour scheme by default, with a dark mode that follows the system preference. The theme is derived from the workbench's editorial palette, mapped through role-based tokens: surface, ink, meaning, and hairline width.

## Pages

Each page is an ES module in `src/pages/` that exports an `Html` element:

- **/** (home): what ISN is, a first stream, how to install the reader and use `isn check` and `isn json`, the status of each project.
- **/learn/**: ISN in six steps, from one axis to the language, with links into the ISN README.
- **/ecosystem/**: the repositories built on ISN, and what is built and what is planned in each. Status comes from [src/content/status.mjs](src/content/status.mjs), which mirrors README XI and ROADMAP of umayl/isn.
- **/roadmap/**: the roadmap timeline, pulling release notes from [src/content/changelog.mjs](src/content/changelog.mjs).
- **/visn/**: VISN, a view of the ball read by the reader, and what of VISN is built and what is planned.
- **404.html**: the page served with status 404 for missing paths.

A sample with an axis has a slider. At build time, the reader computes the reading at every coordinate the slider can reach, and stores them in the page. The slider shows each precomputed reading; JavaScript only steps through the array. Without JavaScript, the slider is hidden and the page shows the reading at one fixed coordinate.

## Build

Node and npm (CI uses Node 26), and the ISN reader from umayl/isn at the pinned revision:

```
cargo install --locked --git https://github.com/umayl/isn --rev <rev> isn
```

where `<rev>` is the revision in [`isn-rev`](isn-rev). Then:

```
npm ci
npm run build
npm test
```

`npm run build` writes the site to `dist/`. `npm test` builds it, then serves `dist/` as Cloudflare will and loads every page in a browser, checking every link, every reading and every coordinate.

The build reads these environment variables:

- `ISN_BIN`: the reader to run. The default is `isn` on the path.
- `ISN_REPO`: a checkout of umayl/isn at the pinned revision. The default is `../isn`. Without one, the build fetches README.md and ROADMAP.md from GitHub.
- `ISN_README`: a README.md to check links against instead.
- `BASE_PATH`: the path the site is served under. The default is `/`.

Readings are cached in `.cache/isn/`, one file per reader binary, keyed by the binary's hash. A rebuild with the same reader runs nothing; a new reader starts with an empty cache.

## Checks

`npm run build` exits with an error, and lists the problems, if any of these fails:

- every sample in [`src/content/examples.mjs`](src/content/examples.mjs) is read by the reader. A valid sample must report no error, and an error sample must report exactly the errors it lists;
- every reading the copy quotes must match the reader's at that coordinate;
- every error sample is also run through `isn check`, which must exit with status 1;
- every section of the ISN README a sample names must exist;
- every link into README.md and ROADMAP.md of umayl/isn must name a heading those files have at the pinned revision;
- every internal link must reach a built page, and every `#anchor` an element on it;
- no id is used twice on a page, and every `for`, `aria-labelledby`, `aria-describedby` and `aria-controls` names an id the page has;
- nothing is loaded from another origin: no CDN, font host or analytics;
- a first visit to any one page, with its stylesheet, script and fonts, must download no more than 512 kB, counting text gzipped and the fonts as WOFF2.

`npm test` then serves `dist/` with a local server and checks:

- every page answers 200 with correct headers and loads all its resources;
- in the browser, every page has an `h1`, logs no error or warning and has no failed request;
- on every page, at two viewport sizes, from a cold cache over Slow 4G, Largest Contentful Paint (LCP) is at most 2.5 s and Cumulative Layout Shift (CLS) is at most 0.1.

## Content

The site is built from files in `src/`. Pages are ES modules in [`src/pages/`](src/pages/), each exporting an `Html` element. Content like samples, diagrams and roadmaps lives in [`src/content/`](src/content/):

- [`src/content/examples.mjs`](src/content/examples.mjs): every ISN sample, error case, and checked reading shown on the pages.
- [`src/content/status.mjs`](src/content/status.mjs): what is built in each repository, mirrored from README XI and ROADMAP of umayl/isn.
- [`src/content/roadmap.mjs`](src/content/roadmap.mjs): the roadmap timeline.
- [`src/content/changelog.mjs`](src/content/changelog.mjs): release history.

Fonts are vendored in [`fonts/`](fonts/) and subsetted at build time. The TextMate grammar for ISN, used by the syntax highlighter, is copied from [`umayl/vscode-isn`](https://github.com/umayl/vscode-isn) and stored in [`grammar/`](grammar/).

## Adding an example

To show a sample on a page:

1. Add it to [`src/content/examples.mjs`](src/content/examples.mjs) with a unique key, the ISN source, and an array of readings at the coordinates the page will show:

```javascript
{
  key: 'my-sample',
  source: 'my_stream() { ... }',
  readings: [
    { at: '0', kind: 'value', value: 1 },
    { at: '1', kind: 'value', value: 2 },
  ],
}
```

2. Import it in the page's ES module and use it in the JSX:

```javascript
import { example } from '../content/examples.mjs';
// In the page:
<Sample example={example('my-sample')} />
```

The build reads every sample through `isn json`, compares the readings with what the page lists, and fails if they differ. If the sample has an axis, the page shows a slider; click to step through every precomputed reading.

## Deploy

The site is a Cloudflare Worker with static assets, configured in [`wrangler.jsonc`](wrangler.jsonc). Push to `main` runs the CI workflow in `.github/workflows/deploy.yml`: it installs the reader, runs `npm test`, and deploys with Wrangler. The deploy needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Without them, the site is built and checked, and the deploy is skipped.

A push to `main` deploys to isn-lang.org. A pull request also runs the full build and test, so changes are checked before merge.

## Changing the reader

`isn-rev` pins the revision of umayl/isn that reads every sample. To move it, change the file, rebuild with the new reader, and fix any sample or link the build reports. The copy describes what umayl/isn builds and plans at that revision; it is checked by hand against the README and ROADMAP.md.

## License

MIT. Newsreader, Bodoni Moda and Victor Mono are under the SIL Open Font License 1.1. The grammar in `grammar/` is from umayl/vscode-isn, under MIT.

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
