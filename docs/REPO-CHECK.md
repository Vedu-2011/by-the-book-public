# Repository publication check

## Practice rewrite — 2026-11-29

This was a local-only exercise in `/private/tmp/genhacks-public-practice-v2-20261129.git`. No GitHub refs were changed, no pull request was closed, and repository visibility was not changed. The source tree and rewritten head tree both equal `2513d165d782d81a68ae2264e550991e4abce1e0`.

### History rewrite

The mirror contained 739 reachable commits on 329 refs. Every author and committer address was on the personal Gmail domain before the rewrite. The rewrite queried the GitHub account ID and login at runtime and set both fields to the account's GitHub no-reply form; no address value was recorded in a file. The resulting 739 reachable commits all use that no-reply domain.

Commands (with the mirror path kept in a shell variable):

```sh
GH_ID=$(gh api user --jq .id)
GH_LOGIN=$(gh api user --jq .login)
git --git-dir="$MIRROR" filter-branch --force --env-filter 'GIT_AUTHOR_EMAIL="${GH_ID}+${GH_LOGIN}@users.noreply.github.com"; GIT_COMMITTER_EMAIL="${GH_ID}+${GH_LOGIN}@users.noreply.github.com"; export GIT_AUTHOR_EMAIL GIT_COMMITTER_EMAIL' -- --all
git --git-dir="$MIRROR" for-each-ref --format='delete %(refname)' refs/original | git --git-dir="$MIRROR" update-ref --stdin
```

The author/committer rewrite took about 30 seconds. The first filter attempt for `reuse.json` used an over-escaped expression and did not remove the matching blobs. I replaced it with a byte-pattern index filter, then removed the temporary `refs/original` refs. That pass took about 102 seconds:

```sh
git --git-dir="$MIRROR" filter-branch --force --index-filter 'python3 /private/tmp/scrub-reuse-index.py' -- --all
git --git-dir="$MIRROR" for-each-ref --format='delete %(refname)' refs/original | git --git-dir="$MIRROR" update-ref --stdin
```

The index filter removes a `public-data/live/reuse.json` entry from a historical tree only when that blob has an e-mail or formatted-phone pattern. All four remaining reachable revisions of that file were rescanned; none has a contact-pattern match. The current `reuse.json` was already masked. The mirror head tree stayed identical to the source tree.

### Secret and contact scans

Neither `gitleaks` nor `trufflehog` is installed. I scanned all 124,671 reachable blobs using `git rev-list --objects --all` and a streaming `git cat-file --batch` reader (about 29 seconds). The patterns covered common provider tokens, private-key headers, credential assignments, e-mail addresses, and formatted North American phone numbers.

| Pattern | Hits | Files | Finding |
|---|---:|---:|---|
| Provider-token patterns | 0 | 0 | No match |
| Private-key headers | 0 | 0 | No match |
| Credential assignments | 0 | 0 | No match |
| E-mail-shaped strings | 58 | 15 | Test fixtures use reserved example domains; binary matches were screenshots/images |
| Phone-shaped strings | 109 | 12 | Test fixtures use the 555 range; one source match is the phone-pattern code itself |

I visually checked the three screenshots and two evidence images that produced binary-pattern matches; none shows an e-mail address or phone number. Text-fixture matches are test values, not personal contacts. These manual patterns can miss other credential formats and are not a substitute for a dedicated scanner.

### Build proof

The filtered mirror was cloned into a regular scratch checkout and built there. The checkout tree hash matched the source tree byte-for-byte.

```sh
git clone --shared --branch feat/quality-3-codex "$MIRROR" /private/tmp/genhacks-public-practice-v2-checkout
cd /private/tmp/genhacks-public-practice-v2-checkout
npm ci
npm run build
```

`npm ci` completed successfully. `npm run build` passed in about 3.8 minutes and generated 3,102 routes. Turbopack printed existing broad file-pattern warnings from `lib/ui/data.ts`; the build completed successfully.

### What a real rewrite would affect

- At the start of this rehearsal, PR #1 (`feat/quality-3-codex`) and PR #2 (`feat/ci-doc-number-fix`) were open against `next`. PR #2 is now merged at `99d9eaa1b0d5d8e834e675b3e40db5c3aa911e98`; PR #1 remains open. Rewriting their source commits would invalidate their current head SHAs and GitHub review/check links; each unmerged branch would need to be rebuilt and force-pushed, then retested.
- Commit `be4048ba11a068f125fc4b01e731bbf41a94f7dd8` quoted as the snapshot in `docs/CONSISTENCY.md` is not reachable in the rewritten history. That note must be regenerated or replaced with a stable data snapshot identifier at the real freeze. The two full commit IDs in `docs/states/STATUS.md` remain reachable in this rehearsal.
- Existing Vercel deployment URLs remain deployed, but their source commit associations point at the pre-rewrite SHAs. Current Vercel state included a queued preview and a production build in progress; the Vercel inspect response did not expose a source SHA. After a real rewrite, create fresh deployments from the rewritten refs and verify the production alias before treating the old deployment records as current.
- Any external links to old commit pages, CI runs, or review comments will continue to point at the old history and will not identify the rewritten commits.

The rehearsal did not push, force-push, merge, delete branches, or change visibility.

## Local data cleanup verification — 2026-11-29

- `data/KEEP-LIST.txt` lists 232,782 kept files and totals 35,325,599,202 bytes including the list itself. It retains all extracted text/JSONL, state draft material, benchmark/logic/history inputs, and every source PDF under `data/raw` needed by the published evidence.
- 115,112 original downloads remain in `~/Hackathons/_to_cloud/GenHacks/data/`, preserving their relative paths. Their sizes, SHA-256 checksums, and known source URLs are in `_to_cloud/MANIFEST.csv`.
- The first `evidence.ts verify` run found 380 missing cut-outs because 1,754 root PDFs used by the public evidence index had been moved. Those PDFs were restored and added to the KEEP list. The rerun passed: `Verified 380 evidence cut-outs.`
- `npx tsx scripts/logic.ts verify --all` checked 287 files: 201 verified and the remaining 86 failed with `law text unchanged (engine/laws/edc-48900.md)`. This is a stale saved-law hash on `next`, not a missing moved document.
- Before PR #2 merged, `npm run reproduce` on `next` reported 17 stale README/Devpost numbers and a stale trap snapshot (30/32 saved outcomes). The corrected docs and refreshed trap snapshot are now on `next` at `99d9eaa1b`; the documentation-number check and trap replay both pass. The remaining freshness check fails on other owners' stale `baseline`, `bench`, `coverage`, `deadlaw`, `finding-ids`, `history`, `logic`, `practice/defiance`, and `states` outputs. These source files were not moved or edited by cleanup.
