# "Did schools fix it?" (docs/HISTORY-FIX.md)

For every handbook sentence we flag as a clear finding, this answers one plain question from the dated copies the
Internet Archive saved: **is the sentence still in the newest saved copy, or did it go away, or did it show up only
after the law took effect?** Word for word, by code. No AI. No new crawling (nothing was downloaded for this file): it only reads the copies the time
machine (docs/HISTORY.md) already looked up and checked.

Code: `pipeline/history-fix/classify.ts` (the rules) · `pipeline/history-fix/build.ts` (rows, counts) ·
`scripts/history-fix.ts` (reads the files, writes the data) · schema `lib/schema/history-fix.ts` ·
tests `tests/history-fix/`. Output: `public-data/live/history-fix/{ca,il,summary}.json`.

## The four answers (`outcome`)
Judged on the **readable** saved copies of the row's handbook link, in date order. A copy that could not be read (a
scan with no text, a cut-off file, a page of links) is never counted as there or as gone.

| outcome | when | what the UI may say |
|---|---|---|
| `still-there` | the newest readable copy has the sentence | "Still in the newest saved copy (date)" |
| `removed` | an older readable copy has it, the newest readable copy does not | "In a copy from <lastSeen>, not in the copy from <firstCopyWithout>" |
| `added-after-law` | the oldest readable copy lacks it, a later one has it, and the first copy that has it is dated on or after the law's start | "Not in the copy from <lastCopyWithout>; in the copy from <firstSeen>" |
| `cant-tell` | see `reason` | "Can't tell" + the reason in plain words |

`reason` for `cant-tell`: `no-saved-copy` (the Archive never saved this link) · `none-readable` (saved, but every
checked copy was unreadable) · `never-in-a-readable-copy` (readable copies exist and none has the sentence, so they are
other versions of the file; we do not guess when it appeared) · `other-file` (the Archive has no readable copy of this
exact link, so the time machine read the school's OTHER handbook file, an older year or a landing page; what that file
says is not an answer about this sentence's file, so we do not use it. The facts stay on the row, `otherLink` is true
and `linkUsed` names the file that was read).

Extra facts on each row: `firstSeen`, `lastSeen`, `firstCopyWithout`, `lastCopyWithout`, `newestReadableDate`,
`thereBeforeLaw` (yes / no / no copy before the law), `changeOnOrAfterLaw` (removed rows: false means the copy
without it is dated before the law began), `olderCopyLackedIt` (still-there rows: an older copy did not have it),
`copies` (up to 5: date, mark, link to the Archive's own page; each dot can be checked by anyone).

**Wording rule:** never "fixed", "corrected" or "violated". We only know whether a sentence is in an older or newer
saved copy, never why it changed. For `removed`: "Not in a later saved copy".

## Files
- `ca.json`, `il.json`: `{ state, generatedAt, counts, byFinding, rows }`. One row = one sentence in one handbook; a
  row covers every published clear finding that shares that sentence (`findingIds`, often many schools).
  `byFinding[findingId] = { rowId, outcome }` is the lookup for a school page (claude-b).
  Rows with `kind: "repealed-rule"` are handbook passages that still print the repealed rule (Ed Code 44807.5); they
  have no finding ids and are counted apart (`repealedRuleRows`).
- `summary.json`: totals, per state, `statesNotCovered`, and the method sentence.
- `generatedAt` is the time the copies were last checked (not the build time), so a rebuild gives the same files.
- Row ids match `public-data/live/history/<row>.json` (same sentence, same id), which has the full copy list and notes.

## Numbers (copies checked Nov 29, 2026; clear findings on `next`, Dec 17, 2026)
| | rows | findings |
|---|---|---|
| Still there in the newest saved copy | 38 | 193 |
| Removed in a later saved copy | 0 | 0 |
| Added after the law took effect | 0 | 0 |
| Can't tell | 97 | 189 |
| Total | 135 | 382 |

Can't tell, by reason (findings): no saved copy 122 · saved but none readable 39 · never in a readable copy 0 ·
only the school's other file was readable 28. Repealed-rule passages (14 rows): 10 still there, 4 can't tell.
California findings: 189 still there / 104 can't tell. Illinois: 4 still there / 85 can't tell. Minnesota and Oklahoma have clear findings but are not in the time machine
yet (`statesNotCovered`); their findings are simply not in these files.

## Limits (say these out loud)
- 0 removed and 0 added is a real count, not a missing step. It is also weak evidence: 36 of the 38 "still there"
  finding rows rest on a **single** readable saved copy (3 saved in 2024, 14 in 2025, 19 in 2026), so they say
  "still there when saved", not "never changed". Only 2 finding rows have more than one readable copy (5 and 3
  copies); in both the sentence is in every readable copy (the 5-copy row runs Jan 22, 2021 to Aug 13, 2026).
- The Archive saves some schools often and most never. "Can't tell" because of no saved copy means "the Archive never
  saved it", not "it was never there".
- Most handbook files get a new link every year, so one link rarely spans the law's start date. That is why
  "there before the law" is known for none of the finding rows (only for 2 repealed-rule rows: a 2019-20 handbook
  saved Oct 29, 2020 that still prints the repealed rule).
- "Newest" means the newest **readable** saved copy (`newestReadableDate`); the UI should say so.
- The newest saved copy can be older than the school's page today. A school may have changed the file since. We
  did not re-download any live handbook for this file.
- A saved copy shows what the file said that day, not what the school does.
- "Still there" here means word-for-word, ignoring spaces, capitals, apostrophes and hyphen line breaks
  (the same match as docs/HISTORY.md).

## Re-running
Needs the shared data folder (`DATA_DIR`, docs/SETUP.md) with the time machine's `history/checks.json`.
1. If findings changed: `npx tsx scripts/history.ts cdx` then `npx tsx scripts/history.ts check` (polite, cached,
   safe to stop; asks the Archive only for rows not checked yet).
2. `npx tsx scripts/history-fix.ts` writes the three files. `npx tsx scripts/history-fix.ts --check` fails when the
   saved files differ from what the copies say. It stops with a clear message if any current clear finding has no
   checked row yet.
3. `npx vitest run tests/history-fix` checks the committed files against the rules without needing `DATA_DIR`.

Note for the history owner: `public-data/live/history/**` has 196 rows, 47 more than the 149 rows that are current
(findings that are no longer clear after the law fix; its `index.json` is dated Nov 29). This lane did not touch that
folder; `npx tsx scripts/history.ts build` would refresh it. All 149 current rows agree with it on first seen, last
seen, and the newest copy (checked in code, Dec 17).
