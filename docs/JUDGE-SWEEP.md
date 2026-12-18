# Judge sweep 4 — finished Dec 17

## Dec 17 results (Dec 17, 2026, 5:50–7:00 PM PT; spend $0)

Production [getbythebook.vercel.app](https://getbythebook.vercel.app/) was crawled again with headless Chromium at 390 × 844, read-only (only GET/HEAD allowed). Production counts are unchanged since Dec 6: CA 76, IL 30, MN 9, OK 5 = 120 current handbook families; 2,085 handbooks read.

| Check | Result |
|---|---|
| Pages | 68 of 68 navigations returned 200 (34 routes × English and Spanish: home, how-we-check, judges, method, map, 4 state pages, check, story, repealed, Charles F. Brown's page, the saved clear example and the same 20 sampled school pages as Dec 6). Slowest 0.83 s. 0 over 3 s, 0 sideways-scrolling, 0 uncaught page errors, 0 uses of "maybe/maybes". |
| Links | 611 distinct targets from those pages plus the public repo home and README (512 on our own site, 99 outside). 593 returned 200 to a plain request. 18 did not; after rechecking each in a real browser: 2 are really broken (below), 14 sit behind a robot check (Cloudflare or similar) that a person gets past, and 2 only failed on this computer's certificate list. |
| Public clone | Anonymous clone of [`5acd18b3`](https://github.com/Vedu-2011/by-the-book-public/tree/5acd18b37af820b186fb5e4c24e0d0cc0e88c519) (still the newest public snapshot) on Node 26.3.0 / npm 11.16.0 with no project secrets: `npm ci` passed, `npm run reproduce` exit 0 (30 of 32 traps pass; both misses are recorded). Full unit suite: 1,354 passed, 1 failed, 2 skipped. The one failure was the California recess property test hitting its 120-second limit on a heavily loaded machine (it needs about 2 minutes of CPU); the same suite on the main repo passed in full (1,406 passed, 1 skipped) once that limit was raised to 600 seconds. `npm audit`: 5 findings (1 critical, 4 moderate) in two dev-tool chains: `cross-spawn` (Windows-only, used by dev tools) and `minimatch` under `shadcn`/`ts-morph`. Not in the running site. |

Really broken links:

1. **The Illinois § 27-6.3 link on `/repealed`** (also `public-data/live/deadlaw.json`, `engine/deadlaw/citations.json`, `engine/laws/ilcs-105-5-27-6-3-renumbered.md`). The old `fulltext.asp?DocName=` address returns the state's "Error" page. The same text (“Sec. 27-6.3. (Renumbered) … 105 ILCS 5/27-715 by P.A. 104-391”) is at the new address `https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-6.3.htm` (loads, read Dec 17).
2. **tsx's home page on `/method`** (`docs/CREDITS.md`): `tsx.is` now shows a parked-domain ad page. The project's own address is `https://tsx.hirok.io` (loads, read Dec 17).

Behind a robot check (people can open them): the California legislature site (7 links), tnsosfiles.com (Tennessee), npmjs.com (3), and three school or district pages. These cannot be checked automatically; if one matters for the video, open it in a normal browser first.

Public README problems (all confirmed on the Dec 17 clone):

- The CI badge and "CI" workflow link point at the private repo and return 404 when signed out.
- `prompts/RESEARCH-NOTES.md` is linked but exists in neither the public nor the private repo. The sentence it supports is also out of date: the saved California recess text was replaced with today's official text on Nov 28 ([law audit](LAW-AUDIT.md)).
- No Node version is named. The tools need Node 22.12 or newer (vitest 5.1.2: `^22.12 || ^24 || >=26`).
- It leads with Capri Elementary, while the home page, story and saved checker example use Charles F. Brown Elementary (page 19, § 49056).
- Charles's handbook is not in `docs/SOURCES.md`.

Fixes for these are on `fix/judge-sweep` (see the handoff). The public repo itself needs a new snapshot afterwards (`scripts/public-copy.sh`); that push is outward-facing and waits for Vedhanth.

## Mock judges, round 4 (refreshed Dec 17)

Nine drafts in [`mock-judge/round-4/`](mock-judge/round-4/BRIEF.md): FRONTIER//26 SHIP (Technical 25, Innovation 20, Impact 20, Presentation 20, Problem 15), Arbiter General track (Technical execution 35, Innovation & originality 25, Completeness & polish 25, Presentation & demo clarity 15) and GenHacks (Impact, Technical, Creativity, Presentation at 25 each). Judge A skims, B reads the code, C checks claims. Production, counts, links and the public clone all matched the Dec 6 evidence the drafts were written from, so the scores stand. They are mock estimates, not predictions.

| Event | A (skim) | B (engineer) | C (skeptic) |
|---|---:|---:|---:|
| FRONTIER//26 SHIP | 74 | 77 | 71 |
| Arbiter General | 70 | 79 | 72 |
| GenHacks | 75 | 78 | 72 |

### Top 5 fixes by points gained

| # | Fix | Points | Owner | Status |
|---|---|---:|---|---|
| 1 | Record the 2–3 minute demo video from one example (Charles F. Brown, page 19). Every judge file marked its absence. | +3–6 presentation | Vedhanth + planner (script and clips are in the submission-pack branch) | Open |
| 2 | One sentence that names the three counts: 120 handbook families (home), 402 school rows (`/how-we-check`, `/method`) and 382 census-confirmed CA/IL rows. Today both methodology pages call 402 the headline while the home page shows 120. | +2–4 technical / presentation | Site copy owner (`messages/*`, `app/method`, `app/how-we-check`) | Open |
| 3 | README and write-up lead with the same example the site uses, no dead links, Node named. | +1–3 presentation / completeness | tab5 (README) · Arbiter write-up owner (`docs/DEVPOST-arbiter.md` still leads with Capri) | README fixed on `fix/judge-sweep`; public snapshot still to republish |
| 4 | English left on Spanish pages: draft-rule summaries for CT/NJ/TN/WV, benchmark introductions and trap explanations. | +1–2 completeness | Spanish strings owner (`messages/es`) | Open (not rechecked in depth Dec 17; Dec 6 list below) |
| 5 | Dependency audit: `npm audit fix` clears `cross-spawn` and `minimatch` in dev tools. | +1–2 technical | Lead (lockfile is shared) | Open |

## Dec 6 evidence (history — superseded by the Dec 17 results above)

Checked Dec 6, 2026 PT on [production](https://getbythebook.vercel.app/) following the scope-label release at main `cb90bf3f9`, and on the [public snapshot at `5acd18b3`](https://github.com/Vedu-2011/by-the-book-public/tree/5acd18b37af820b186fb5e4c24e0d0cc0e88c519). The public snapshot predates parts of the live demo.

## 1. Production and public links

At 390 × 844 CSS pixels, 68 of 68 page navigations returned 200. None exceeded 3 seconds, overflowed horizontally, or emitted an uncaught page error. The slowest were the [sample California school](https://getbythebook.vercel.app/school/31668030129080) at 1.01 s and the [sample Oklahoma school](https://getbythebook.vercel.app/ok/school/41-I054%3A110) at 0.99 s. These are one headless Chromium run's navigation-to-load times. See the [route list and school sample](mock-judge/round-4/sample.md).

The browser opened the clear-example URLs from the judges pages. Mutating requests were blocked in Chromium, so this pass verifies that both routes load and the published sample is offered. Opening the clear-example URL in an unrestricted browser automatically starts the saved replay. Source inspection at `cb90bf3f9` confirms that the published-handbook path returns saved results before the live AI and quota logic. Spend was $0.

The crawl collected 609 distinct HTTP targets from production anchors, stripping fragments. The paced follow-up also covered public README targets. It checked robots.txt, cached responses and spaced requests to the same host at least one second apart. The run paused after logging 215 target results. The links below are confirmed issues from that checkpoint. The complete link totals and the round-4 scoring are pending.

| Where | Finding |
|---|---|
| Public README | The CI badge image and the workflow link point at the private repo and returned 404 when signed out. The relative research-note link also points to a file absent from the public snapshot. [CI badge](https://github.com/Vedu-2011/by-the-book/actions/workflows/ci.yml/badge.svg?branch=next) · [Workflow](https://github.com/Vedu-2011/by-the-book/actions/workflows/ci.yml) · [Missing research note](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b37af820b186fb5e4c24e0d0cc0e88c519/prompts/RESEARCH-NOTES.md) |
| Old Illinois statute link | The old § 27-6.3 URL returned 404 to the range probe. The source catalog already lists the renumbered § 27-715 and P.A. 104-391, which can support the historical explanation. [Old URL](https://www.ilga.gov/legislation/ilcs/fulltext.asp?DocName=010500050K27-6.3) · [Source catalog](SOURCES.md) |

### Counts

The live download endpoints matched the checked-in `public-data/live` CA index and the IL, MN and OK state indexes on all four count fields. The state pages, home, map and judges page showed the corresponding headline counts. [CA index](https://getbythebook.vercel.app/data/index.json) · [IL index](https://getbythebook.vercel.app/data/il-index.json) · [MN index](https://getbythebook.vercel.app/data/mn-index.json) · [OK index](https://getbythebook.vercel.app/data/ok-index.json)

| State | Schools in index | Handbooks read | Current handbook families with a clear finding | School-level clear finding rows |
|---|---:|---:|---:|---:|
| CA | 7,680 | 1,294 | 76 | 293 |
| IL | 2,537 | 388 | 30 | 89 |
| MN | 595 | 296 | 9 | 14 |
| OK | 1,020 | 107 | 5 | 6 |
| Total | 11,832 | 2,085 | 120 | 402 |

The copy on both languages of `/how-we-check` and `/method` calls 402 the headline or home-page total. The home headline counts **120 current handbook families**. The API reports **402 school-level clear finding rows** across the four states. The census card reports **382 of 481 CA/IL school finding rows** confirmed by both AI readers. The confirmed rows form a subset of the 402. All three figures reconcile once their units and scope are stated. [Counting rules](COUNTS.md) · [Stats API](https://getbythebook.vercel.app/api/v1/stats) · [Census card](https://getbythebook.vercel.app/how-we-check)

### Showcase and Spanish copy

- Home, `/story` and the saved clear example on `/check` now point to Charles F. Brown Elementary, page 19. The school page identifies the source as its own handbook. The judges page names Charles for the checker and separately names Capri for the saved copies, with a direct link to Capri's evidence. That archive link matches its description. The public README and Arbiter draft still lead with Capri, and the Charles PDF is in `public-data/live/results/09619296005599.json` but absent from `docs/SOURCES.md` at the audited production commit. Add it before naming Charles in submission copy, and identify Capri as the separate archive example. [Story](https://getbythebook.vercel.app/story) · [Judges](https://getbythebook.vercel.app/judges) · [Charles school page](https://getbythebook.vercel.app/school/09619296005599) · [Source catalog](SOURCES.md)
- `/es`, `/es/method` and `/es/story` show English summaries for the four draft rules for CT, NJ, TN and WV. `/es/method` and `/es/story` have English benchmark introductions. `/es/method` also has untranslated parts of the answer-key provenance. `/es/story` step 2 leaves the fictional third-grade example and its grade assumption in English. `/es/how-we-check` leaves the two trap explanations for document context and teacher-only suspension in English. Keep original handbook and law quotations as source evidence. [Home](https://getbythebook.vercel.app/es) · [Method](https://getbythebook.vercel.app/es/method) · [Story](https://getbythebook.vercel.app/es/story) · [How we check](https://getbythebook.vercel.app/es/how-we-check)
- No sampled text contained “maybes.” The MN/OK write-up explicitly says the states lack a separate accuracy benchmark. [Public Arbiter draft](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b37af820b186fb5e4c24e0d0cc0e88c519/docs/DEVPOST-arbiter.md)
