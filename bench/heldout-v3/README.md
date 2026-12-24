# Held-out set v3 — FROZEN, NOT SCORED (job 093, Dec 23 2026)

100 California + Illinois handbooks for the **next** recess score, after round 3 (`data/bench/whole-handbook-v2/`) was used up.
Nobody has scored, labeled or tuned on these. Do not look at system answers for them until the next scored test, and do not
change any card, prompt or code rule after looking at them.

## Files

- `manifest.json`: the 100 handbooks (id, state, rule, title, link, school year, page count, and the sha256 of the saved page text).
  It also has the seed, the git commit it was made from, the pool counts and the rules below.
- `manifest.sha256`: the hash of `manifest.json`.
- Made by `npx tsx scripts/heldout-v3.ts` ($0, no model calls). Check that nothing changed with
  `npx tsx scripts/heldout-v3.ts --check` (it re-hashes the manifest and all 100 saved texts).

## How it was picked

- Seed `heldout-v3-2026-12-23`. Order = sha256 of `<seed>:<state>\0<docId>`, first N per state (engine/bench/baseline.ts `seededPick`).
- 72 CA + 28 IL, split by pool size (CA pool 244, IL pool 94).
- In the pool: a published handbook linked to a school whose grades touch the law's grades (CA TK–6, § 49056; IL K–5, 105 ILCS
  5/27-715). Not skipped on purpose (superseded, old year, staff handbook). Has saved text that uses the word "recess".
- **Never used:** no file under `bench/` or `data/bench/` holds its id. That covers every answer key, label set, split, rounds 1–3,
  and the logic runs. Round 3 left one logic file out of its exclusion list; this set leaves nothing out (2,474 ids excluded).
- **No strata, no system answers.** Round 3 picked by By the Book's own findings, which tilted it. This set is a plain seeded draw.

## Limits the next scorer must say out loud

- **None of the 100 has any By the Book recess finding today (0 clear, 0 "worth a look").** That is not chosen. Earlier tests
  already used every CA and IL handbook that By the Book flags for recess, so "never used" leaves only ones it passes.
  So this set measures (a) conflicts the current engine misses, (b) whether a new engine (e.g. branch `feat/093-recall`) finds
  them without false flags. It cannot measure how right today's flags are; round 3 did that. Rates from it describe the
  handbooks By the Book passes, not all handbooks.
- Round 3's pool weighting suggests about 7 in 77 of these "passed" handbooks hold a conflict. So expect only around 5–15
  handbooks with a key conflict here. Recall from this set alone will have a wide range.
- To get flagged handbooks that were never tested, crawl new ones (a new school year's files, or another state's) and freeze them
  the same way.
- The text hashes freeze the words. If a handbook is re-downloaded and its text changes, `--check` fails; score the frozen text
  or drop that handbook and say so.
