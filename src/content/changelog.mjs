// The changelog of the ISN projects, from their git history, as data for
// src/pages/changelog.mjs. Newest first, per project.
//
// Each release has a `state`, from the least to the most published:
//   uncommitted  in the working tree, not committed
//   committed    published on a GitHub branch, not merged to main.
//                Full hashes in `commits`, linked
//   merged       on origin/main on GitHub, checked with
//                `git branch -r --contains` after a fetch on `checked`.
//                Full hashes in `commits`, linked
//   deployed     merged, and live: built and deployed by the workflow run in
//                `deployedBy` (isn-lang.org only; the other repositories are
//                libraries and tools installed from GitHub, with no deploy)

export const GITHUB = 'https://github.com/umayl';
export const commitUrl = (repo, hash) => `${GITHUB}/${repo}/commit/${hash}`;
export const checked = '2026-12-26';

export const STATES = {
  uncommitted: { label: 'In progress', text: 'Being written; not committed.' },
  committed: { label: 'Published branch', text: 'On a public branch, not merged to main.' },
  merged: { label: 'Merged', text: 'On the main branch on GitHub.' },
  deployed: { label: 'Deployed', text: 'On the main branch, and live on isn-lang.org.' },
};

// The one deploy so far: run 1 of "Build, check and deploy", at d823975, whose
// Deploy to Cloudflare step succeeded. It deployed the site as of that commit,
// so every earlier commit of isn-website went live with it.
const SITE_DEPLOY = { run: 'https://github.com/umayl/isn-website/actions/runs/51815952679', at: 'd823975417fa1ba3b265633299c942ef512afb00', date: '2026-12-25' };

export const projects = [
  {
    repo: 'isn',
    name: 'ISN',
    what: 'The specification, the grammar and the reference reader.',
    releases: [
      {
        date: '2026-12-25', state: 'merged', title: 'Proofs in Lean, and the next optimisations planned',
        entries: [
          { text: 'Results in all ten sections of README VIII are machine-checked in Lean 4 with Mathlib against a mathematical model of a reading, using only Lean\'s standard axioms. The Rust reader is not verified. Termination is proved only for finite coordinates and starts. Four statements remain unchecked: equal readings in any order for scopes disjoint only within the parent, the memo bound, Minsky\'s undecidability (cited) and the O(n log n) sweep.', commits: ['8b789217d6970f2edadcd0af40e955df40557ad6', '0ad641f76508b1c385c2bae8f6538a242d87dc6a', '9433b688a1e776989a711718939661e9df6a5243'] },
          { text: 'isn --help and isn --version answer instead of being reported as unknown commands; a test holds both.', commits: ['68c9e4b00e6c8b6b16ac73b1570d5be6b723e3ad'] },
          { text: 'The roadmap planned long arithmetic chains stored flat, so that a long sum need not exhaust the stack, and split view cancellation into its own item.', commits: ['114f65ad8cb50a2c7d6ae8c733724daf720d2ceb'] },
          { text: 'The JSON interface document named the workbench bridge as a consumer.', commits: ['721468ae8ab97bf73a004a974a9436b0fea83d9c'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'Hard demonstrations: two counters, Collatz and NASA FRET',
        entries: [
          { text: 'The two-counter construction of README VIII.I runs on a machine that halts (it halts at step 10) and one that does not, using the README\'s streams verbatim.', commits: ['90a80637c341f101b25a42f077d341b3d935f75f', '2b5ff9b084c85848b962e61d877873f18d9853b4'] },
          { text: 'The original Collatz probe reported starts up to 1000 and unproven beyond its horizon. After implicit t was removed, the current roadmap leaves the demonstration unchecked pending reconsideration.', commits: ['b842acd3edeb71537ac0ae4866dd462ffbe4d483', '79bd2133d3f534a72215f5d37ac2b61c500f034e'] },
          { text: 'The 13 requirements of NASA FRET\'s finite-state-machine case study were written as ISN monitors and compared with FRET formulas. The current roadmap leaves this demonstration unchecked pending reconsideration after the coordinate change.', commits: ['b602e93b97d5010ef5a08bc4707dffcbd8fc2ec2'] },
          { text: 'The README reported all three, and the roadmap ticked them at the time. The later roadmap unticks Collatz and FRET.', commits: ['523d2d574d42d14fa396be15dabc840cd3dbe08a', '524ca21bd5b1583bf3c0bbc45a9e76cb5a9fc09c', '746a8591e8c93d9f3f9db557ceed1836ea590149'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'VISN and the editor grammar marked as built',
        entries: [
          { text: 'The VISN example binds its colours as sRGB blocks, and the README says what umayl/visn builds: the vocabulary, visn scene and the scene format. The roadmap ticks those items.', commits: ['4d0cc7af42d048ea594a4507d6c013722cc98847', '8fd919e3bfb6676f43e53e942b0a0248d8571137'] },
          { text: 'The editor grammar in umayl/vscode-isn is marked as built; diagnostics, hovers and the language server stay planned.', commits: ['0a978eb64746aaaa271618dbf2c28500ee6fdcae'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'The roadmap grows: custom views, solvers and imports',
        entries: [
          { text: 'Custom views and a community view library: views written without typing, exact drag-back through invertible transforms, and views from any GitHub repository tagged visn-view, pinned by commit.', commits: ['f5427e2ac3d5c2c178530e3d837ad753a0e2d3bf', 'a27f51cba7e004365010d3a36159d38e5c7c7c39', 'b718d8c3d835eab407f5a8928dee8c0c02e29dd6'] },
          { text: 'Solvers written in ISN (euler, midpoint, newton, bisect) that take the rate law as an input and name their step width in provenance, and imports by pinned commit that stack as layers.', commits: ['f67c3f6fbbcae79996d486b3176af9a973d9fba6', '1419b76c8dbed9f49ab6f4d9e5033796553cf253'] },
          { text: 'Optimisations that change no reading: correctly rounded floats, the same natives on every platform, a step that bounds time, and more.', commits: ['fe6c7b3429b045fc84d68c23d5746e315f50cb98'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'isn json, and the README as a test suite',
        entries: [
          { text: 'isn json: one JSON request in, one reading with its provenance out. The one boundary VISN, the workbench, the editor and this site build on, documented in docs/json.md with every example checked. isn check now reports errors found while desugaring too.', commits: ['4fb1854556aedda7d5e3b02556d02e6d41c53d75'] },
          { text: 'Every program in the README is linked to the test that reads it; the README tests grow from 19 to 38 cases.', commits: ['2330bdaafc221cbff1a8ad61592caf6421378832'] },
          { text: 'A shorter opening, and a contents list that says what each section is for.', commits: ['a55acafdae715a4cb7dac02bd14a37d303ce1d73', '14493bea455860cfd59d9dc97ec9c747ed59ee9d'] },
        ],
      },
      {
        date: '2026-12-24', state: 'merged', title: 'The reference reader',
        entries: [
          { text: 'The reference lexer, parser, desugarer and reader in Rust: per-key provenance, free names kept as symbols, and compiler-style diagnostics. Tests reproduce the readings the README states.', commits: ['5c6150b50fd325b6ea9310a8fb7b3e8b98ee9f09'] },
          { text: 'The README restructured into the notation, the language and the proofs, with the grammar in isn.ebnf and paper proofs of the core rules.', commits: ['26f35919be036b74b67f99e997dbe26d0d0cbe28'] },
        ],
      },
      {
        date: '2026-10-05', state: 'merged', title: 'Primitive rules revised',
        entries: [
          { text: 'The primitive rules updated, and the limits of recursive loops stated.', commits: ['4f6a7224845d3b95cfb11115e387a79d98c47396'] },
        ],
      },
      {
        date: '2026-09-03', state: 'merged', title: 'The first draft',
        entries: [
          { text: 'The notation first published as a README.', commits: ['e9ca1e91c5f25d8042d07092b8ab4d8596a541d5', '691b22ca35fc0ea128d61cb4d445b2735ebee0dc', '682c2d3005acab5b363bc1f65d04fbdd83911b58'] },
        ],
      },
    ],
  },
  {
    repo: 'visn',
    name: 'VISN',
    what: 'Views written in ISN\'s own syntax.',
    releases: [
      {
        date: '2026-12-25', state: 'merged', title: 'Lanes and Orbit',
        entries: [
          { text: 'The built-in views Lanes and Orbit, and views spread over a program\'s streams: every stream is listed with its place, or with the reason it draws nothing. Documented in docs/scene.md and shown in the README.', commits: ['384c22431e2658dfeec882a1b3ce9b57161223d3', 'aaceb53b70a366c48e00a035170b859700f18c19', '68143d45ac75cec54ced36637e14c6b68297f89e'] },
          { text: 'Scope ends ordered by their exact values instead of rounded floats.', commits: ['859d62ace82bc7aaa50c3986b7b7e3fe7c234ef0'] },
          { text: 'A diagnostic names the free names inside a native call, not the native itself.', commits: ['9e856e1f972ec8462bb0075ddd4f7acf50efe412'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'The README, sizes and dimensions',
        entries: [
          { text: 'A README whose examples are checked against VISN, as docs/scene.md is.', commits: ['6f5a7d14a1802d1d2fb6ee746c2734396aca6384', '7b0df5fb556cf39f634d606e55d32c19b9f7f4fb'] },
          { text: 'A scene lists the dimensions its marks use; a mark missing a position is still drawn, and warned of with position-missing.', commits: ['5023ee42ccc01cc26a09f794ea1f470871451491'] },
          { text: 'size is defined in model units (a dot\'s diameter, a line\'s width, a text\'s height), and an absent size is drawn at the theme\'s size, labelled as not authored.', commits: ['f290126e965286a66c44b0be9960684fe8100891'] },
          { text: 'When a program rebinds dot, line or text, the diagnostic points at the binding.', commits: ['e76b73210f987f51de922e448853515882701009'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'Views become scenes',
        entries: [
          { text: 'The VISN vocabulary: marks dot, line and text, and keys x, y, z, x2, y2, z2, size, fill and text.', commits: ['70689047a9e851e05d642738f8c7666b9cd4c659'] },
          { text: 'A view is read at a coordinate into a scene of marks, each key with its value and the line that won it; fills follow one colour rule, sRGB blocks.', commits: ['1c282b6809ba834ae8560f1db2d120f71d659fc0'] },
          { text: 'visn scene: one JSON request in, one scene out, as isn json does.', commits: ['332c894d380aec05b34e3c8a9957a7fd14a5c7e4'] },
          { text: 'The scene format documented in docs/scene.md, with every example sent again by the tests; plus tests for unfinished reads, unbound views, text and approximate lists.', commits: ['841b547f09f26cb1b67fa024d5e1ce36957bfeb7', 'f7a99b3b05419fc673adb261095d5648ad48f572'] },
        ],
      },
      {
        date: '2026-12-24', state: 'merged', title: 'The repository opens',
        entries: [
          { text: 'MIT licence.', commits: ['e6717265694445feac3655a3bf4acf08e6144e24'] },
        ],
      },
    ],
  },
  {
    repo: 'isn-workbench',
    name: 'The workbench',
    what: 'An editor and inspector: Flutter over the Rust core.',
    releases: [
      {
        date: '2026-12-25', state: 'committed', title: 'A first runnable slice',
        entries: [
          { text: 'A written contract for editing a study and walking its trail, with source text kept verbatim.', commits: ['dbbfce306e3ae8ce071763ad2f84b9e865f066ee'] },
          { text: 'The first runnable workbench: a bundled study opens in Chrome, and scrubbing t reads the study and its Orbit view in a Web Worker while Flutter draws the dot. This prototype is on the public wb-fluid branch, not released or deployed. It uses an older core with implicit t.', commits: ['a46f5db4f30a765ff988451009733b4cc31903d4'] },
          { text: 'isn_bridge: the core\'s JSON boundary and VISN scenes over one C ABI, built as a native library and as WebAssembly, with tests for requests in docs/json.md.', commits: ['d2a38045f72979fed52ac73fd0f8cb1736335c8e', 'ac68d850a742024254d317d838ed6008051a2734'] },
          { text: 'isn_core: one Dart interface on the desktop and the web, reading off the UI thread. The latest request wins, so no stale answer arrives after a fresh one. Where the browser has JSPI, reads get a stack of their own.', commits: ['885b7ef05c96bcb2ce8f24680cedba309e2e4b0e', '0128ca1557ef00efa6613145659999ceb28f9153', 'b7f321aa3000ee8518ce40cebf9ff5ee87a74a88', '9b3e57c2d31d370dd316e061753f68f14bbdad30'] },
          { text: 'Browser depth and long-sum limits recorded for that older core, with commands and output in the branch README.', commits: ['1a9c4b04a074271a26bc87cb8f3083d97f0ed229', '06a3bb71c1ba6b7a1806c6f42d325e2a2c67d4bc', '669eeb2944c1405ab3208a3d78665f66300225f2'] },
          { text: 'CI configured for Linux, Windows and macOS, and Chrome under dart2js and dart2wasm.', commits: ['b537316ab90cb42e04520fffe615e06ea7c65788', '4095e46cfde757415e9e0d554a841f1ce4090b41'] },
        ],
      },
      {
        date: '2026-12-24', state: 'merged', title: 'The repository opens',
        entries: [
          { text: 'MIT licence.', commits: ['3e9653a086c71e07148f16c1162c9b8ec1b7e07c'] },
        ],
      },
    ],
  },
  {
    repo: 'vscode-isn',
    name: 'Editor support',
    what: 'The extension for Visual Studio Code.',
    releases: [
      {
        date: '2026-12-26', state: 'merged', title: 'Language-server integration',
        entries: [
          { text: 'The extension launches a configured local language server; features depend on its capabilities. Real-server protocol tests require an executable, and the separate VS Code extension-host test is optional.', commits: ['644a3a4450b282afacf5791a1152239d478e4cf2', 'bb9b66d5df2a3ff365ca9975e327ea78b3c68212'] },
        ],
      },
      {
        date: '2026-12-25', state: 'merged', title: 'Highlighting for ISN',
        entries: [
          { text: 'The isn language for .isn files: comments, bracket pairs, indentation, and a word pattern that keeps a name together with its tags.', commits: ['e016e5e81497b514149ac174ec63a1db70c9fcbf'] },
          { text: 'A TextMate grammar written from isn.ebnf and the reader\'s lexer, in both spellings, with scope assertions for every construct.', commits: ['e80ab3ba437eb586124b83f733234032969be83a'] },
          { text: 'ISN fences highlighted inside Markdown.', commits: ['7e1bef9c622ac9877b388e7f82c8e781c7b7d9eb'] },
          { text: 'Every program in the ISN README highlighted by the tests, with nothing marked invalid.', commits: ['a71ecc18f7f6b4e60d30dd5ec4c827c774dc45ca'] },
          { text: 'A README, a changelog, and a screenshot rendered from the grammar itself.', commits: ['dd3f5873b3caff1d5223f363d85e8de1a83e7db0', '5eee396a0c449538032024a1dab5502e028946a8'] },
        ],
      },
      {
        date: '2026-12-24', state: 'merged', title: 'The repository opens',
        entries: [
          { text: 'MIT licence.', commits: ['7e1f594565f2b8eb24d76a9fed99ebe35cf7b589'] },
        ],
      },
    ],
  },
  {
    repo: 'isn-website',
    name: 'isn-lang.org',
    what: 'This site.',
    releases: [
      {
        date: '2026-12-25', state: 'merged', title: 'Vision, support and changelog',
        entries: [
          { text: 'A vision and roadmap page, with items tiered as Now, Next or Horizon, support information and a changelog.', commits: ['16e359faff20ad034f5d26aa6cb3d2a16e9af631'] },
        ],
      },
      {
        date: '2026-12-25', state: 'deployed', deployedBy: SITE_DEPLOY, title: 'The editorial theme',
        entries: [
          { text: 'A new editorial design, with self-hosted Newsreader and Bodoni Moda subset at build time to keep every page under its weight budget.', commits: ['b7970533fa9dd54fe4322b4edeeff33bc59ac9af', 'd823975417fa1ba3b265633299c942ef512afb00'] },
        ],
      },
      {
        date: '2026-12-25', state: 'deployed', deployedBy: SITE_DEPLOY, title: 'VISN, editor support and the demonstrations',
        entries: [
          { text: 'The site follows umayl/isn at 2b5ff9b: VISN\'s vocabulary, visn scene and the scene format described as built, and the ball view read with its colours bound.', commits: ['dae9a66521629cd825f10207ad3a130d0b4e29d5', '0f357f81854e284da0225f9123dc92d2d1eb0d40', '1426e69f726db8bfefd8783de3b7806a264685d9'] },
          { text: 'Samples highlighted with the grammar from a pinned vscode-isn commit, and the editor grammar described as built.', commits: ['17bcc27956797cb813bb370f87a1d55e447d2e80', '3321e6ed6aba20c866954675d788711dc2ae2f97', 'a2b5be0a8a7180d608b597e932c585074cc21105'] },
        ],
      },
      {
        date: '2026-12-25', state: 'deployed', deployedBy: SITE_DEPLOY, title: 'A site that checks itself',
        entries: [
          { text: 'The build fails on any sample the reader disagrees with, any broken link into the specification or roadmap, and any page over 64 kB on a first visit.', commits: ['85366f8c85fb2554ba8962b52094c4f0d5f57ebb'] },
          { text: 'A smoke test serves the build as Cloudflare will and loads every page in a browser; every push is built and checked, and main deploys.', commits: ['c73f388aef4c738251509f163446c6f0261f3f9d', '7c83bb1e2df97f77bed272809fbd09662aa51ad6', 'e4ed4fb734b9bd3625f573ee765fc2e34a13553c'] },
        ],
      },
      {
        date: '2026-12-25', state: 'deployed', deployedBy: SITE_DEPLOY, title: 'The first pages',
        entries: [
          { text: 'Home, learn, ecosystem, workbench, VISN and a 404 page, claiming only what umayl/isn builds.', commits: ['c54ef6f575fec4ae52d4759b9859adbcba1b72bc'] },
          { text: 'Every sample read by the pinned reference reader; samples highlighted with the ISN grammar and set in a self-hosted notation face.', commits: ['bc919c539a0911cac848634ff7e4fdf8962de2db', '4b052ffd1a31208e6d0f97863669863506c62613', '5063d5d226bb269a183de63fcea939b293e89194', '5486ac8f1f5d65b44ff8560f97b80296bcb8e4e8'] },
        ],
      },
    ],
  },
];

// Every release of every project in one list, newest first. Unreleased work
// sorts above released work of the same day.
const RANK = { uncommitted: 0, committed: 1, merged: 2, deployed: 3 };

export function timeline() {
  return projects
    .flatMap((p) => p.releases.map((r, i) => ({ ...r, repo: p.repo, project: p.name, order: i })))
    .sort((a, b) => b.date.localeCompare(a.date) || RANK[a.state] - RANK[b.state] || a.order - b.order);
}
