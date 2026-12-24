# Hand-check — repealed-law finder (Nov 28, 2026, Claude Code, lane claude-d)

Source: `public-data/live/deadlaw.json` from `npx tsx scripts/deadlaw.ts` (commit on feat/deadlaw). The prompt asked for the 20
hits that cover the most schools. There are only **14 hits in all** (14 handbooks, all California), so all 14 are checked.
Illinois: 0 handbooks print 105 ILCS 5/27-6.3, so there is nothing to check there.

How I checked: I read the page text around each quote (about 300 characters before and 200 after) in `DATA_DIR/text/<id>.jsonl`,
and I confirmed every handbook link still opens (HTTP 206, Nov 28, 2026).
"Real" = the handbook prints EC § 44807.5 (repealed Jan 1, 2024) as a current rule or as a current legal reference, and no
words nearby say it was repealed or replaced.

**Score: 14 / 14 real.** That is at least 18 of 20, so the patterns stay as they are.

| # | Handbook (id) | Schools | Page | Kind of hit | Verdict | Why |
|---|---|---|---|---|---|---|
| 1 | Compton Unified 2026-27 parent-student handbook (a1fcf11bd76e3018) | 28 | 62 | states the rule | real | "Recess Restrictions [EC § 44807.5] A teacher may restrict for disciplinary purposes…" printed as a current rule in the 2026-27 book. |
| 2 | Compton Unified 2024-25 parent handbook, English (cd515e7508a3f66b) | 28 | 57 | states the rule | real | Same rule word for word; the 2024-25 book came out after the repeal. |
| 3 | Compton Unified 2024-25 parent handbook, Spanish (d757c89748798e79) | 28 | 64 | states the rule | real | Spanish copy of #2: "[EC § 44807.5] Un maestro puede restringir con fines disciplinarios el tiempo de recreo…". |
| 4 | Sequoia Union Elementary 2025-26, Spanish (06a79c94ebfeb3c7) | 1 | 50 | legal reference | real | The BP 5144 legal-reference list still names "44807.5 Restricción del recreo" as a current source. |
| 5 | Woodville Elementary 2019-20, English (13ca561cbe92f390) | 1 | 21 | states the rule | real | "4.4 RESTRICTION A teacher may restrict… (E.C.44807.5)". An old book from before the repeal, but the site still uses it, and the 2025-26 book (#8) prints the same rule. |
| 6 | Valley Los Banos Community 2026-27 (311b63f90e4eff48) | 1 | 54 | legal reference | real | BP 5144 legal references list "44807.5 Restriction from recess" in a 2026-27 book. |
| 7 | Sequoia Union Elementary 2025-26, English (35ab02f66120c602) | 1 | 44 | legal reference | real | Same list as #4, in English. |
| 8 | Woodville Elementary 2025-26 (467f7a58dbf1bb4d) | 1 | 27 | states the rule | real | "RESTRICTION A teacher may restrict for disciplinary purposes the time a pupil… (E.C.44807.5)" in the 2025-26 edition. |
| 9 | Hope Elementary 2026-27, Spanish (5a3ab46815e82354) | 1 | 20 | states the rule | real | "Un maestro puede restringir con fines disciplinarios el tiempo… para el recreo. (E.C.44807.5)". |
| 10 | Hope Elementary 2026-27, English (a2a52a42286d5ae3) | 1 | 20 | states the rule | real | "A teacher may enact a 5 minute time out for disciplinary purposes during recess for TK-6th grade. (E.C. 44807.5)". The English copy softened the rule, but it still cites the repealed section as its basis. |
| 11 | Sequoia Union Elementary 2022-23, Spanish (bd8b08e8da572587) | 1 | 39 | legal reference | real | Same list as #4. An old book (2022-23) the site still attaches. |
| 12 | Valley Merced Community 2026-27 (cdf7852bcabe3fa2) | 1 | 53 | legal reference | real | Same BP 5144 list as #6. |
| 13 | Valley Atwater Community 2026-27 (d10a0acd1e113210) | 1 | 54 | legal reference | real | Same BP 5144 list as #6. |
| 14 | Woodville Elementary 2019-20, Spanish (d722686395de4259) | 1 | 21 | states the rule | real | Spanish copy of #5. |

Correctly left out (read by Claude Code, not hits): 6 handbooks print the old rule's words only to say SB 291 deleted it
("Pupil Rights - Recess SB 291 - This bill deletes the authority…", "SB 291 adds Education Code section 49056 and repeals
Education Code section 44807.5"): 4c172172ad081069, cd80e8e30861f8a5, f9484c800127f0da, b521b23a29900098, 5162114325a13bd5, bb36f40d5b3e3d4f.

Caveats for the planner:
- 30 of the 34 schools come from rows that state the rule itself (#1–3, 5, 8–10, 14). The other 4 schools are in a
  legal-reference list only (#4, 6, 7, 11–13): real, but weaker as an example.
- The three Compton books are one handbook series covering the same 28 schools. `schools` totals count each school once.
- Two Woodville rows (#5, #14) and one Sequoia row (#11) are older books from before the repeal. The site still attaches them, so they count;
  `yearAfterChange` is false on those rows.
