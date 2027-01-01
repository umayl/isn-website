// Vendors the TextMate grammar from a commit of isn-lang/vscode-isn, so the site
// highlights ISN exactly as the editor does. The grammar is read from the
// commit with git, never from the working tree, and grammar/SOURCE records
// the commit.
//   node scripts/sync-grammar.mjs [revision] [path/to/vscode-isn]
// The revision defaults to HEAD, and the checkout to ../vscode-isn.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FILE = 'syntaxes/isn.tmLanguage.json';
const [wanted = 'HEAD', path = '../vscode-isn'] = process.argv.slice(2);
const repo = resolve(path);
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] });

let rev, grammar;
try {
  rev = git('rev-parse', '--verify', `${wanted}^{commit}`).toString().trim();
  grammar = git('show', `${rev}:${FILE}`);
  JSON.parse(grammar.toString('utf8'));
} catch (e) {
  console.error(`cannot read ${FILE} at ${wanted} in ${repo}: ${e.stderr?.toString().trim() || e.message}`);
  process.exit(1);
}
const remote = git('branch', '-r', '--contains', rev).toString().trim();
if (!remote) console.warn(`warning: ${rev.slice(0, 7)} is on no remote branch of ${repo}; push it before relying on it.`);

const dir = new URL('../grammar/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('isn.tmLanguage.json', dir), grammar);
writeFileSync(new URL('SOURCE', dir), `${FILE} from isn-lang/vscode-isn at ${rev}\nLicensed under the MIT licence, as is isn-lang/vscode-isn.\n`);
console.log(`grammar vendored from ${repo} at ${rev}`);
