// Turns `isn json` responses into the data the pages draw: frames for a
// scrubber, scope bars from the outline, and the winner of every key.
// Nothing here evaluates ISN; every value comes from the reader.

const enc = (s) => Buffer.from(s, 'utf8');
export const slice = (source, span) => enc(source).subarray(span.start, span.end).toString('utf8');

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function formatFraction(numerator, denominator, precision) {
  let n = BigInt(numerator);
  let d = BigInt(denominator);
  if (d === 0n) return null;
  const negative = (n < 0n) !== (d < 0n);
  if (n < 0n) n = -n;
  if (d < 0n) d = -d;
  if (n === 0n) return { value: '0', approximate: false };

  const ten = (power) => 10n ** BigInt(power);
  let exponent = n.toString().length - d.toString().length;
  if (exponent >= 0 ? n < d * ten(exponent) : n * ten(-exponent) < d) exponent--;

  const scale = precision - 1 - exponent;
  const top = scale >= 0 ? n * ten(scale) : n;
  const bottom = scale < 0 ? d * ten(-scale) : d;
  let rounded = top / bottom;
  if (top % bottom * 2n >= bottom) rounded++;
  if (rounded >= ten(precision)) {
    rounded /= 10n;
    exponent++;
  }

  const digits = rounded.toString().padStart(precision, '0');
  const exact = scale >= 0
    ? rounded * d === n * ten(scale)
    : rounded * ten(-scale) * d === n;
  let value;
  if (exponent >= -4 && exponent <= 6) {
    const point = exponent + 1;
    if (point <= 0) value = `0.${'0'.repeat(-point)}${digits}`;
    else if (point >= digits.length) value = `${digits}${'0'.repeat(point - digits.length)}`;
    else value = `${digits.slice(0, point)}.${digits.slice(point)}`;
    value = value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  } else {
    const tail = digits.slice(1).replace(/0+$/, '');
    value = `${digits[0]}${tail ? `.${tail}` : ''}e${exponent >= 0 ? '+' : ''}${exponent}`;
  }
  return { value: `${negative ? '-' : ''}${value}`, approximate: !exact };
}

// Compact numeric summaries keep the reader's exact string alongside them.
export function formatValue(value, precision = 6) {
  const exact = String(value);
  const number = /^([+-]?\d+)(?:\.(\d+))?$/.exec(exact);
  if (number) {
    const fraction = number[2] ?? '';
    const formatted = formatFraction(`${number[1]}${fraction}`, `1${'0'.repeat(fraction.length)}`, precision);
    return {
      display: `${formatted.approximate ? '≈' : ''}${formatted.value}`,
      exact,
      hasRational: false,
      approximate: formatted.approximate,
    };
  }

  let hasRational = false;
  let approximate = false;
  const display = exact.replace(/(?<![\w.])([+-]?\d+)\/([+-]?\d+)(?![\w.])/g, (match, n, d) => {
    const formatted = formatFraction(n, d, precision);
    if (!formatted) return match;
    hasRational = true;
    approximate ||= formatted.approximate;
    return `${formatted.approximate ? '≈' : ''}${formatted.value}`;
  });
  return { display, exact, hasRational, approximate };
}

export function fmtNumber(x) {
  const s = Number.isInteger(x) ? String(x) : String(Number(x.toFixed(3)));
  return s.replace('-', '−');
}

export function queryFor(ex, at) {
  return ex.queryAt ? ex.queryAt(at) : ex.query;
}

// Show terminating rational coordinates as exact decimals; keep other
// rationals as fractions instead of rounding them to the axis tick precision.
export function coordinateText(at) {
  const match = /^(-?\d+)\/(\d+)$/.exec(at);
  if (!match) return String(at).replace('-', '−');
  let den = BigInt(match[2]);
  if (den === 0n) return at.replace('-', '−');
  let twos = 0, fives = 0;
  while (den % 2n === 0n) { den /= 2n; twos++; }
  while (den % 5n === 0n) { den /= 5n; fives++; }
  if (den !== 1n) return at.replace('-', '−');
  const places = Math.max(twos, fives);
  const n = BigInt(match[1]);
  const scaled = (n < 0n ? -n : n) * 2n ** BigInt(places - twos) * 5n ** BigInt(places - fives);
  const digits = scaled.toString().padStart(places + 1, '0');
  const value = places ? `${digits.slice(0, -places)}.${digits.slice(-places)}`.replace(/0+$/, '').replace(/\.$/, '') : digits;
  return `${n < 0n ? '−' : ''}${value}`;
}

export function shownQueryFor(ex, at) {
  if (!ex.queryAt) return ex.shown ?? ex.query;
  const coordinate = coordinateText(at).replace('−', '-');
  return queryFor(ex, coordinate)
    .replace(/\((-?\d+(?:\.\d+)?)\)_t/g, '$1ₜ')
    .replaceAll('_t', 'ₜ')
    .replaceAll('-', '−');
}

// Every coordinate n/den between min and max, as the reader is asked for it.
export function coordinates({ min, max, den }) {
  const out = [];
  for (let n = Math.round(min * den); n <= Math.round(max * den); n++) {
    const g = gcd(Math.abs(n), den) || 1;
    const p = n / g, q = den / g;
    const at = q === 1 ? String(p) : `${p}/${q}`;
    const text = coordinateText(at);
    out.push({ t: n / den, at, label: text.includes('/') ? `(${text})` : text, den: q });
  }
  return out;
}

// The value text of a declaration: what follows its first top-level colon.
export function valueText(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ('[({'.includes(c)) depth++;
    else if ('])}'.includes(c)) depth--;
    else if (c === ':' && depth === 0) return text.slice(i + 1).trim().replace(/,$/, '');
  }
  return text.trim();
}

function entryOf(entries, span) {
  if (!span) return -1;
  return entries.findIndex((e) => span.start >= e.span.start && span.end <= e.span.end);
}

// The reader gives a block no display of its own; a block nested in another
// is written inside its parent's display, as `{ key: value, ... }`.
function displayOf(value) {
  if (value.type !== 'block') return value.display ?? null;
  return `{ ${value.entries.map((e) => {
    if (e.reading.kind !== 'value') throw new Error(`a nested block whose key \`${e.key}\` reads ${e.reading.kind}`);
    return `${e.key}: ${displayOf(e.reading.value)}`;
  }).join(', ')} }`;
}

function one(reading, entries, source) {
  const span = reading.from ?? reading.endpoint ?? reading.span ?? null;
  const base = { kind: reading.kind, entry: entryOf(entries, span), line: span?.line ?? null, endLine: span?.end_line ?? null };
  switch (reading.kind) {
    case 'value': return { ...base, key: reading.value.key ?? null, display: displayOf(reading.value), text: span ? valueText(slice(source, span)) : null, src: span?.start ?? null };
    case 'undefined': return { ...base, key: 'undefined', display: 'undefined', text: 'undefined', src: span?.start ?? null };
    case 'unknown': return { ...base, key: 'unknown', display: 'unknown', text: 'unknown coverage', src: span?.start ?? null };
    case 'gap': return { ...base, key: 'gap', display: 'no value', text: 'no value', src: null };
    default: return { ...base, key: reading.kind, display: reading.kind, text: reading.kind, src: null };
  }
}

// One frame: the reading at a coordinate, split by key when it is a block.
export function frame(response, entries, source) {
  const r = response.reading;
  if (!r) throw new Error(`no reading: ${JSON.stringify(response.diagnostics)}`);
  const keys = r.kind === 'value' && r.value.type === 'block'
    ? r.value.entries.map((e) => ({ name: e.key, ...one(e.reading, entries, source) }))
    : [{ name: null, ...one(r, entries, source) }];
  if (r.kind === 'value' && r.value.type === 'block' && keys.every((k) => k.kind === 'value')) {
    const shown = `{ ${keys.map((k) => `${k.name}: ${k.display}`).join(', ')} }`;
    if (shown !== response.display) throw new Error(`the keys read \`${shown}\`, the reader displays \`${response.display}\``);
  }
  const lines = new Set();
  for (const k of keys) if (k.line) for (let l = k.line; l <= k.endLine; l++) lines.add(l);
  return { kind: r.kind, type: r.value?.type ?? null, display: response.display, keys, lines: [...lines] };
}

// Where a run of samples changes, the true boundary is one of the two
// samples; the one with the simpler coordinate is the scope end.
function boundary(coords, i) {
  const l = coords[i], r = coords[i + 1];
  if (l.den < r.den) return l.t;
  if (r.den < l.den) return r.t;
  return (l.t + r.t) / 2;
}

function runs(values, same) {
  const out = [];
  values.forEach((v, i) => {
    const last = out.at(-1);
    if (last && same(last.value, v)) last.end = i;
    else out.push({ value: v, start: i, end: i });
  });
  return out;
}

// Turn sample runs into segments on [0, 1], with points drawn as points.
function place(rs, coords) {
  const n = coords.length;
  const { t: min } = coords[0], { t: max } = coords[n - 1];
  const x = (t) => (t - min) / (max - min);
  const isPoint = (r) => r.start === r.end && r.start > 0 && r.end < n - 1;
  return rs.map((r, k) => {
    let a, b;
    if (isPoint(r)) a = b = coords[r.start].t;
    else {
      const prev = rs[k - 1], next = rs[k + 1];
      a = r.start === 0 ? min : prev && isPoint(prev) ? coords[prev.start].t : boundary(coords, r.start - 1);
      b = r.end === n - 1 ? max : next && isPoint(next) ? coords[next.start].t : boundary(coords, r.end);
    }
    return { ...r, a: x(a), b: x(b), ta: a, tb: b, point: isPoint(r), openStart: r.start === 0, openEnd: r.end === n - 1 };
  });
}

function ticks(min, max) {
  const span = max - min;
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((s) => span / s <= 10) ?? 100;
  const minor = step / (step >= 10 ? 5 : step === 2 ? 4 : 4);
  const out = [];
  for (let t = Math.ceil(min / minor) * minor; t <= max + 1e-9; t += minor) {
    const v = Number(t.toFixed(6));
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-9;
    out.push({ t: v, x: (v - min) / span, label: major ? fmtNumber(v) : null });
  }
  return out;
}

// Everything a timeline needs for one stream read by one query.
export async function analyse(reader, ex) {
  const { source, query, stream, axis } = ex;
  const outline = await reader.read({ source, outline: true });
  const s = outline.outline.streams.find((x) => x.name === stream);
  if (!s) throw new Error(`${ex.id}: the outline has no stream \`${stream}\``);
  const entries = s.entries.map((e, index) => ({
    index, span: e.span, line: e.span.line, endLine: e.span.end_line, scopeText: slice(source, e.scope),
  }));
  const coords = coordinates(axis);
  const responses = await Promise.all(coords.map((c) => reader.read({ source, query: queryFor(ex, c.at), at: c.at })));
  const frames = responses.map((res, i) => ({ ...coords[i], ...frame(res, entries, source) }));

  // Where each entry applies on its own: the stream cut down to that entry.
  const buf = enc(source);
  const head = buf.subarray(0, s.entries[0].span.start);
  const tail = buf.subarray(s.span.end);
  const coverage = await Promise.all(entries.map(async (e) => {
    const alone = Buffer.concat([head, buf.subarray(e.span.start, e.span.end), enc(',\n}'), tail]).toString('utf8');
    const res = await Promise.all(coords.map((c) => reader.read({ source: alone, query: queryFor(ex, c.at), at: c.at })));
    return res.map((r) => {
      if (!r.reading) throw new Error(`${ex.id}: entry on line ${e.line} alone gives no reading`);
      return r.reading.kind === 'gap' ? 'out' : r.reading.kind === 'unknown' ? 'unknown' : 'in';
    });
  }));
  entries.forEach((e, i) => {
    e.runs = place(runs(coverage[i], (a, b) => a === b), coords).filter((r) => r.value !== 'out');
  });

  // A block reading gets one row per key; a key a block does not set is
  // absent, which is not a gap: the stream still has a value there.
  const isBlock = frames.some((f) => f.type === 'block');
  const names = [];
  if (isBlock) {
    for (const f of frames) if (f.type === 'block') for (const k of f.keys) if (!names.includes(k.name)) names.push(k.name);
  } else names.push(null);
  const absent = { kind: 'absent', key: 'absent', entry: -1, text: '', src: null };
  const rows = names.map((name) => {
    const per = frames.map((f) => (f.type === 'block' ? f.keys.find((k) => k.name === name) ?? absent : f.keys[0]));
    const same = (a, b) => a.kind === b.kind && a.entry === b.entry && a.src === b.src && (!ex.splitByValue || a.key === b.key);
    return {
      name,
      segs: place(runs(per, same), coords).map((r) => {
        const { value, ...seg } = r;
        return { ...seg, ...value, text: ex.splitByValue && value.kind === 'value' ? value.display : value.text };
      }),
    };
  });

  const endpoints = new Set();
  for (const e of entries) for (const r of e.runs) {
    if (!r.openStart) endpoints.add(r.ta);
    if (!r.openEnd) endpoints.add(r.tb);
  }
  const min = coords[0].t, max = coords.at(-1).t;
  return {
    id: ex.id, query, axis: { min, max, ticks: ticks(min, max), endpoints: [...endpoints].sort((a, b) => a - b).map((t) => ({ t, x: (t - min) / (max - min), label: fmtNumber(t) })) },
    entries, rows, frames, diagnostics: outline.diagnostics,
  };
}
