// Every ISN sample on the site. The build sends each one to the reference
// reader and fails if a valid sample has an error, if an error sample does not
// fail the way it says, or if a reading shown here differs from the reader's.
// Sources are adapted from the README (isn-lang/isn) and its tests/readme.rs;
// `readme` names the section each comes from, and the build checks it exists.

const ball = `ball(xₜ) {
    [xₜ ⇒ xₜ + 2ₜ] : {
        velocity: falling,
    },
    [xₜ + 2ₜ ⇒] : {
        velocity: speed,
        mass: empty,
    },
    [xₜ + 2ₜ] : {
        velocity: stopped,
    },
}
`;

const signal = `signal() {
    [⇒] : 0,
    [0ₜ ⇒ 5ₜ] : 1,
    [3ₜ] : 2,
}
`;

export const examples = {
  ball: {
    file: 'ball.isn', source: ball, stream: 'ball', query: 'ball(0_t)', shown: 'ball(0ₜ)',
    axis: { min: -1, max: 5, den: 40 }, start: '2', readme: 'i-a-first-stream', instants: { 2: 'impact' },
    readings: [
      { at: '-1', display: 'no value' },
      { at: '0', display: '{ velocity: falling }', lines: { velocity: 3 } },
      { at: '1', display: '{ velocity: falling }', lines: { velocity: 3 } },
      { at: '1.99', display: '{ velocity: falling }' },
      { at: '2', display: '{ velocity: stopped, mass: empty }', lines: { velocity: 10, mass: 7 } },
      { at: '2.01', display: '{ velocity: speed, mass: empty }' },
      { at: '3', display: '{ velocity: speed, mass: empty }', lines: { velocity: 6, mass: 7 } },
      { at: '100', display: '{ velocity: speed, mass: empty }' },
    ],
  },
  signal: {
    file: 'signal.isn', source: signal, stream: 'signal', query: 'signal', shown: 'signal',
    axis: { min: -2, max: 7, den: 4 }, start: '3', readme: 'iib-streams-and-scopes', instants: { 3: 'the point scope' },
    readings: [
      { at: '-2', display: '0', lines: { _: 2 } },
      { at: '-1', display: '0', lines: { _: 2 } },
      { at: '0', display: '1', lines: { _: 3 } },
      { at: '2.5', display: '1' },
      { at: '3', display: '2', lines: { _: 4 } },
      { at: '5', display: '1' },
      { at: '5.01', display: '0' },
      { at: '6', display: '0' },
    ],
  },
  signalAscii: {
    file: 'signal.isn', source: signal.replaceAll('⇒', '=>').replaceAll('ₜ', '_t'), stream: 'signal', query: 'signal', shown: 'signal',
    sameAs: 'signal', readme: 'viia-from-notation-to-language',
  },
  perKey: {
    file: 's.isn', stream: 's', query: 's', shown: 's',
    source: `s() {
    [0ₜ ⇒ 2ₜ] : {
        velocity: falling,
        mass: full,
    },
    [1ₜ ⇒] : {
        velocity: speed,
    },
}
`,
    axis: { min: -0.5, max: 3.5, den: 4 }, start: '1.5', readme: 'iic-later-wins-per-key',
    readings: [
      { at: '0.5', display: '{ velocity: falling, mass: full }', lines: { velocity: 3, mass: 4 } },
      { at: '1.5', display: '{ velocity: speed, mass: full }', lines: { velocity: 7, mass: 4 } },
      { at: '3', display: '{ velocity: speed }', lines: { velocity: 7 } },
    ],
  },
  sensor: {
    file: 'sensor.isn', stream: 'sensor', query: 'sensor(3.5_t)', queryAt: (at) => `sensor((${at})_t)`, shown: 'sensor',
    source: `sensor(timeₜ) {
    [⇒] : 20 + 2·time,
    [3ₜ ⇒ 4ₜ] : undefined,
}
`,
    axis: { min: 0, max: 6, den: 4 }, start: '3.5', readme: 'iid-gaps-undefined-and-the-terminal-sink',
    readings: [
      { at: '2', display: '24', lines: { _: 2 } },
      { at: '3', display: 'undefined', lines: { _: 3 } },
      { at: '5', display: '30', lines: { _: 2 } },
    ],
  },
  light: {
    file: 'light.isn', stream: 'light', query: 'light(0_t)', shown: 'light(0ₜ)', splitByValue: true,
    source: `light(xₜ) {
    [xₜ ⇒ xₜ + 30ₜ] : green,
    [xₜ + 30ₜ ⇒ xₜ + 35ₜ] : yellow,
    [xₜ + 35ₜ ⇒ xₜ + 60ₜ] : red,
    [xₜ + 60ₜ ⇒] : light(xₜ + 60ₜ),
}
`,
    axis: { min: 0, max: 125, den: 2 }, start: '31', readme: 'iiic-cycles',
    readings: [
      { at: '0', display: 'green' },
      { at: '31', display: 'yellow' },
      { at: '59', display: 'red' },
      { at: '60', display: 'green', lines: { _: 5 } },
      { at: '1000', display: 'red' },
    ],
  },
  drop: {
    file: 'drop.isn', query: 'drop(0_t)', queryAt: (at) => `drop((${at})_t)`, shown: 'drop', readme: 'iiid5-accumulation',
    source: `g: 9.8

drop(timeₜ) {
    [0ₜ ⇒ 1ₜ] : 4.9 - g·time²/2,
    [1ₜ ⇒] : bounce(1ₜ, 4.9, timeₜ),
    [3ₜ ⇒] : 0,
}

bounce(startₜ, v, timeₜ) {
    [startₜ ⇒ startₜ + (2·v/g)ₜ] : v·(time - start) - g·(time - start)²/2,
    [startₜ + (2·v/g)ₜ ⇒] : bounce(startₜ + (2·v/g)ₜ, v/2, timeₜ),
}
`,
    readings: [
      { at: '0.5', display: '3.675', key: '147/40', note: 'the drop' },
      { at: '1.5', display: '1.225', key: '49/40', note: 'bounce 1' },
      { at: '2.25', display: '0.30625', key: '49/160', note: 'bounce 2' },
      { at: '2.999', display: '8967/81920000000', key: '8967/81920000000', note: 'bounce 11' },
      { at: '3', display: '0', key: '0', note: 'the rest scope' },
    ],
  },
  patient: {
    file: 'patient.isn', query: 'patient(r_t)', shown: 'patient(rₜ)', readme: 'iv-free-names-and-units',
    source: `patient(rₜ) {
    [⇒] : well,
    [3ₜ ⇒ rₜ] : sick,
}
`,
    readings: [{ at: '100', display: 'well if r < 100; sick if r >= 100' }],
  },
  units: {
    file: 'units.isn', readme: 'iv-free-names-and-units',
    source: `lbf: 4.448222·N
`,
    readings: [
      { query: '(3·m/s)·(2·s)', at: '0', display: '6*m' },
      { query: '3·m + 2·s', at: '0', display: '3*m + 2*s' },
      { query: '10·lbf·s + 5·N·s', at: '0', display: '49.48222*N*s' },
    ],
  },
  ballView: {
    file: 'ball_view.isn', stream: 'ball_view', query: 'ball_view(0_t, 2_t)', queryAt: (at) => `ball_view(0_t, (${at})_t)`, shown: 'ball_view',
    source: `mint: { r: 0.6, g: 1, b: 0.8 }
red: { r: 1, g: 0, b: 0 }

ball_view(xₜ, timeₜ) {
    [⇒] : {
        mark: dot,
        y: height(timeₜ),
        fill: mint,
    },
    [xₜ + 2ₜ] : {
        fill: red,
    },
}
`,
    axis: { min: 0, max: 4, den: 4 }, start: '2', readme: 'xib-visn', instants: { 2: 'impact' },
    readings: [
      { at: '1', display: '{ mark: dot, y: height(1), fill: { r: 0.6, g: 1, b: 0.8 } }', lines: { fill: 8 } },
      { at: '2', display: '{ mark: dot, y: height(2), fill: { r: 1, g: 0, b: 0 } }', lines: { fill: 11, mark: 6, y: 7 } },
      { at: '3', display: '{ mark: dot, y: height(3), fill: { r: 0.6, g: 1, b: 0.8 } }', lines: { fill: 8 } },
    ],
  },
  juxtaposition: {
    file: 'bounce.isn', readme: 'viig-diagnostics',
    source: `bounce(x_t, v, time_t) {
    [x_t => x_t + (2v/g)_t] : v*(time - x) - g*(time - x)^2/2,
}
`,
    errors: ['juxtaposition'],
  },
};
