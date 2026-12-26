# Community-view index generator

`community-index.mjs` discovers public GitHub repositories with topic
`visn-view`, including forks. It resolves each default branch to a commit,
checks the repository licence at that commit, and checks regular `.isn` files
from its complete tree with `isn check`. It records the repository owner and
name, path, commit, detected SPDX licence, stars, owner avatar URL and check
result. Stars and avatars are repository metadata at discovery time; source and
licence are read at the pinned commit. `pass` and `fail` mean reader exit codes
0 and 1 respectively. Any other checker outcome aborts the generation.

The JSON has `version: 1` and a `views` array. The exported `validateIndex`
checks its structure; it cannot independently authenticate previously saved
data. Entries are sorted by case-folded repository identity and exact path.
Open licences are SPDX 3.28.0 identifiers marked OSI-approved or FSF-libre,
recorded with their source in `open-licenses.json`. This includes GitHub's
legacy GNU identifiers. Unrecognised and custom licences are omitted, not
assumed open. `.isn` is the
current file-discovery convention, not a proof that a file is a VISN view.
Repositories whose licence endpoint returns 404 are also omitted; GitHub may
use that response when a repository becomes unavailable. Symlinks and
submodules are not followed. Each file is limited to 1 MiB.

Failures, truncated trees, incomplete search, search results above GitHub's
1,000-result limit, changed pagination, or invalid blobs abort without
replacing the output. GitHub's search index can still be stale or change
without changing its count; the generated list is not proof of completeness.
API rate limits may prevent a run. The checker should be a
trusted `isn` binary built at the revision in `isn-rev`; the script does not
verify the binary's revision. It reads untrusted files, so run it in an
appropriately isolated environment.

Offline discovery tests use only fake data and mocked transport/checking.
Setting `ISN_BIN` also exercises pass/fail against that real reader:

```
node --test scripts/community-index.test.mjs
```

An operator who has separately approved live GitHub access can explicitly run:

```
node scripts/community-index.mjs --allow-network OUTPUT ISN_BINARY
```

The output directory must already exist. The script makes read-only API
requests and does not upload source files. `GITHUB_TOKEN`, when supplied,
authenticates only requests to `api.github.com`; it is never passed to the
checker or avatar host. Transport/checker output and tokens are not logged.
Unattended failures emit one bounded diagnostic with a fixed phase
(`discovery`, `repository`, `commit`, `license`, `tree`, `blob`, `checker`,
`avatar`, `validation`, `publication` or `configuration`) and category
(`http`, `transport`, `timeout`, `invalid-data`, `execution`, `filesystem`
or `usage`). A validated numeric HTTP/reader status is included when known.
Unknown exceptions use `generation/unexpected`; their messages, properties,
causes and stacks are never printed. Status alone does not claim that a
403 was specifically a rate limit. Failure keeps the prior output and
attempts to remove staging/source files; cleanup errors are reported as
filesystem failures. Successful output reports the count, not paths.
It writes fetched
source briefly under `.cache/community-index/` for the reader, removes it
after each check, and replaces the output only after a complete run.
JSON additionally records `generatedAt` and embeds bounded PNG/JPEG avatar
bytes as `avatarImage: { type, content }` (base64). Each avatar is requested
at 48 pixels, at most 64 KiB, from `avatars.githubusercontent.com` with redirects
disabled. SVG is never accepted. Avatar failure aborts the generation.

## Publication and consumption

`deploy.yml` rebuilds the index daily at 06:17 UTC, on manual dispatch on
`main`, and on pushes to `main`, before building and deploying the site.
GitHub schedules may be delayed. Pull requests and other branches build
offline from the checked-in empty bootstrap index; it deliberately has no
generation timestamp and is not a claim that discovery found no views.
The generated index is a deployment artifact, not a bot commit. A failed
generation, test or build prevents deployment, leaving the previous deployed
site intact. Deployment still requires the existing Cloudflare secrets.

Scheduled checks use `community-check.sh` with the reader installed at
`isn-rev`, inside a disposable Ubuntu container with no network, a read-only
filesystem, no capabilities, the runner's unprivileged UID, and time, memory,
CPU and process limits. Only the reader binary and one public source file
are mounted. Containers receive no workflow credentials or repository checkout.
The deployment workflow tests the isolated checker with valid and invalid
source even when discovery finds no repositories.
Local direct-reader runs are not sandboxed; use them only with trusted inputs
or equivalent operator-provided isolation. The container path requires Linux
and Docker and has not been exercised by the offline Windows tests.

The build validates `static/community-index.json`, publishes it at
`/community-index.json` with JSON content type, a five-minute cache lifetime,
and public read-only CORS, and renders `/library/` from the same data. Avatar
bytes become content-addressed same-origin assets, keeping the existing CSP.
The page works without JavaScript, offers an explicit index download,
shows failed checks rather than hiding them,
and links directly to each indexed file at its recorded commit, alongside
the existing repository and commit links. Path segments are URL-encoded
individually and link markup is escaped. The site's general prohibition
on GitHub file/directory links has one narrow exception: the library's
exact indexed `.isn` file links, pinned to a validated 40-character commit.
No GitHub API request is made by the page or its build-time consumer.

File discovery does not yet distinguish a VISN view from any other `.isn`
file; there is no documented manifest convention to enforce. A check result
does not prove VISN vocabulary or suitability. The workbench's library sheet,
direct pasted-link resolution and installation/update behaviour are separate
roadmap work and are not implemented here.
