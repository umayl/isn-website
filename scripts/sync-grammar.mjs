// Vendors the TextMate grammar from a checkout of umayl/vscode-isn, so the site
// highlights ISN exactly as the editor does.
//   node scripts/sync-grammar.mjs [path/to/vscode-isn]
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const repo = resolve(process.argv[2] ?? '../vscode-isn');
const from = join(repo, 'syntaxes', 'isn.tmLanguage.json');
if (!existsSync(from)) {
  console.error(`no grammar at ${from}`);
  process.exit(1);
}
const dir = new URL('../grammar/', import.meta.url);
mkdirSync(dir, { recursive: true });
copyFileSync(from, new URL('isn.tmLanguage.json', dir));

let rev = 'unknown';
try {
  rev = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const dirty = execFileSync('git', ['-C', repo, 'status', '--porcelain', '--', 'syntaxes'], { encoding: 'utf8' }).trim();
  if (dirty) rev += ' (with uncommitted changes to syntaxes/)';
} catch { /* not a git checkout */ }
writeFileSync(new URL('SOURCE', dir), `syntaxes/isn.tmLanguage.json from umayl/vscode-isn at ${rev}\nLicensed under the MIT licence, as is umayl/vscode-isn.\n`);
console.log(`grammar synced from ${repo} at ${rev}`);
