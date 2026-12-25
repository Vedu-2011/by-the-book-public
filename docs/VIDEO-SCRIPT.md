# Video script — By the Book

## Current narration (about 2 minutes)

### Record-day facts

Read the four live index files and `public-data/live/deadlaw.json` on recording day and update every value before filming. Current checked-in snapshot:

| Claim | Source | Checked value |
|---|---|---:|
| Four-state documents read as text / with a clear finding | four `public-data/live/**/index.json` files | 2,082 / 120 documents |
| CA / IL / MN / OK documents | each state index | 1,291 / 388 / 296 / 107 read; 76 / 30 / 9 / 5 clear |
| Rule-specific CA/IL handbooks | grouped handbook counts in `docs/COUNTS.md` (editions and translations counted once) | CA recess 59; CA defiance 19; IL recess 30 (two CA handbooks overlap) |
| Repealed-law references | `public-data/live/deadlaw.json` | CA: 14 files cite the section among 1,305 distinct scanned files; 8 print the rule for 30 schools; 6 post-repeal files print it, 2 older files print it, 6 others cite only the section; IL: 0 of 376 scanned files cite old section 27-6.3 |
| Recess benchmarks | `public-data/live/bench.json`, `public-data/live/states/il/bench.json` | CA 20/21 planner, 18/20 Codex; IL 22/22 and 21/22; California defiance 8/8 per key, gate not passed (below 10 shared clear calls) |
| Whole-handbook comparison | `public-data/live/baseline.json`, `docs/BASELINE.md` | Plain AI without law 0/10 known in round 1; with exact law 10/10 in round 2; By the Book 10/10; on-page quotes 12/12 vs 34/36; plain AI with law flagged 6/10 clean handbooks |

The CA repealed-law scan counts distinct readable files; the CA index count groups files by link owner (1,291). They are different measures. California and Illinois snapshots are dated Nov 26, 2026; Minnesota and Oklahoma snapshots are dated Nov 28; the combined indexes were generated Nov 30. These figures are bounded tests and counts, not legal conclusions.

### Shots and narration

| # | Screen | Voiceover |
|---|---|---|
| 1 | Capri Elementary handbook, page 31; show the quote, source link, and Education Code § 49056 | This sentence appears in a California school handbook. By the Book puts the sentence beside the law and links to the source, so a person can check both. |
| 2 | Saved-copy timeline for the same page | The Internet Archive has saved copies of this page over time. A capture shows what appeared in that saved copy; it does not explain why the wording changed. |
| 3 | Four-state snapshot | The current snapshot has the text of 2,082 documents, most of them student or family handbooks, and 120 documents with a clear finding across California, Illinois, Minnesota, and Oklahoma. These are document counts, not student counts or legal conclusions. |
| 4 | CA and IL law pages | California checks recess under Education Code section 49056. Its separate willful-defiance check uses sections 48900(k) and 48901.1. Illinois checks recess under 105 ILCS 5/27-715(e). These are separate laws and separate checks. |
| 5 | Repealed-law page / handbook quote | The California scan found 14 files that cite repealed section 44807.5. Eight print the former rule for 30 schools; six are post-repeal files and two are older. Six other files cite only the section number. |
| 6 | Method page with benchmark | The California recess test was right on 20 of 21 clear calls for one key and 18 of 20 for another. The California defiance gate did not pass: both keys were right on eight shared clear calls, below the required ten. These are finite passage tests, not proof the system finds every conflict. |
| 7 | Check a handbook, then a result | AI reads selected passages. Code checks the quote against extracted source text and applies the rule. If the evidence is not enough, the result can stay possible or be left out. This is a tool for review, not legal advice. |
| 8 | End card | I built By the Book so people can inspect the handbook sentence, the source, and the rule together. |

**Video status:** script only; no video has been recorded or published.
