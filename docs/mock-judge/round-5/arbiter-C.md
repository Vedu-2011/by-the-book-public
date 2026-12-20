# Arbiter Hacks V1 — Judge C, skeptic

## Scores
| Criterion | Score | Reason |
|---|---|---|
| Technical execution (35) | 30 | Real pipeline across 4 states. The checked-in data reproduces every headline number, `npm run reproduce` passes with no AI calls, and there are census, Z3 and trap checks. Points off because the site disagrees with itself (per-law counts 60/20 vs 59/19, repealed-law wording, a stale coverage table). Recall is measured but never shown: 0.71–0.75 for California recess, 0.35–0.42 for defiance. 19 of the 120 headline handbooks come from a rule whose benchmark failed, and 14 more (MN/OK) have no benchmark at all. |
| Innovation and originality (25) | 21 | Strong idea: AI reads, code decides, then two blind readers and a solver check it. The repealed-law finder (a 2026‑27 Compton handbook still citing § 44807.5) is a clever extra. The plain-chatbot comparison is honest, but it is only 20 handbooks. |
| Completeness and polish (25) | 17 | Lots of pages, Spanish, API, map and archive timelines. But I found several real contradictions between pages, the QA crawl and Lighthouse claims are 3 weeks old (Nov 28), and the Spanish `/es/method` still has an English credits table and raw key names. No video yet. |
| Presentation and demo clarity (15) | 11 | The `/judges` page with a source link per number is excellent. But there is a lot of jargon ("planner key", "census card", "according to codex"), the site says "we" while Devpost says "I", the repealed-law headline contradicts its own next line, and there's no demo video. |
| **Total** | **79 / 100** | |

## What I remembered
Charles F. Brown Elementary's page‑19 "Loss of recess may be issued by any staff member" sitting next to § 49056. Also that the numbers really do re-add from the JSON: 1,294 + 388 + 296 + 107 = 2,085 and 76 + 30 + 9 + 5 = 120.

## Claims I traced
| Claim | Where stated | Source / data | Matches? |
|---|---|---|---|
| 2,085 handbooks read (CA 1,294 · IL 388 · MN 296 · OK 107) | Devpost, README, `/`, `/judges` | `counts.handbooksRead` in the 4 index.json files; `/api/v1/stats` | yes |
| 120 handbooks clear (76 / 30 / 9 / 5) | Devpost, README, `/`, `/judges`, `/map`, `/story` | `counts.handbooksWithConflict` in the 4 indexes | yes |
| Schools listed: 7,680 / 2,537 / 595 / 1,020 | README table, `/story` | `counts.schools`; 7,680 CA result files | yes |
| CA recess 59, defiance 19, overlap 2 | Devpost, README, `/`, `/map`, `/story` | checker's current-edition family count = 59/19. Counting raw docIds gives **60/20/78** | yes by family. **But `/method` prints "California recess: 60 today", "California defiance: 20 today"** |
| README: "law-specific counts are distinct handbook IDs" | README | Distinct handbook IDs give 60/20; the 59/19 are handbook families | **no (wording)** |
| IL recess 30 | all | `states/il` results: 30 families | yes |
| 0 marked fixed | Devpost, README | `handbooksFixed` = 0 in all 4 | yes |
| CA recess 20/21 and 18/20; human 6/6 on 28 decided; Wilson 77.3–99.2, 69.9–97.2, 61.0–100 | Devpost, README, `/judges`, `/story` | `bench.json` frozen truePositive/predicted; I recomputed the Wilson intervals | yes |
| IL 22/22 and 21/22; Wilson 85.1–100, 78.2–99.2 | same | `states/il/bench.json` | yes (`/judges` cites only `bench.json` for the IL numbers) |
| Defiance 8/8 on both keys, gate not passed (<10 shared), 94 and 96 decided | Devpost, README | `bench-defiance-suspension.json` gate.passed=false | yes |
| Planner key: 42 of 150 relabelled; Codex key 100 blind | README | `bench.json` keys / labeler counts | yes |
| 550 shuffled passages; 99 clear findings dropped to possible | Devpost, `/how-we-check` | `docs/CENSUS.md` (550 rows; 481 → 382) | yes |
| Census mixes in "three times as many other passages" | `/how-we-check` | CENSUS.md: 391 other rows vs 159 clear rows = 2.5× | **no (overstated)** |
| 402 school-level clear findings (382 CA/IL + 20 MN/OK) | `/`, `/judges`, `/method`, `/how-we-check` | result files: 293 + 89 + 14 + 6 | yes |
| MN 9 / OK 5 confirmed by both readers | README | `states/mn/census.json`: 14 of 17 confirmed, 9 handbooks; OK 5 | yes |
| Plain AI: 0/10 found; with law 10/10, 34/36 on page, 6/10 clean flagged; By the Book 12/12, 0/10 | Devpost, `/` | `baseline.json` handbooks rows | yes |
| $0.0017 vs $0.016 per handbook | `/` | `baseline.json` scale. By the Book's figure is all-law real spend; plain AI's is the recess-only test. Different bases, explained only in the JSON | partly |
| "$2.77 — That is the total AI cost so far" | `/story` | CA ledger alone is $2.77; all 4 states total $3.05 (`/method` lists them separately) | **no** |
| 14 of 1,308 cite § 44807.5, 34 schools; 8 state the rule (30 schools); 6 only cite; 11 after repeal | Devpost, README, `/repealed` sub-lines | `deadlaw.json` totals | yes |
| "14 handbooks… still **print a recess rule** the state repealed" | `/`, `/judges`, `/story`, `/repealed` headline (EN + ES) | only 8 print the rule; 6 only list the section number | **no** |
| (context) 3 of the 8 "printing" files are one Compton Unified district (2026‑27 EN, 2024‑25 EN and ES) and cover 28 of the 30 schools | — | `deadlaw.json` rows | true but not mentioned |
| IL: 0 of 376 cite old 27‑6.3 | README | `deadlaw.json` | yes |
| 24 saved copies back to 2021 (Capri) | `/judges` | `/data/saved-copies.json`: 24 copies, 2021‑01‑22 → 2026‑08‑13, all contain the quote | yes |
| Trap tests 30/32 | `/how-we-check`, README "32 traps" | `trap.json`; reproduce | yes |
| 100 of 119 same-sentence groups agree | `/how-we-check` | `consistency.json` | yes |
| 301 check files covering 335 findings | `/how-we-check` | 301 files + `consensus.json` in `logic/` | yes (count only) |
| Z3 and plain code agree on 761/761 | `/how-we-check` | not found in public-data or docs on a quick look | untraced |
| 1,294 read / 76 conflicts on the CA map | `/map` | county rows add to 1,301 read (76 conflicts); the extra 7 are never explained | **no (+7)** |
| Coverage: 1,582 own + 2,218 district = 3,800 schools read; Amador 11 read | `/method` | `coverage.json`, generated Nov 26 before the final build. Published results show only 2,706 readable schools, and `/map` says Amador is "Not read yet" | **no (stale file)** |
| 45 defiance schools; 9 reported a defiance suspension / 35 none / 1 unknown | `/method` | `suspension/summary.json` | yes |
| "Read on Nov 25", "Checked again Nov 27" (Charles Brown) | `/`, school page | fetchedAt 11‑26 03:20Z and lastChecked 11‑28 00:47Z, both the previous day in Pacific time | yes |
| 1,248-page QA crawl, 0 broken, 2 Spanish pages with English | Devpost, README | `docs/SITE-QA.md`, dated Nov 28 | yes, but 3 weeks old |
| Lighthouse 100 local (Devpost) vs 96 production (README) | Devpost, README | `docs/AUDIT-1.md`: 100 on `/` and `/check`. The 81 first run on a school page goes unmentioned. Production 96 has no file behind it | partly; two different stories |
| Expert quotes (Creswell, London, Thompson, Black) | Devpost, README, `/judges` | `docs/SOURCES.md`: exact words plus a permission date for each | yes (permission is self-recorded) |
| Law text § 49056 (4)(A) | every page | `engine/laws/edc-49056.md`, official text fetched Nov 28 | yes |
| Wording rule | all 16 pages EN + ES, `messages/*.json` | grep for violat / illegal / broke the law / viola / ilegal / incumpl | yes, 0 hits. The only "compliance" is inside Creswell's quote |

**Leftover English on Spanish pages (UI text, not evidence):**
- The `/es/method` credits table is fully English. It is flagged "La lista está en inglés", but it is still UI text.
- `/es/method` shows raw key names: "según codex", "según planner", "según claude".
- The law name "California Education Code §§ 48900(k) **and** 48901.1" appears on `/es`, the `/es` school page and `/es/story`, with the Spanish sentence "Este texto… parece estar en conflicto con … 48900(k) and 48901.1".
- English-style number formatting ("1,308") on Spanish pages. This is minor.

## Cheap fixes (each under 1 hour)
1. **Repealed-law headline** (+1–2 completeness). Where: `/`, `/judges`, `/story`, `/repealed` in EN and ES (messages files). Change "14 handbooks, used by 34 schools, still print a recess rule the state repealed" to "14 handbooks, used by 34 schools, still cite a recess law the state repealed; 8 (30 schools) still print the old rule."
2. **`/method` "60 today → 47 / 20 today → 11"** (+1 technical). Either count by handbook family like every other page (59 / 19), or label it "handbook files (not families)".
3. **`/story` "$2.77 … total AI cost so far"** (+0.5). Change it to "California's AI cost so far" or show $3.05 for all four states.
4. **`/method` coverage table** (+1 completeness). Rebuild `coverage.json` from the published results, or add "crawl of Nov 26, before non-handbooks were removed". Right now Amador shows 11 schools read here but "Not read yet" on `/map`.
5. **`/map` +7** (+0.5). Add one line: "county rows add to 1,301 because 7 handbooks serve schools in two counties", if that is the reason.
6. **`/how-we-check` "three times as many other passages"** (+0.5). Change it to "about 2.5 times as many (391 against 159)".
7. **README "law-specific counts are distinct handbook IDs…"** (+0.5). Change it to "…distinct current handbook families (latest edition per owner), the same grouping as the index."
8. **Internal key names** (+1 presentation). On `/method` EN and ES, replace "checked against codex / planner / claude" with "AI answer key 1 / 2" as `/judges` already does. Translate "and" to "y" in the law name on Spanish pages, and translate or mark `lang="en"` on the credits table.
9. **Devpost honesty lines** (+1 technical, judges reward candor). Add one sentence each:
   - recall: "it catches about 71–75% of the conflicts the keys mark in CA recess, and about 35–42% in defiance";
   - "reader one is Claude, the same model family as the engine";
   - "28 of the 30 repealed-rule schools are one district."
10. **Lighthouse and QA dates** (+0.5). Use one number set in both docs: the Dec 17 production 96/100/100/100. Rerun `tools/site-qa/crawl.ts` so "Nov 28" becomes a December date.
11. **Voice** (+0.5 presentation). The home page says "We read 2,085 handbooks"; Devpost and `/judges` say "I". Pick "I".

## Bigger score gains
1. **Demo video, 2–3 minutes** (+3–4 presentation, and it's required to be eligible; about 4–6 hours). Show Charles Brown: the quote, the PDF at page 19, the law, the logic panel, the live check, and the repealed-law example. Show the `/judges` numbers with their file links on screen.
2. **Fix the defiance benchmark gap or take it out of the headline** (+2–3 technical; about 3–5 hours plus a small AI spend). Label about 30 more hidden defiance passages so both keys share ≥10 clear calls. Or headline "89 handbooks from benchmark-passed rules" and list defiance, MN and OK separately. Right now 33 of the 120 lack a passed benchmark.
3. **One "numbers" source used by every page, plus a site-wide consistency test** (+2–3 completeness/technical; about 3–4 hours). Make `/method`, `/map`, `/story` and `/repealed` read the same family-level counts. Add a Playwright test that checks every page's figures against `check-doc-numbers`, so the 60/59, $2.77/$3.05, 14-print/8-print and coverage-vs-map conflicts can't come back.
