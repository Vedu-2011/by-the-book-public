# Arbiter Hacks V1 — Judge B, engineer

Note: the first judge B run was lost when the job hit its usage limit (its two fixes, shadcn moved to devDependencies and
"four clicks" on /judges, were committed in 25d24b8ad). This is a second fresh judge B on the rebuilt site, Dec 17 night.

## Scores
| Criterion | Score | Reason |
|---|---|---|
| Technical execution (35) | 31 | Real pipeline: crawl, extract, retrieve, structured AI reading, then deterministic `decide()`/`validateReading()`. Code checker and Z3 checker compared. Live check has real SSRF hardening (DNS pinned and re-checked on every redirect). Off: /api/v1/stats rebuilds every result per request; an unknown school page returns 200 with an empty body; 30/32 traps pass and 100 of 119 groups agree. |
| Innovation & originality (25) | 21 | "AI reads, code decides" on legal text, blind two-reader confirmation, Wilson intervals, repealed-law scan with Wayback captures. The core idea (LLM checks text against statute) is not new. |
| Completeness & polish (25) | 21 | Four states, EN + ES, public API and MCP tools, CSV/JSON downloads. But /data said California only and had no MN/OK files, /es/method credits are English, some dates stale. |
| Presentation & demo clarity (15) | 11 | /judges is a strong 60-second path. README first screen stacks 120 / 106 / 89 / 9 / 5 in one paragraph. |
| **Total** | **84 / 100** | |

## What I remembered
The page-19 "Loss of recess may be issued by any staff member…" next to EdC § 49056 with a working link to the PDF, and
/how-we-check saying "3 pass · 3 do not all pass" in public.

## What I checked
- Read README, DEVPOST-arbiter, app/api/check/route.ts, lib/ui/check.ts, engine/check/network.ts, engine/decide, app/api/v1/stats, lib/api/data.ts, school page.
- Tests: engine, recess-precision, api rate-limit, api four-states: 4 files, 87/87 pass.
- `scripts/check-doc-numbers.ts`: 0 mismatches.
- ~30 EN + ES pages and every /data/*.json linked from /judges return 200. /nonexistent 404. /school/00000000000000 200 with empty body.

## Cheap fixes it raised
1. /data says "California schools" but lists IL files and no MN/OK.
2. /judges "Data from Nov 26" but MN/OK are Nov 28.
3. /es/method credits list in English.
4. DEVPOST-arbiter says local Lighthouse performance 100; README says production 96.
5. /how-we-check "1 have no number yet".
6. /check "every California handbook" (four states).
7. README "The number" line too dense; "106 census-confirmed" reads like a new subset.
8. "I" (Devpost, /judges) vs "we" (site).
9. Unknown school id returns 200 + blank body.

## Bigger issues it raised
/api/v1/stats ~2.5 s warm (CDN hides it); census readers kappa 0.69 and both are AI; 2 trap fails (document-level
exception); recall not measured; /method ~444 KB HTML; CA defiance counted in 120 though its gate did not pass.
