// Syntax roles for ISN. The TextMate grammar vendored from isn-lang/vscode-isn is
// the only description of ISN's syntax here: this file maps the grammar's
// scopes to a few semantic roles and never tokenizes ISN itself. The roles
// are written into the markup as `tok-<role>` classes; how they look is the
// stylesheet's business.
import { existsSync, readFileSync } from 'node:fs';

export const GRAMMAR = new URL('../../grammar/isn.tmLanguage.json', import.meta.url);

// A scope's brackets, arrow and arithmetic belong to the scope; a stream is
// named where it is defined and where it is called; a top-level binding
// (`g: 9.8`) is a definition like a stream; punctuation has no role.
// `scopes` runs from outermost to innermost.
function role(scopes) {
  const inner = scopes.at(-1) ?? '';
  const has = (re) => scopes.some((s) => re.test(s));
  if (has(/^comment/)) return 'comment';
  if (/^invalid/.test(inner)) return 'invalid';
  if (/^keyword\.other\.unit\.tag/.test(inner) || /^variable\.parameter\.anchor/.test(inner)) return 'anchor';
  if (/^entity\.name\.function\.binding/.test(inner)) return 'definition';
  if (/^entity\.name\.function/.test(inner)) return has(/^meta\.function-call/) ? 'call' : 'definition';
  if (/^support\.function/.test(inner)) return 'call';
  if (/^support\.type\.property-name/.test(inner)) return 'key';
  if (/^(punctuation\.section\.scope|keyword\.operator\.arrow\.scope)/.test(inner)) return 'scope';
  if (/^keyword\.operator/.test(inner)) {
    const at = scopes.findLastIndex((s) => /^meta\.scope/.test(s));
    if (at >= 0 && !scopes.slice(at + 1).some((s) => /^meta\.(function-call|parens|block)/.test(s))) return 'scope';
    return 'operator';
  }
  if (/^constant\.numeric/.test(inner)) return 'number';
  if (/^constant\.language/.test(inner)) return 'keyword';
  if (/^(variable|meta\.value)/.test(inner)) return 'name';
  return null;
}

// A number, name or ∞ written right before its tag is one anchor: `30ₜ`.
function anchors(line) {
  for (let i = 0; i < line.length - 1; i++) {
    if (line[i + 1].role === 'anchor' && ['number', 'name', 'keyword'].includes(line[i].role)) line[i].role = 'anchor';
  }
  const out = [];
  for (const t of line) {
    const last = out.at(-1);
    if (last && last.role === t.role) last.text += t.text;
    else out.push({ ...t });
  }
  return out;
}

function tokenParts(line) {
  const parts = [];
  for (const tok of line) {
    for (const part of tok.explanation ?? [{ content: tok.content, scopes: [] }]) {
      const tokenRole = /^\s+$/.test(part.content) ? null : role(part.scopes.map((s) => s.scopeName));
      parts.push({ text: part.content, role: tokenRole });
    }
  }
  return parts;
}

function sliceParts(parts, start, end) {
  const sliced = [];
  let offset = 0;
  for (const part of parts) {
    const from = Math.max(start, offset);
    const to = Math.min(end, offset + part.text.length);
    if (from < to) sliced.push({ text: part.text.slice(from - offset, to - offset), role: part.role });
    offset += part.text.length;
  }
  return sliced;
}

export async function createHighlighter() {
  if (!existsSync(GRAMMAR)) {
    // No grammar: no roles at all, rather than a second, divergent tokenizer.
    return {
      provisional: true,
      lines: (code) => code.replace(/\n$/, '').split('\n').map((text) => [{ text, role: null }]),
    };
  }
  const grammar = JSON.parse(readFileSync(GRAMMAR, 'utf8'));
  const { createHighlighter: shiki } = await import('shiki');
  const theme = { name: 'roles', type: 'dark', fg: '#000000', bg: '#ffffff', settings: [] };
  const hl = await shiki({ themes: [theme], langs: [{ ...grammar, name: 'isn' }] });
  const tokenize = (code) => {
    const { tokens } = hl.codeToTokens(code, { lang: 'isn', theme: 'roles', includeExplanation: true, tokenizeTimeLimit: 0 });
    return tokens.map(tokenParts);
  };
  return {
    provisional: false,
    lines(code, { inline = false } = {}) {
      // No time limit: under load, a line cut off part-way would lose its
      // roles silently, or crash the explanation pass.
      const source = code.replace(/\n$/, '');
      const lines = tokenize(source);
      if (!inline || lines.length !== 1) {
        return lines.map(anchors);
      }

      const scope = /^[ \t]*\[[^\r\n]*\][ \t]*$/.test(source);
      const entry = /^[ \t]*\[[^\r\n]*\][ \t]*:[ \t]*\S/.test(source);
      if (!scope && !entry) return lines.map(anchors);

      const invalid = lines[0].filter((part) => part.role === 'invalid');
      if (!invalid.length || invalid.some((part) => !['⇒', '=>'].includes(part.text))) {
        return lines.map(anchors);
      }

      // The grammar expects these documentation fragments inside a stream entry.
      const prefix = 'scope() { ';
      const suffix = scope ? ' : 0, }' : (/,[ \t]*$/.test(source) ? ' }' : ', }');
      const contextual = tokenize(`${prefix}${source}${suffix}`);
      if (contextual.length !== 1) return lines.map(anchors);
      const fragment = sliceParts(contextual[0], prefix.length, prefix.length + source.length);
      const arrows = fragment.filter((part) => ['⇒', '=>'].includes(part.text));
      if (!arrows.length || arrows.some((part) => part.role !== 'scope') || fragment.some((part) => part.role === 'invalid')) {
        return lines.map(anchors);
      }
      return [anchors(fragment)];
    },
  };
}
