// The workbench concept study (/study/). Every sheet marked `isn: true` is
// ISN: the build reads it with the pinned reader and stops on any error, and
// scripts/study-snippets.test.mjs runs `isn check` on each one. Readings shown
// on the page come only from those reads; nothing is computed in the browser.
import { examples } from './examples.mjs';

const ball = (r) => `// A ball dropped from 4.9 m. Position is an explicit input.
g: 9.8
r: ${r}

drop(positionₜ) {
    [0ₜ ⇒ 1ₜ] : 4.9 - g·position²/2,
    [1ₜ ⇒] : bounce(1ₜ, 4.9, positionₜ),
    [(1 + 1/(1 - r))ₜ ⇒] : 0,
}

bounce(startₜ, v, positionₜ) {
    [startₜ ⇒ startₜ + (2·v/g)ₜ] : v·(position - start) - g·(position - start)²/2,
    [startₜ + (2·v/g)ₜ ⇒] : bounce(startₜ + (2·v/g)ₜ, v·r, positionₜ),
}

// What a camera saw: nothing between 1.5 and 2.
seen(positionₜ) {
    [0ₜ ⇒ 1.5ₜ] : drop(positionₜ),
    [2ₜ ⇒] : drop(positionₜ),
}
`;

const slash = `// One sword swing, read from where it starts.
slash(startₜ, positionₜ) {
    [startₜ ⇒ startₜ + 0.13ₜ] : {
        phase: windup,
        angle: -45,
    },
    [startₜ + 0.13ₜ ⇒ startₜ + 0.23ₜ] : {
        phase: active_hitbox,
        angle: -45 + 1100·(position - start - 0.13),
        hitbox: on,
    },
    [startₜ + 0.23ₜ ⇒ startₜ + 0.42ₜ] : {
        phase: recovery,
        angle: 0,
    },
}
`;

const settings = `// Settings as one stream: each later layer wins key by key.
settings() {
    // defaults
    [⇒] : {
        theme: light,
        view: lanes,
        motion: smooth,
        editing: fork_first,
        dev_mode: off,
    },
    // a theme layer
    [⇒] : {
        theme: dark,
    },
    // this project
    [⇒] : {
        view: orbit,
    },
}
`;

// `status`: `example` is ordinary ISN read today; `concept` is ISN too, but
// shows how a planned workbench feature could be written.
export const sheets = {
  ball: { path: ['projects', 'falling_ball.isn'], source: ball('1/2'), status: 'example' },
  ballFork: { path: ['projects', 'falling_ball.isn'], source: ball('3/4'), status: 'example', forkOf: 'ball', forkLine: 3, forkLabel: 'r: 1/2 → r: 3/4' },
  slash: { path: ['projects', 'heavy_slash.isn'], source: slash, status: 'example' },
  settings: { path: ['workbench', 'settings.isn'], source: settings, status: 'concept', readOnly: true },
  site: { path: ['isn-lang.org', 'ball.isn'], source: examples.ball.source, status: 'example' },
};

// What the build reads. `grid` is [min, max, den]: every k/den in range.
// `label` is how a reading is named on the page; {t} is the coordinate.
const ballRows = [
  { name: 'drop', query: (t) => `drop((${t})_t)`, label: 'drop({t}ₜ)', execution: true },
  { name: 'seen', query: (t) => `seen((${t})_t)`, label: 'seen({t}ₜ)' },
];
export const series = {
  ball: { sheet: 'ball', grid: [0, 3.5, 40], rows: ballRows },
  ballFork: { sheet: 'ballFork', grid: [0, 3.5, 40], rows: ballRows },
  slash: { sheet: 'slash', grid: [0, 0.5, 200], rows: [
    { name: 'slash', query: (t) => `slash(0_t, (${t})_t)`, label: 'slash(0ₜ, {t}ₜ)' },
  ] },
  site: { sheet: 'site', grid: [-0.5, 4, 20], rows: [
    { name: 'ball', query: () => 'ball(0_t)', label: 'ball(0ₜ) at {t}' },
  ] },
  settings: { sheet: 'settings', grid: [0, 0, 1], rows: [
    { name: 'settings', query: () => 'settings', label: 'settings' },
  ] },
};

// Seven scenes. `built` says what exists today; `concept` what does not.
export const scenes = [
  {
    id: 'axis', series: 'ball', t: 2.25, view: 'lanes',
    title: 'Smooth motion and a sudden bounce, on one axis',
    body: 'Each value holds over a scope on the axis. Move along it: the reading names the line that supplied it, and the call that was running.',
    built: 'The sheet and every reading here come from the reference reader, including the inner bounce call and its scope.',
    concept: 'The workbench around them: the sheet, the view panel and the trail.',
  },
  {
    id: 'gaps', series: 'ball', t: 1.75, view: 'lanes', fork: true,
    title: 'Gaps stay visible; an edit forks the trail',
    body: '`seen` has no scope between 1.5 and 2, so it has no value there, and the view shows the hole instead of filling it. Try an edit: it becomes a fork in the trail, and the original stays one click away.',
    built: 'Gaps are part of the language: the reader answers “no value”. Both versions of the sheet are read by it.',
    concept: 'Forking and returning through a trail of your own actions.',
  },
  {
    id: 'views', series: 'ball', t: 2.25, view: 'orbit',
    title: 'One sheet, several views',
    body: 'A view changes how readings are drawn, not what they are. Here it is picked in the view picker; the sheet itself does not change.',
    built: 'Lanes and Orbit are both drawn from the same readings.',
    concept: 'A view catalog and per-trail view choices in the workbench.',
  },
  {
    id: 'previews', series: 'slash', t: 0.18, view: 'lanes', preview: 'rig',
    title: 'A package could add its own preview',
    body: 'A combat swing is three phases on one axis. A domain package could draw a preview, here a figure posed by the reader’s `angle` and `hitbox`, next to the reading it came from.',
    built: 'The sheet and its readings.',
    concept: 'Packages and package previews. The figure is a sketch, not a package.',
  },
  {
    id: 'cascade', series: 'settings', t: 0, view: 'lanes',
    title: 'The workbench could read its own settings',
    body: 'Defaults, a theme and a project become layers of one stream. Later layers win key by key, and each setting names the line that set it. Sheets like this would be read-only: editing one forks it into your project. With `dev_mode: on`, you could edit the workbench’s own sheets, with a compiled-in base layer to fall back to if an edit breaks it, and the trail to step back.',
    built: 'Later-wins-per-key and per-key provenance, as read here.',
    concept: 'A workbench configured by sheets like this one, read-only system sheets, `dev_mode` and the compiled-in base layer.',
  },
  {
    id: 'paid', panel: 'packages',
    title: 'Where it could be paid for',
    body: 'The reader and the language stay open. Money, if any, could come from what sits around them. These are possibilities; there is no store, no price and no account.',
    built: 'Nothing on this scene.',
    concept: 'Every item: paid packages, hosted registries, support.',
  },
  {
    id: 'site', series: 'site', t: 2, view: 'lanes', unfold: true,
    title: 'A diagram on the site could open in the workbench',
    body: 'This is the sheet from the home page, read the same way. The idea: open it, as it is, in the workbench, and keep going.',
    built: 'The home page diagram, built from the reader’s output when the site is built.',
    concept: 'Opening a site diagram in the workbench.',
  },
];

// The environment tree behind the path header: folders and the scene that
// opens each file. `scene: null` is listed but not openable in this study.
export const tree = [
  { folder: 'projects', files: [['falling_ball.isn', 0], ['heavy_slash.isn', 3]] },
  { folder: 'workbench', note: 'read-only · fork to edit', files: [['settings.isn', 4]] },
  { folder: 'packages', note: 'concept', files: [['(none installed)', 5]] },
  { folder: 'isn-lang.org', files: [['ball.isn', 6]] },
];

// Scene 6: a concept listing. It is not ISN and is not checked as ISN.
export const packages = [
  { name: 'Domain packages', what: 'Views, previews and starter sheets for one field, such as game combat or flight requirements.', could: 'free or paid' },
  { name: 'Hosted registry', what: 'A place to publish, version and share sheets and packages inside a team.', could: 'paid for teams' },
  { name: 'Verification profiles', what: 'Stricter checks and reports for work that needs an audit trail.', could: 'paid' },
  { name: 'Support', what: 'Help adopting ISN in an existing tool chain.', could: 'paid' },
];
