# Repealed-law finder ("dead law")

A handbook that still prints a law that is gone is proof nobody updated that page. This finder is $0: no AI calls, only
text patterns over the handbook text we already extracted. Not legal advice.

## Laws it checks (`engine/deadlaw/citations.json`; official text in `engine/laws/`)
| id | Old section | Kind | Replaced by | Since | Official source (read Nov 28, 2026) |
|---|---|---|---|---|---|
| ca-edc-44807-5 | Education Code § 44807.5 (teacher may restrict recess for discipline) | repealed | EC § 49056 (SB 291, Ch. 863, Stats. 2023) | 2024-01-01 | [Official SB 291 chaptered text](https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202320240SB291); see `edc-44807-5-repealed.md` |
| il-105-5-27-6-3 | 105 ILCS 5/27-6.3 (play time) | renumbered ("old number", not a repeal) | 105 ILCS 5/27-715 (P.A. 104-391) | 2025-08-15 | [Official ILGA statute](https://www.ilga.gov/ftp/ILCS/Ch%200105/Act%200005/010500050K27-715.html); see `ilcs-105-5-27-6-3-renumbered.md` |

The California date: SB 291 has no urgency clause and was with the Governor after the interim recess, so it took effect on
January 1, 2024. That comes from the Constitution's Art. IV § 8(c)(2), as explained in the law file. The exact wording of the
repealed section is not on any official page. The phrase pattern uses only the words the Legislative Counsel's Digest and the
Assembly committee analysis share: "restrict for disciplinary purposes the time".

## What counts as a hit
- The old section number (`44807.5`, `44807 .5`; `27-6.3`) or the old rule's phrase, on a handbook page.
- NOT a hit when the 160 characters before or after it say: repealed, formerly, previously, amended, no longer,
  deleted/deletes, eliminated, superseded, replaced, renumbered, SB 291, P.A. 104-391, 27-715 (Spanish: derogado,
  anteriormente, ya no).
- The quote is the sentence around the match (6–60 words, cut to 60 words inside long legal-reference lists). It must pass the
  engine's quote check: it is on the cited page and has no email or phone number.
- `printsRule`: the quote states the rule (it names a teacher or staff) rather than only listing the section among legal references.
- `yearAfterChange`: the handbook's school year starts (taken as August 1) after the law changed. Null when the year is unknown.
- `newerVersionUnread`: same flag as normal findings (`engine/handbook.ts` hasNewerUnreadHandbook).

## Which handbooks and schools
Exactly the live site's picks: the script reads the published per-school results (`public-data/live/results/*.json` and
`public-data/live/states/il/results/*.json`). Those were built by `scripts/build-public-data.ts` with `engine/doc-schools.ts`,
so a handbook counts at the same schools the site shows it at. School totals count each school once, even when several of its
handbooks hit (English + Spanish, or two school years).

## Run it
`npx tsx scripts/deadlaw.ts` → writes `public-data/live/deadlaw.json` (schema: `DeadlawOutputSchema` in `engine/deadlaw/schema.ts`).
Not wired into the site.

## Result (Nov 28, 2026)
- California: **14 of 1,305 handbooks, used by 34 schools, still print Education Code § 44807.5.** 8 handbooks (30 schools)
  state the old rule itself. The rest list it as a legal reference. 11 of the 14 are books for a school year after the repeal.
- Illinois: 0 of 376 handbooks print 105 ILCS 5/27-6.3.
- The first draft of this section said 1,348 and 394. Those were counted before the Nov 28 rebuild that
  dropped device, volunteer and pre-K handbooks (docs/COUNTS.md). `deadlaw.json` and a rerun on Dec 17 both give
  1,308 and 376. On Dec 25 three spam pages were taken out of the California files (docs/COUNTS.md), so it is now 1,305.
- Checked by Claude Code, an AI assistant: 14 / 14 real (`docs/HANDCHECK-deadlaw.md`).
