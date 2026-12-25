// Generates the site's design tokens from tokens/theme.json, the one token
// source shared in schema with the workbench's built-in themes. Light is the
// default; dark is prepared under [data-theme="dark"] and nothing sets it yet.
import { readFileSync } from 'node:fs';

const FALLBACK = {
  'Instrument Sans': '"Instrument Sans","Instrument Sans fallback",system-ui,sans-serif',
  'Instrument Sans Display': '"Instrument Sans Display","Instrument Sans Display fallback",system-ui,sans-serif',
  'Victor Mono': 'var(--font-notation)',
};

const at = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);

function value(role, v) {
  if (role.startsWith('line-') || role.startsWith('radius-')) return `${v}px`;
  if (role.startsWith('font-')) return FALLBACK[v] ?? `"${v}"`;
  return String(v).toLowerCase();
}

function block(selector, theme, site) {
  const decls = Object.entries(site).map(([role, path]) => {
    const v = at(theme, path);
    if (v === undefined) throw new Error(`tokens/theme.json: ${role} maps to ${path}, which ${theme.name} does not have`);
    return `  --${role}: ${value(role, v)};`;
  });
  return `${selector} {\n${decls.join('\n')}\n}`;
}

export function tokensCss(file) {
  const t = JSON.parse(readFileSync(file, 'utf8'));
  const m = t.motion;
  const motion = [
    `  --motion-value-morph-duration: ${m.valueMorph.duration}ms;`,
    `  --motion-value-morph-curve: ${m.valueMorph.curve};`,
    `  --motion-menu-unfold-duration: ${m.menuUnfold.duration}ms;`,
    `  --motion-menu-unfold-curve: ${m.menuUnfold.curve};`,
    `  --motion-hit-pulse-duration: ${m.hitPulse.duration}ms;`,
    `  --motion-hit-pulse-curve: ${m.hitPulse.curve};`,
    `  --motion-reduced-duration: ${m.reduced.duration}ms;`,
  ];
  return [
    '/* BEGIN generated tokens: from tokens/theme.json by src/lib/tokens.mjs. Edit the JSON, not this block. */',
    block(':root', t.themes.light, t.site).replace(/\n}$/, `\n${motion.join('\n')}\n}`),
    block(':root[data-theme="dark"], [data-scheme="dark"]', t.themes.dark, t.site),
    '/* END generated tokens */',
  ].join('\n');
}
