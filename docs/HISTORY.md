# Time machine for every finding (docs/HISTORY.md)

For each handbook sentence we flag, we ask the Internet Archive which dated copies of that handbook it has saved.
Then we check, word for word, whether the same sentence is in each copy. No AI is used. The numbers are from the
run on Nov 28, 2026.

Code: `pipeline/history/` (pure picking and verdict code) · `scripts/history.ts` (the run) · `scripts/history-spot.ts`
(the second check) · tests in `tests/pipeline/history/`. Output: `public-data/live/history/<row>.json` + `index.json`
(schema: `HistorySchema` / `HistoryIndexSchema` in `lib/schema`). The older 300-finding version is `docs/ARCHIVE.md`.

## What is looked up
- Every published **clear** finding: California (recess as punishment, suspension for willful defiance) and
  Illinois (recess). It also covers the 14 handbook passages that still print the repealed rule (`deadlaw.json`).
- One row = one sentence in one handbook. One handbook often serves many schools, so 555 findings collapse into
  194 finding rows, plus 14 repealed-rule rows, for 208 rows. Each row lists every finding id it covers
  (`findingIds`), and `index.json` lists them all.
- When the law started: the rule card's start date (the 2024-25 school year starts on July 1, 2024; Illinois:
  Aug 15, 2025). The repealed rule: the day the change took effect (Jan 1, 2024).

## How copies are picked (at most 5 per row)
The oldest copy, the last copy before the law started, the first copy after it, one copy from the middle of the
time since (the closest to halfway between the law's start and the newest copy), and the newest copy. If one copy
fills several of these, it is read once, so most rows have fewer than 5.

## How a copy is checked
- The raw saved file is read with the same text code the app uses (PDF, Word, web page).
- "present" = the quoted sentence is there word for word. Spaces, capital letters, apostrophes and words split by a
  line-break hyphen are ignored.
- "not present" = the copy is readable, it talks about the topic (for example "recess"), and the sentence is not in it.
- "could not read" = a scan with no text, a cut-off file, or a page that never mentions the topic (usually a page
  of links, not the handbook). This is never counted as there or as gone.
- "removed in a later copy" = present in one copy, then not present in a later readable copy. We never say "fixed",
  and we never say why.
- If a row's own link has no readable copy, we try the same school's other published handbook links (5 rows).
  `linkUsed` and `otherLink` show when that happened.

## Counts (Nov 28, 2026)
| | rows | findings |
|---|---|---|
| Handbook sentences looked up | 208 | 555 |
| At least one saved copy (a history) | 72 | 340 |
| No saved copy at all | 136 | 215 |
| Saved copies, but none readable | 10 | |
| Sentence present before the law started | 5 | |
| Present in the newest saved copy | 61 | |
| Removed in a later copy | 0 | |

- 163 handbook links were looked up; 51 have at least one saved copy.
- Most rows with a history have only 1 saved copy (59 of 72). Only 2 rows have more than 5 saved copies. One is
  Campbell Union's handbook web page: 24 copies, with the sentence present from Jan 22, 2021 to Aug 13, 2026.
  The other has 18.
- "Present before the law": Campbell Union (defiance), two Illinois District 73.5 rows, and two Woodville rows
  that print the repealed rule (a 2019-20 handbook saved in Oct 2020).
- The Capri (Campbell Union) row on /story: it shows the same recess sentence in all 24 copies of the handbook web
  page. The live finding now points at the PDF link, which has 1 saved copy (Nov 10, 2025: present). The defiance
  row on the web page link agrees with /story on all 5 picked copies (all present).

## Limits
- The Archive saves some schools often and most never. 136 of 208 rows have no saved copy, so "no history" means
  "the Archive never saved it", not "it was never there".
- Most handbook files are new each year (a new link), so a single link rarely spans the law's start date.
  That is why only 5 rows can say anything about before the law.
- A saved copy shows what the file said on that day. It does not show what the school does.
- 0 "removed in a later copy" is a real count, not a missing step: no row lost its sentence in a later readable copy.

## Second check (first 20 handbooks with copies)
A script does this one; no person read the copies.
`npx tsx scripts/history-spot.ts 20` asks the Archive's own timemap list, which must list every picked copy. It
then opens each copy through the Archive's display link (`if_`, not the `id_` link the run used) and checks the
quote's first and last 6 words with a plain search. Result: 29 of 29 copies agree, 0 differ (saved in
`$DATA_DIR/history/spot.json`).

## Re-running (safe to stop and start)
`caffeinate -dimsu npx tsx scripts/history.ts all` runs in tmux. Every Archive answer is cached on disk
(`$DATA_DIR/archive/cache`, shared with docs/ARCHIVE.md) and is never asked for twice. Each step saves after every
handbook. Requests are at least 2 s apart, and a "slow down" (HTTP 429) waits 10 minutes. The first run made 89
lookups and 142 downloads; the re-run used the cache only.

## For the design lane: how to draw the row
1. One dot per checked copy on a date line: filled = present, hollow = not present, gray dashed = could not read;
   draw the law's start as a vertical line labeled with its date.
2. Under it, one plain line: "Seen in saved copies from <firstSeen> to <lastSeen>", plus "There before the law" only
   when `thereBeforeLaw` is "yes".
3. Each dot links to its `archiveUrl` (the Archive's own page), so anyone can check it.
4. No saved copy: show "The Internet Archive has no saved copy of this handbook" and no line. Never say "fixed";
   for a removed sentence say "Not in a later saved copy".
