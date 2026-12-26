// The roadmap page of ISN (/roadmap/), as data for src/pages/roadmap.mjs.
// The page runs in the order of `chapters`: the three questions, the problem,
// the evidence, the status table (statusTable in status.mjs, the site's one
// copy of it), the workbench plan, the tiers Now / Next / Horizon, the use
// cases, the limits, the principles, and support.
//
// Three tiers, and nothing moves between them by wording alone:
//   now      demonstrably available today: every item names the ROADMAP.md
//            ticks (and the row of the status table) that back it, at the
//            revision in isn-rev.
//   next     planned work on ROADMAP.md, not ticked, not a promised delivery.
//            `progress` notes work that is committed but not merged or ticked.
//   horizon  aspiration. Every use case names the ISN properties (PROPERTIES)
//            it rests on, the roadmap work that is its first step, and what
//            is still unresolved (`unresolved`).
// No item claims a user, partner, funder, deployment, certification or
// measured result. Text may hold `code` spans, drawn in the notation face.

const ISN_REPO = 'https://github.com/umayl/isn';
// Keep named source sections as copy; GitHub links resolve to the repository overview.
export const roadmapAt = (_anchor) => ISN_REPO;
export const readmeAt = (_anchor) => ISN_REPO;

export const TIERS = {
  now: {
    label: 'Now',
    definition: 'Built and checked today. Each item is a ticked line of ROADMAP.md, and the roadmap ticks a line only when it is implemented and a test reproduces it, or, for a proof, when `lake build` checks it.',
  },
  next: {
    label: 'Next',
    definition: 'Planned work on the roadmap, not ticked yet. A plan, not a promised delivery date; some of it is under way.',
  },
  horizon: {
    label: 'Horizon',
    definition: 'Where ISN could go. Aspirational, and marked as such: each one rests on a property ISN has or is building, names the roadmap work that is its first step, and lists what is still unresolved before it could be real.',
  },
};

export const hero = {
  kicker: 'Roadmap',
  title: 'Every value, accounted for.',
  lede: 'ISN describes smooth and sudden change in one notation, and names the line behind every value. Explore what is built, what is planned, and the evidence behind it.',
};

export const mission = {
  title: 'The mission',
  statement: 'ISN exists to give change a notation of its own: one in which continuous motion and discrete events are the same construct, numbers stay exact unless a reading says otherwise, and every reading names the line that supplied it. It is built in the open, under the MIT licence, as a specification, a reference reader, a visual vocabulary and a workbench, with every rule held to a test and every claim held to a public roadmap. The aim is a notation precise enough for systems where a wrong value has consequences, and clear enough to teach with.',
};

// 01. The three questions, one per layer (moved from the home page).
// `page` is relative to the site's base; `anchor` is on this page.
export const questions = [
  { layer: 'ISN', question: 'What if continuous and discrete change could be expressed through the same notational structure?', link: { page: 'learn/', label: 'Learn the notation' } },
  { layer: 'VISN', question: 'What if that structure already contained nearly everything necessary to observe, inspect, and interact with the system it describes?', link: { page: 'visn/', label: 'What VISN adds' } },
  { layer: 'The workbench', question: 'What if visualization, verification, and interaction are not additional features of a language, but different queries over the same mathematical object?', link: { anchor: 'workbench', label: 'The workbench plan' } },
];

// 03. Evidence: the harder demonstrations (ROADMAP I.H, ticked), each with
// the tests in umayl/isn tests/demos.rs that run it.
const DEMOS = 'https://github.com/umayl/isn';
export const evidence = [
  {
    id: 'two-counters',
    title: 'A two-counter machine, built from streams',
    text: 'The construction of README VIII.I runs a machine that halts after 10 steps, and one that never halts: it matches a direct simulation for 100 steps, and a search for its halting step ends unfinished when the budget runs out, never with a wrong answer.',
    readme: { label: 'README VIII.I', anchor: 'viiii-two-counters' },
    files: [{ label: 'two_counters_halts.isn', href: DEMOS }, { label: 'two_counters_runs.isn', href: DEMOS }],
    tests: ['two_counters_halting_machine', 'two_counters_machine_that_runs'],
  },
  {
    id: 'collatz',
    title: 'Collatz, from every start up to 1000',
    text: 'The Collatz stream reaches 1 from every start from 1 to 1000; the longest, from 871, takes 178 steps. Beyond 1000 the answer is reported as unproven, not as true.',
    files: [{ label: 'collatz.isn', href: DEMOS }],
    tests: ['collatz_every_start_up_to_the_horizon_reaches_one'],
  },
  {
    id: 'fret',
    title: 'Requirement monitors, checked against NASA FRET',
    text: 'Monitors for the 13 requirements of the finite-state-machine case study published with NASA\'s open-source FRET tool agree with the past-time formulas FRET generates for them, checked in the three ways README V.H describes. A public case study, used openly; not a partnership.',
    readme: { label: 'README V.H', anchor: 'vh-requirement-monitors' },
    files: [{ label: 'fret_fsm.isn', href: DEMOS }],
    tests: ['fret_fsm_conditions_agree_with_fret', 'fret_fsm_timings_agree_with_fret', 'fret_fsm_monitors_agree_with_fret_on_every_short_trace'],
  },
];
export const evidenceTests = DEMOS;
export const evidenceBacking = { label: 'ROADMAP I.H, Harder demonstrations', anchor: 'ih-harder-demonstrations' };

// 05. The workbench plan (absorbs the old /workbench/ page).
export const workbench = {
  state: 'In development. A Flutter application for desktop and the web, over the Rust core. A local web prototype exists but is not yet published; its planned home is isn-lang.org/workbench.',
  plan: [
    'A timeline of the axis: scopes as bars, gaps hatched, and a scrubber for t.',
    'An inspector: the winning line for every key, linked to its source, and the dependency tree behind it.',
    'A panel of free inputs, bound by sliders or values.',
    'A VISN canvas that follows the scrubber, with edits on the canvas reflected in the source.',
    'A persistent trail of choices that can be revisited.',
  ],
  principle: 'The workbench is planned to add no meaning: everything it shows is a query over the same winners.',
  progress: 'An unpublished local prototype reads through the core and includes a source pane, Orbit view, inspector and revisitable trail. These are incomplete and still being integrated and verified.',
  spec: [{ label: 'README XI.C, The workbench', anchor: 'xic-the-workbench', doc: 'readme' }, { label: 'README VII.F, Queries', anchor: 'viif-queries', doc: 'readme' }, { label: 'ROADMAP IV', anchor: 'iv-workbench', doc: 'roadmap' }],
};

// The properties every Horizon item must rest on. `tier` says whether the
// property itself is built (now) or planned (next); `backing` is where.
export const PROPERTIES = {
  hybrid: {
    name: 'Hybrid by construction',
    text: 'A continuous span `[0ₜ ⇒ 5ₜ]` and a discrete instant `[3ₜ]` are one construct, with or without the arrow. Piecewise laws, events, state machines and running totals are all values placed on an axis.',
    tier: 'now',
    backing: [{ label: 'ROADMAP I.B, Read', href: roadmapAt('ib-read') }],
  },
  provenance: {
    name: 'Provenance',
    text: 'Where scopes overlap, the later line wins, key by key, and every reading names the line that supplied it.',
    tier: 'now',
    backing: [{ label: 'ROADMAP I.B: later wins, per key, with provenance', href: roadmapAt('ib-read') }],
  },
  layers: {
    name: 'Layers and overrides',
    text: 'A later declaration overrides an earlier one only where it covers, and only for the keys it names. Amendments, exceptions and scenarios stack instead of being edited in.',
    tier: 'now',
    backing: [{ label: 'README VIII.E, Layers', href: readmeAt('viiie-layers') }],
  },
  exact: {
    name: 'Exact arithmetic',
    text: 'Decimal literals are exact rationals, so `0.1 + 0.2` is 0.3 and an event at `[0.3ₜ]` is hit exactly. Full exact numerics, with infinities, approximate functions labelled as such and identical readings on every platform, are on the roadmap.',
    tier: 'next',
    backing: [{ label: 'ROADMAP I.G (tested) and I.B (planned)', href: roadmapAt('ib-read') }],
  },
  outcomes: {
    name: 'Honest outcomes',
    text: 'A read ends in one of six outcomes: a value, a gap, undefined, unknown coverage, an error, or unfinished. Nothing is filled in silently.',
    tier: 'now',
    backing: [{ label: 'ROADMAP I.B: six outcomes', href: roadmapAt('ib-read') }],
  },
  symbolic: {
    name: 'Free names',
    text: 'A name bound nowhere stays a symbol until something binds it, so a model can be read before every parameter is known. Units are such names: they multiply, cancel and convert.',
    tier: 'now',
    backing: [{ label: 'ROADMAP I.B: free names and units', href: roadmapAt('ib-read') }],
  },
  proofs: {
    name: 'Proved semantics',
    text: 'The rules a reading leans on (one winner, swapping, containment, layers, hints, termination, exact comparisons, two counters, static checks) are proved in README VIII. Local work not yet merged to the pinned public revision machine-checks each section in Lean 4 against a mathematical model of a reading. The Rust reader and parser are not verified. Some statements are checked only with limits, and four remain unchecked.',
    tier: 'next',
    pending: 'isn push',
    backing: [{ label: 'README VIII', href: readmeAt('viii-formal-proofs') }, { label: 'ROADMAP VI, Proofs', href: roadmapAt('vi-proofs') }],
  },
  views: {
    name: 'Views as queries',
    text: 'A VISN view is an ordinary ISN stream whose keys are visual (x, y, z, size, fill), so a picture is read, traced and checked by the same rules as the model it draws.',
    tier: 'now',
    backing: [{ label: 'ROADMAP III, VISN', href: roadmapAt('iii-visn') }],
  },
  boundary: {
    name: 'One open boundary',
    text: '`isn json` takes a program, a query and a coordinate, and returns the reading with its provenance as JSON, so any program that can run the reader can ask.',
    tier: 'now',
    backing: [{ label: 'ROADMAP I.F: isn json', href: roadmapAt('if-command-line') }],
  },
};

// 06. Now. `backing` quotes the ticked roadmap lines; `status` names the row
// of the status table (src/content/status.mjs) that says the same.
export const now = [
  {
    id: 'one-construct',
    title: 'One construct for both kinds of change',
    text: 'A span and an instant are the same construct, written with or without an arrow. The grammar is written in W3C EBNF, and a test holds the specification to the exact text of the grammar file.',
    status: 'ISN',
    backing: [
      { section: 'I.A', anchor: 'ia-parse', tick: 'Grammar in W3C EBNF: isn.ebnf' },
      { section: 'I.A', anchor: 'ia-parse', tick: 'A test that README section VII.B shows exactly the text of isn.ebnf' },
    ],
  },
  {
    id: 'provenance',
    title: 'Every reading names its line',
    text: 'Later wins, key by key, and the reader reports the line that supplied each value. Scopes clip their children, omitted ends run to infinity, and a nested stream reads at its parent\'s coordinate.',
    status: 'ISN',
    backing: [
      { section: 'I.B', anchor: 'ib-read', tick: 'Later wins, per key, with provenance for every value' },
      { section: 'I.B', anchor: 'ib-read', tick: 'Scopes, omitted ends and clipping by the parent' },
      { section: 'I.B', anchor: 'ib-read', tick: 'Nesting: children read at the parent\'s coordinate and clipped by its scope' },
      { section: 'I.D', anchor: 'id-queries', tick: 'read: value and winning line' },
    ],
  },
  {
    id: 'feedback',
    title: 'Streams that read streams, and themselves',
    text: 'Calls, anchors and shifted self-calls give feedback, recurrences and running totals. A cycle through two streams ends as unfinished under a step budget instead of hanging.',
    status: 'ISN',
    backing: [
      { section: 'I.B', anchor: 'ib-read', tick: 'Calls, anchors, shifted self-calls and streams passed by name' },
      { section: 'I.B', anchor: 'ib-read', tick: 'Same-coordinate self-reads see only the entries above (boost)' },
      { section: 'I.C', anchor: 'ic-check', tick: 'A cycle through two streams ... ends as unfinished under the step budget, not as an error' },
    ],
  },
  {
    id: 'outcomes',
    title: 'Six honest outcomes',
    text: 'Value, gap, undefined, unknown coverage, error, unfinished. A coordinate with no value says so, and arithmetic on a gap is an error that names the gap.',
    status: 'ISN',
    backing: [
      { section: 'I.B', anchor: 'ib-read', tick: 'Six outcomes, as in README VII.D' },
      { section: 'I.B', anchor: 'ib-read', tick: '`[undefinedₜ]` catches a coordinate with no value; `[⇒]` never does', note: '`[⇒]` denotes the enclosing span, not inherently infinity' },
      { section: 'I.B', anchor: 'ib-read', tick: 'A value that is only a read passes no value through; arithmetic on no value is an error naming the gap' },
    ],
  },
  {
    id: 'symbols',
    title: 'Free names and units, read symbolically',
    text: 'A model reads before its parameters are bound, and keeps the unbound ones as symbols. Units cancel in products and convert through bindings.',
    status: 'ISN',
    backing: [
      { section: 'I.B', anchor: 'ib-read', tick: 'Free names kept as symbols; partial binding' },
      { section: 'I.B', anchor: 'ib-read', tick: 'Units as free names: products cancel, bindings convert, unlike sums stay symbolic' },
    ],
  },
  {
    id: 'exact',
    title: '0.1 + 0.2 is exactly 0.3',
    text: 'Decimal literals read as exact rationals, so a point event at 0.3 is hit exactly where a floating-point sampler would step past it. The specification\'s arithmetic examples, precedence included, are tested.',
    status: 'ISN',
    backing: [
      { section: 'I.G', anchor: 'ig-the-readme-as-a-test-suite', tick: 'II: ... exact 0.1 + 0.2; operator precedence' },
    ],
  },
  {
    id: 'toolchain',
    title: 'A reader you can run',
    text: '`isn check` reports errors with their line and a fix where one exists. `isn json` answers a program, a query and a coordinate with a reading and its provenance.',
    status: 'ISN',
    backing: [
      { section: 'I.F', anchor: 'if-command-line', tick: 'isn check FILE for diagnostics' },
      { section: 'I.F', anchor: 'if-command-line', tick: 'JSON output for editors and the workbench: isn json' },
    ],
  },
  {
    id: 'spec-as-tests',
    title: 'A specification that cannot drift',
    text: 'Every reading in sections I, II, IV and V of the specification is a test. A program in the README that a test reads links to that test.',
    status: 'ISN',
    backing: [
      { section: 'I.G', anchor: 'ig-the-readme-as-a-test-suite', tick: 'I: the ball and its provenance column' },
      { section: 'I.G', anchor: 'ig-the-readme-as-a-test-suite', tick: 'II, IV and V: every reading, tested' },
    ],
  },
  {
    id: 'visn',
    title: 'Views written in the notation itself',
    text: 'VISN is a vocabulary, not a syntax: marks (dot, line, text) and keys x, y, z, x2, y2, z2, size, fill and text, enough for 3D. A view reads at a coordinate into a scene that any renderer can draw without knowing ISN. Families draw one mark per point of a list; paths inside values animate keys.',
    status: 'VISN',
    backing: [
      { section: 'III', anchor: 'iii-visn', tick: 'Keys mark (dot, line, text), x, y, z, x2, y2, z2, size, fill, text' },
      { section: 'III', anchor: 'iii-visn', tick: 'Views as ordinary ISN streams that read the model by calls' },
      { section: 'III', anchor: 'iii-visn', tick: 'Scenes at a coordinate, and families spread over a value input' },
      { section: 'III', anchor: 'iii-visn', tick: 'Paths inside values for animated properties' },
      { section: 'III', anchor: 'iii-visn', tick: 'A scene format the workbench can draw without knowing ISN' },
    ],
  },
  {
    id: 'editor',
    title: 'Highlighting wherever ISN is written',
    text: 'A TextMate grammar for both spellings, ASCII and Unicode, tested by 177 scope assertions and by highlighting every program in the specification. It colours the samples on this site.',
    status: 'Editor support',
    backing: [
      { section: 'V', anchor: 'v-editor-support', tick: 'isn.tmLanguage.json: a TextMate grammar for .isn' },
      { section: 'V', anchor: 'v-editor-support', tick: 'README code fences marked isn instead of text' },
    ],
  },
  {
    id: 'lean',
    title: 'The semantics, machine-checked in Lean',
    text: 'In local work not yet merged to the pinned public revision, all ten sections of README VIII (definitions, one winner, swapping neighbours, containment, layers, hints, termination, exact comparisons, two counters, static checks) are machine-checked in Lean 4 with Mathlib, one file per section, using only Lean\'s standard axioms. The proofs are about a mathematical model of a reading; the Rust reader and parser are not verified. "Every read finishes" is proved only for finite coordinates and finite starts. What each section leaves out is listed beside it.',
    status: 'ISN',
    pending: 'isn push',
    rev: '9433b68',
    backing: [
      { section: 'VI', anchor: 'vi-proofs', tick: 'A. Definitions; B. One winner; C. Swapping neighbours; D. Containment; E. Layers; F. Hints preserve readings' },
      { section: 'VI', anchor: 'vi-proofs', tick: 'G. Termination of shifted and same-coordinate self-reads, for finite starts and coordinates' },
      { section: 'VI', anchor: 'vi-proofs', tick: 'H. Comparisons are exact; I. Two counters: the simulation, and `probe` reads no value exactly when the machine halts' },
      { section: 'VI', anchor: 'vi-proofs', tick: 'J. Static checks are exact: the checks agree for every finite anchor, survive clipping, and are constant on at most 4n + 1 pieces' },
    ],
  },
];

// 06. Next: unticked ROADMAP.md work, grouped. `progress` is work that exists
// but is not published on main or not ticked; it is not counted as built.
export const next = [
  {
    id: 'diagnostics',
    title: 'Warnings, hints and profiles',
    text: 'Lines that never win, gaps, likely typos, unlike units. Hints offered only when the rewrite provably changes no reading. Profiles that only tighten: strict, requirements (where overlapping, conflicting outputs are errors) and flight (bounded look-back, every free name bound).',
    roadmap: [{ label: 'I.C Check', anchor: 'ic-check' }],
  },
  {
    id: 'queries',
    title: 'Queries over the whole axis',
    text: 'Upflow (what a reading depends on), downflow (what depends on a line), read span, inverse, coverage, and ever / never with three outcomes: proven never, found with its coordinate and provenance, or unproven over the range checked.',
    roadmap: [{ label: 'I.D Queries', anchor: 'id-queries' }],
  },
  {
    id: 'numerics',
    title: 'Exact numbers, everywhere',
    text: 'Exact rationals with plus and minus infinity throughout, meaningless results as errors, approximate natives labelled, and the same approximate readings on every platform from one correctly rounded library.',
    roadmap: [{ label: 'I.B Read', anchor: 'ib-read' }],
  },
  {
    id: 'solvers',
    title: 'Solvers written in ISN, and imports',
    text: 'A standard library written in ISN. Euler, midpoint, Newton and bisection as ordinary streams that take the rate law as an input; the step width is written by the caller and named in every reading\'s provenance. Imports by repository and pinned commit, stacked as layers.',
    roadmap: [{ label: 'I.E Standard library', anchor: 'ie-standard-library-written-in-isn' }, { label: 'I.I Libraries and solvers', anchor: 'ii-libraries-and-solvers' }],
  },
  {
    id: 'benchmarks',
    title: 'Benchmarks before any claim of speed',
    text: 'Read throughput, check time against the number of entries (to confirm O(n log n)), exact against floating point, and the same descriptions in established tools. Until these are published, ISN makes no claim about speed or scale.',
    roadmap: [{ label: 'II Benchmarks', anchor: 'ii-benchmarks' }],
  },
  {
    id: 'visn-next',
    title: 'Views you can drag',
    text: 'Edits on the drawing that flow back to the text. Built-in views Lanes and Orbit. Views made of coordinate transforms with known inverses, so dragging a mark writes back exactly. Six pictures from other fields, built without new syntax: a piano roll, a Gantt chart, a timing diagram, animation keyframes, a budget and a route profile.',
    roadmap: [{ label: 'III VISN', anchor: 'iii-visn' }],
    progress: 'Lanes and Orbit are committed in umayl/visn and not yet merged to its main branch on GitHub.',
  },
  {
    id: 'workbench',
    title: 'The workbench',
    text: 'A Flutter application for desktop and the web over the Rust core. Scrub any coordinate; click a value to see the line that won it; bind free inputs; keep a trail of every choice that can be walked back. Community views from any public GitHub repository tagged visn-view, pinned by commit. Usable by touch, by keyboard alone, and with the NVDA and VoiceOver screen readers.',
    roadmap: [{ label: 'IV Workbench', anchor: 'iv-workbench' }],
    progress: 'An unpublished local prototype includes source editing, an Orbit view, inspection and a revisitable trail; integration and verification are still in progress.',
  },
  {
    id: 'lsp',
    title: 'A language server from the core',
    text: 'Semantic tokens, hovers and go-to-definition in the core\'s JSON boundary, then `isn lsp`, a thin translation of the Language Server Protocol, so VS Code, Neovim, Zed and Helix show exactly what `isn check` prints.',
    roadmap: [{ label: 'V Editor support', anchor: 'v-editor-support' }],
  },
  {
    id: 'lean-gaps',
    title: 'The rest of the proofs',
    text: 'Four statements of README VIII are not machine-checked yet: equal readings in any order for scopes disjoint only within the parent (checked so far for winners, and for scopes disjoint outright), the memo bound on distinct self-reads, the undecidability of two-counter halting (Minsky, 1967, cited and not mechanised), and the sort and sweep of the static checks with their O(n log n) bound.',
    roadmap: [{ label: 'VI Proofs', anchor: 'vi-proofs' }],
    pending: 'isn push',
  },
];

// 06 / 07. Horizon tier, rendered as the use cases. `faces` describes the kind of problem, never a named user.
export const horizon = [
  {
    id: 'missions',
    domain: 'Mission timelines and spacecraft modes',
    title: 'A mission written as one timeline.',
    faces: 'The kind of problem flight software faces: long, continuous phases punctuated by events that must win their instant (separation, ignition, touchdown), mode logic layered over nominal plans, and a review that has to say exactly which rule was in force at every moment.',
    how: 'Phases are spans, events are points, contingencies are later lines that win only where they cover. The read span query, planned, is already specified against the README\'s model of the Mars Polar Lander touchdown failure, and the flight profile bounds look-back and requires every free name to be bound.',
    properties: ['hybrid', 'provenance', 'layers', 'outcomes'],
    firstStep: [{ label: 'I.D Queries', anchor: 'id-queries' }, { label: 'I.C profiles', anchor: 'ic-check' }],
  },
  {
    id: 'autonomy',
    domain: 'Robotics and autonomous vehicles',
    title: 'Hybrid control, without the seam.',
    faces: 'Cyber-physical systems are hybrid at their core: continuous dynamics governed by discrete decisions. The seam between the differential equation and the state machine is where the hardest bugs live.',
    how: 'In ISN there is no seam: a mode switch is a point, a control law is a span, and a state machine is values placed on an axis. Solvers are ordinary streams whose step width appears in every reading\'s provenance, so an approximation is never mistaken for an answer.',
    properties: ['hybrid', 'provenance', 'exact', 'outcomes'],
    firstStep: [{ label: 'I.I Libraries and solvers', anchor: 'ii-libraries-and-solvers' }],
  },
  {
    id: 'twins',
    domain: 'Digital twins and versioned simulation',
    title: 'A twin you can scrub, question and rewind.',
    faces: 'A digital twin is only as trustworthy as the trail from its outputs back to its assumptions, and simulations drift apart from the versions that produced them.',
    how: 'The planned workbench would scrub any coordinate, answer why with the winning line, and keep every choice in a trail that can be walked back. Imports and community views are planned to be pinned by commit, so a shared study would read the same tomorrow as it does today.',
    properties: ['views', 'provenance', 'boundary', 'layers'],
    firstStep: [{ label: 'IV Workbench', anchor: 'iv-workbench' }],
  },
  {
    id: 'grids',
    domain: 'Power grids and energy scheduling',
    title: 'Schedules that stack, and settle exactly.',
    faces: 'The kind of problem grid operators and energy schedulers face: base tariffs, demand-response events, maintenance windows and emergency overrides, all overlapping in time, all needing an auditable answer to what applied at 14:05.',
    how: 'Each schedule is a layer; an override wins only its own window and only the keys it names, a property proved in README VIII.E and machine-checked in local, unmerged Lean work against its model. Exact rationals make every settlement reproducible to the last digit. The planned static checks find conflicts from scope endpoints alone.',
    properties: ['layers', 'exact', 'provenance', 'proofs'],
    firstStep: [{ label: 'I.C Check', anchor: 'ic-check' }, { label: 'II Benchmarks', anchor: 'ii-benchmarks' }],
  },
  {
    id: 'climate',
    domain: 'Climate and earth-system scenarios',
    title: 'Every scenario, traceable to its assumption.',
    faces: 'Scenario timelines stack policies, emissions pathways and interventions over a baseline, and the question that matters most is which assumption produced a given number.',
    how: 'A scenario is a set of later lines over a shared baseline. Provenance names the assumption behind every reading; free names keep unknown parameters symbolic until they are bound, and the binding is recorded on the trail.',
    properties: ['layers', 'provenance', 'symbolic', 'views'],
    firstStep: [{ label: 'I.I imports as layers', anchor: 'ii-libraries-and-solvers' }],
  },
  {
    id: 'medical',
    domain: 'Medical protocols and dosing schedules',
    title: 'A protocol whose every dose has a reason.',
    faces: 'The kind of problem clinical protocols face: standing schedules, conditional adjustments and one-off doses that overlap, where a silent conflict is dangerous and every action must be justified.',
    how: 'Doses are points, regimens are spans, adjustments are later lines. The README\'s patient example already reads a parameterised condition exactly. The planned requirements profile turns overlapping, conflicting outputs into errors instead of settling them silently. (A direction for research and tooling, not a medical device.)',
    properties: ['hybrid', 'provenance', 'symbolic', 'outcomes'],
    firstStep: [{ label: 'I.C profiles', anchor: 'ic-check' }],
  },
  {
    id: 'finance',
    domain: 'Finance: rate schedules and contracts',
    title: 'Contracts as streams, clauses as provenance.',
    faces: 'Rate schedules, step-ups, amendments and one-day events, where a rounding error compounds and every figure must point back to its clause.',
    how: 'An amendment is a later line that wins only where it covers. Exact rationals mean 0.1 + 0.2 is 0.3, every time, on every machine. Every amount names the clause that supplied it.',
    properties: ['exact', 'layers', 'provenance'],
    firstStep: [{ label: 'I.B exact numerics', anchor: 'ib-read' }],
  },
  {
    id: 'media',
    domain: 'Music, animation and game timelines',
    title: 'One notation for the score, the keyframe and the cue.',
    faces: 'Piano rolls, keyframe editors, cue sheets and game event timelines are the same idea, held in incompatible tools.',
    how: 'VISN paths animate any key, including z for 3D, and views are written in the notation they draw. The roadmap commits to building a piano roll, animation keyframes and a timing diagram from one built-in view without new syntax, and treats failure as refuting the design.',
    properties: ['views', 'hybrid', 'exact'],
    firstStep: [{ label: 'III six pictures', anchor: 'iii-visn' }],
  },
  {
    id: 'reproducibility',
    domain: 'Scientific reproducibility',
    title: 'The paper is the program.',
    faces: 'A model in a paper is a description; the code that produced its figures is somewhere else, and the two drift.',
    how: 'ISN\'s own specification is already the pattern: every tested reading in the README links to the test that reproduces it. A paper written this way carries its model as an executable artifact, with exact readings, solvers named in provenance, and imports pinned by commit.',
    properties: ['provenance', 'exact', 'boundary', 'outcomes'],
    firstStep: [{ label: 'I.G the README as a test suite', anchor: 'ig-the-readme-as-a-test-suite' }],
  },
  {
    id: 'education',
    domain: 'Education: scrubbable mathematics',
    title: 'Calculus you can drag.',
    faces: 'ISN began in a calculus class, with a sense that the reasoning was sound and the way it was conveyed was not.',
    how: 'A piecewise function, an event and a running total become one object a student can scrub, question and redraw. The instruments on this site are a first, fixed piece of that idea; the workbench makes it live.',
    properties: ['hybrid', 'views', 'exact'],
    firstStep: [{ label: 'IV Workbench', anchor: 'iv-workbench' }],
  },
  {
    id: 'assurance',
    domain: 'Verification and certification evidence',
    title: 'Traceability as a by-product, not a deliverable.',
    faces: 'Safety standards in the spirit of DO-178C and ISO 26262 ask for traceability from requirement to behaviour, and evidence that the tools mean what they say. Producing it is often most of the cost.',
    how: 'Provenance already ties each value to its line. Requirement monitors are ordinary streams, and the FRET case study shows they can match an established tool\'s formulas. Local, unmerged work machine-checks the core properties of the semantics in Lean 4 (scope: the mathematical model of a reading, not the Rust reader). Next come the remaining proof gaps and ever / never queries with an honest unproven outcome. This is a research direction; ISN is not qualified or certified under any standard.',
    properties: ['provenance', 'proofs', 'outcomes', 'layers'],
    firstStep: [{ label: 'VI Proofs', anchor: 'vi-proofs' }, { label: 'I.D ever / never', anchor: 'id-queries' }],
  },
  {
    id: 'agents',
    domain: 'AI agents that reason over time',
    title: 'Answers that cite their line.',
    faces: 'Language models are fluent about timelines and unreliable about them, and their reasoning is hard to audit.',
    how: 'An agent can write ISN and ask the reader instead of guessing: `isn json` returns an exact reading and the line that supplied it, and an unfinished or undefined read says so. The explanation is not generated; it is the provenance.',
    properties: ['boundary', 'provenance', 'exact', 'outcomes'],
    firstStep: [{ label: 'I.D Queries', anchor: 'id-queries' }],
  },
];

// What is still unresolved before each Horizon item could be real: unbuilt
// roadmap work, limits from README X, and anything outside ISN altogether.
const UNRESOLVED = {
  missions: [
    'The read span query and the flight profile are specified, not built (ROADMAP I.D, I.C).',
    'No benchmark yet shows how long a timeline the reader handles (ROADMAP II).',
    'ISN is not qualified for use in flight software, and no such qualification is under way.',
  ],
  autonomy: [
    'Solvers in the standard library and exact numerics throughout are planned (ROADMAP I.I, I.B).',
    'A stream describes one behaviour per binding; reasoning over every possible behaviour, as reachability analysis does, is out of scope (README X).',
    'ISN does no I/O: running against live sensors needs a host around the reader.',
  ],
  twins: [
    'The workbench is incomplete and its local prototype is unpublished (ROADMAP IV).',
    'Imports pinned by commit are planned (ROADMAP I.I).',
    'ISN does no I/O: feeding a twin live data needs a host, and none exists.',
  ],
  grids: [
    'Static checks for conflicts from scope endpoints are planned, not built (ROADMAP I.C, I.H).',
    'Grid-sized models need the benchmarks of ROADMAP II before any claim of scale.',
  ],
  climate: [
    'One axis only: several progressions need value inputs, with no second subscript (README X).',
    'Rate laws without a closed form are approximated, and the step width is the modeller\'s choice (README X).',
    'Imports as layers are planned (ROADMAP I.I); scale is unmeasured (ROADMAP II).',
  ],
  medical: [
    'The requirements profile is planned, not built (ROADMAP I.C).',
    'Units are symbols with no dimension types, and m for metre collides with m for mass (README X).',
    'No clinical validation exists or is claimed.',
  ],
  finance: [
    'Exact rationals with infinities throughout, and exact floor and snap, are planned (ROADMAP I.B, I.I).',
    'A standard library is planned (ROADMAP I.E).',
  ],
  media: [
    'Lanes, edits flowing back and the six pictures are not built (ROADMAP III).',
    'Scenes carry z, but no renderer draws 3D yet.',
  ],
  reproducibility: [
    'README sections III, VI, VII and VIII are not yet fully tests (ROADMAP I.G).',
    'The same approximate readings on every platform, and pinned imports, are planned (ROADMAP I.B, I.I).',
  ],
  education: [
    'The workbench is incomplete and its local prototype is unpublished (ROADMAP IV).',
    'Readability is unmeasured: the claim that placement reads faster than conditional logic has not been tested (README X).',
  ],
  assurance: [
    'The Lean proofs cover the mathematical model, not the Rust reader or parser, and four statements of README VIII remain unchecked (ROADMAP VI).',
    'ever / never and the requirements profile are planned (ROADMAP I.D, I.C).',
    'Using ISN as certification evidence would need tool qualification, which does not exist.',
  ],
  agents: [
    'The queries and isn read / isn query are planned (ROADMAP I.D, I.F).',
    'A budget that bounds time, not only steps, is planned (ROADMAP I.B).',
  ],
};
for (const h of horizon) h.unresolved = UNRESOLVED[h.id];

// 07. Use cases, then scale. Rungs marked now are built; the rest are aspiration. No claim of
// performance or size until ROADMAP II publishes measurements.
export const scale = {
  title: 'From a falling ball to a planet.',
  lede: 'The same two questions at every size: where does a value hold, and which declaration wins?',
  rungs: [
    { size: 'A ball', text: 'The first stream in the specification: a fall, an impact, a rest. Read and tested today.', tier: 'now' },
    { size: 'A machine', text: 'A two-counter machine and a set of requirement monitors, both written as streams and run today.', tier: 'now' },
    { size: 'A vehicle', text: 'Control laws, modes and fault responses in one text, with solvers named in provenance.', tier: 'horizon' },
    { size: 'A fleet', text: 'Families such as `star(k)` already spread one stream over a list. A fleet is the same idea at size.', tier: 'horizon' },
    { size: 'A grid', text: 'Schedules, overrides and settlements stacked as layers, and checked for conflicts before they run.', tier: 'horizon' },
    { size: 'A planet', text: 'Earth-system scenarios as layers over a shared baseline, every number traceable to its assumption.', tier: 'horizon' },
  ],
  caveat: 'ISN has not been measured. Benchmarks are on the roadmap, and until they are published no claim is made about speed or the size of model it can read.',
};

// 02. The problem.
export const problem = [
  'Mathematics reaches for limits and calculus to describe the smooth; computing approximates it in discrete steps and handles the jumps in code. Systems that are both (vehicles, grids, devices, missions) are often described twice, in two notations, and keeping the two in step is left to whoever writes them.',
  'ISN removes the seam. A span and an instant are one construct; an event is a later line that wins its instant; a state machine, a piecewise law and a running total are all values placed on an axis. And because the later line wins, the reader can always say which line it was.',
];

// 08. The limits, paraphrasing README X (Known limitations), one per bullet
// there except the Zeno one, which needs README VIII.G to explain.
export const limits = [
  'Rate laws without a closed form are approximated piece by piece, and someone has to choose the width of the pieces.',
  'Same-instant feedback is rejected: algebraic loops are errors, and solving them belongs in a library.',
  'Look-back can be expensive: a cold read far along the axis may walk back to its base.',
  'Overlapping requirements are settled by order, which can hide a disagreement. The planned requirements profile makes that an error.',
  'One behaviour, not a set: a stream describes one behaviour per binding of its inputs, so reasoning over every possible behaviour is out of scope.',
  'One axis. Several progressions are written as streams with value inputs; there is no second subscript.',
  'Whether a stream ever reaches a gap is undecidable. The planned ever / never query checks up to a horizon and says so.',
  'Units are only symbols: there are no dimension types, and `m` for metre collides with `m` for mass.',
  'Readability is unmeasured. The claim that placement reads faster than conditional logic has not been tested.',
  'Errors only, so far: warnings, hints, info and the queries are specified, not built.',
];
export const limitsSource = { label: 'README X, Known limitations', anchor: 'x-known-limitations' };

// 09. Principles: rules the project holds itself to, each visible in the
// specification, the code or the roadmap.
export const principles = [
  { title: 'Two questions', text: 'Where does a value hold, and which declaration wins? Events, state machines, piecewise laws and running totals are all built from those two.' },
  { title: 'A vocabulary, not syntax', text: 'VISN adds ten keys, three marks and one colour rule, and no syntax. A view is a stream, read and checked like any other.' },
  { title: 'Composition over features', text: 'The workbench is planned to add no meaning. Visualisation, inspection and verification are different queries over the same object.' },
  { title: 'Every value has an author', text: 'Provenance is not a debugging aid bolted on later. It is how a reading is defined.' },
  { title: 'Exact by default, approximate by label', text: 'Decimal literals read as exact rationals today. The roadmap extends that to every number, and has approximate results say which solver and step width made them.' },
  { title: 'Proved, then tested', text: 'The core rules are proved in the specification; local, unmerged work machine-checks them in Lean 4 against its model. The roadmap ticks an item only when a test reproduces it or lake build checks it.' },
  { title: 'Open by construction', text: 'MIT licensed. Views and imports are planned to be named by GitHub owner, repository and commit, so there is no central namespace to lock anyone in.' },
];

// 10. Support. `sponsorUrl` stays null until a GitHub Sponsors or Open
// Collective page exists; the page renders nothing for it while it is null.
// `contact` is the one address on the site, used only in this chapter.
export const support = {
  id: 'support',
  sponsorUrl: null,
  why: [
    'ISN is designed and written by one person, Oladapo Oyelaja, in public and under the MIT licence. Every commit in its repositories so far is by that one author. There is no company behind it and no funding today.',
    'Support funds the work this page lays out: the Next items on the roadmap (the workbench, views you can drag, the language server, the remaining proofs, benchmarks) and the research toward the Horizon use cases. It buys time to build, test and publish that work in the open, under the same rule that nothing is ticked until a test reproduces it.',
  ],
  contact: {
    label: 'Get in touch',
    text: 'For grants and funding, research collaboration or any research inquiry, write directly.',
    email: 'oladapo.oye@proton.me',
    subjectPrefix: 'ISN \u2014 ',
    topics: ['Grants & funding', 'Research collaboration', 'Research inquiries'],
  },
  ways: [
    { title: 'Star or watch the repository', text: 'Stars and watchers are public, and show anyone reviewing the project that people follow it.', href: 'https://github.com/umayl/isn', label: 'github.com/umayl/isn' },
    { title: 'Try the reader and file issues', text: 'Install it with cargo, run the examples, and report anything that reads wrong or reads unclearly.', href: 'https://github.com/umayl/isn/issues', label: 'Open an issue' },
    { title: 'Contribute', text: 'The roadmap lists every open task and the test that closes it.', href: ISN_REPO, label: 'Read the roadmap' },
    { title: 'Cite the work', text: 'If ISN informs your research, cite it as: Oladapo Oyelaja, ISN: Interval-Scoped Notation, github.com/umayl/isn.', href: 'https://github.com/umayl/isn', label: 'The repository' },
    { title: 'Reach out on GitHub', text: 'For grants, research collaboration or sponsorship, through the author\'s profile or an issue.', href: 'https://github.com/umayl', label: 'github.com/umayl' },
  ],
  footerLine: { text: 'ISN is independent and unfunded. Support the work.', page: 'roadmap/', anchor: 'support' },
};

// A mailto link for one topic, with the subject filled in.
export const mailto = (topic) => `mailto:${support.contact.email}?subject=${encodeURIComponent(support.contact.subjectPrefix + topic)}`;

// The page, in order. `render` names the data each chapter draws.
export const chapters = [
  { id: 'questions', number: '01', kicker: 'Three questions', title: 'One structure, three layers.', lede: 'ISN, VISN and the workbench each answer one question about the same object.', render: 'questions' },
  { id: 'problem', number: '02', kicker: 'The problem', title: 'The world is hybrid. Our notations are not.', lede: 'Thermostats click, rockets stage, hearts beat, markets open. Change is smooth and sudden at once, and the tools we describe it with take one side.', render: 'problem' },
  { id: 'evidence', number: '03', kicker: 'Evidence', title: 'Hard problems, already run.', lede: 'Three demonstrations, each reproduced by named tests in the reader\'s test suite.', render: 'evidence' },
  { id: 'status', number: '04', kicker: 'Status', title: 'What is built today.', lede: 'Each row follows the roadmap, which ticks an item only when a test reproduces it.', render: 'statusTable' },
  { id: 'workbench', number: '05', kicker: 'The workbench', title: 'Visualization, verification, interaction: one object.', lede: 'In development, with an unpublished local prototype. It is where ISN and VISN compose.', render: 'workbench' },
  { id: 'tiers', number: '06', kicker: 'Now, Next, Horizon', title: 'Built, planned, imagined.', lede: 'Three project-status categories, distinguished by what is built—not ISN time operators.', body: ['The brackets are a visual shorthand: `[a ⇒ b]` marks a closed span, `[a ⇒]` a start whose end is inherited from its parent, and `[⇒]` the whole parent span. These are schematic shapes, not complete executable ISN entries; an entry also needs `: value`. Here they label project status only: Now is built and tested, Next is planned but not ticked, and Horizon is aspirational. `[⇒]` means the enclosing span, not inherently infinity.'], render: ['now', 'next'] },
  { id: 'use-cases', number: '07', kicker: 'Use cases', title: 'Where it could reach.', lede: 'Twelve directions, all Horizon: each rests on a property ISN has or is building, and names what is unresolved.', render: ['horizon', 'scale'] },
  { id: 'limits', number: '08', kicker: 'The honest part', title: 'What stands in the way.', lede: 'From the specification\'s own list of known limitations. Ambition is easier to trust when it names its limits.', render: 'limits' },
  { id: 'principles', number: '09', kicker: 'Principles', title: 'Why this will last.', lede: 'Seven rules the project holds itself to, each visible in the specification, the code or the roadmap.', render: 'principles' },
  { id: 'support', number: '10', kicker: 'Support', title: 'Back the work.', lede: 'Support goes to the work on the roadmap, and toward the horizon beyond it.', render: 'support' },
];


export const coda = {
  title: 'Built in the open.',
  text: 'The specification, the reader, VISN, the editor grammar and this site are MIT licensed and public.',
};
