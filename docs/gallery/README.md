# Devpost gallery

Thirty-one screenshots of the real site, made from a local production build of branch `feat/judge-60s` (next + /judges) with
its real data. Each is 1600×1000, light mode, no browser frame. No page was edited for a shot. Numbers come from
`public-data/live/index.json`, `public-data/live/states/il/index.json`, `public-data/live/bench.json`,
`public-data/live/states/il/bench.json` and the archive timeline behind the home page's proof (data date Nov 26, 2026).

| # | File | What the judge is looking at · the number on screen |
|---|---|---|
| 1 | `01-home-numbers.png` | The home page headline: 1,795 school handbooks read in California and Illinois, and 156 have a rule that appears to conflict with state law. |
| 2 | `02-campbell-proof.png` | Capri Elementary (Campbell Union): the exact handbook sentence, page 31 of 85, next to California Education Code § 49056. |
| 3 | `03-saved-copies.png` | The Internet Archive saved that handbook page 24 times since 2021. The sentence is in every copy, before and after the law took effect on Jul 1, 2024. |
| 4 | `04-law-beside-quote.png` | The /story step "Since Jul 1, 2024, state law says": the page-31 sentence beside the law text, and "This is not legal advice." |
| 5 | `05-check-result.png` | /check on a published example, with no typing: 2 passages appear to conflict with California law, the page-31 sentence first. |
| 6 | `06-spanish.png` | The whole site in Spanish: "Se leyeron 1,795 manuales. 156 tienen una regla que parece estar en conflicto con la ley estatal." |
| 7 | `07-accuracy-test.png` | The accuracy test on /method: California recess 19 of 20 and 18 of 20 clear matches right on hidden passages; Illinois 22 of 22 and 21 of 22. |
| 8 | `08-county-map.png` | California county by county: each county shaded by the share of its handbooks with a clear match (1,381 read, 114 appear to conflict). |
| 9 | `09-illinois-school.png` | Illinois: Parkside Middle School (Peru ESD 124), page 19 of 56, next to Illinois School Code 105 ILCS 5/27-715(e). |
| 10 | `10-defiance-school.png` | A second California law: Dixon Montessori Charter's handbook, page 16, next to Education Code §§ 48900(k) and 48901.1 ("willful defiance" suspensions). |
| 11 | `11-judges.png` | /judges, the 60-second page: 1,795 read · 156 appear to conflict · 18 of 20 (the lowest of 4 answer-key checks) · 24 saved copies, each linked to its data file. |
| 12 | `12-phone-view.png` | The Capri Elementary school page on a phone (375 px wide): the law, the quote and the page number. |
| 13 | `13-repealed.png` | /repealed: 14 California handbooks, used by 34 schools, still print a recess rule the state repealed (Education Code § 44807.5, repealed by SB 291 since Jan 1, 2024), with the old rule and the bill in their own words. |
| 14 | `14-first-screen-1440.png` | The home page's first screen on a laptop (1440×900, no scrolling): "154 school handbooks print a rule that appears to conflict with state law." · 1,682 read · 12 of 12 quotes found word for word · Capri Elementary's page 31 beside Education Code § 49056 · "Open the school's PDF at page 31". |
| 15 | `15-first-screen-390.png` | The same first screen on a phone (390 px wide, 2× pixels): the two-line headline, "1,682 handbooks read · 154 appear to conflict.", the page-31 sentence and one line of the law. |
| 16 | `16-who-it-is-for-1440.png` | The first screen on a laptop with "For families reading a school handbook without a lawyer." under the headline. |
| 17 | `17-who-it-is-for-390.png` | The same on a phone: headline, who it is for, both numbers, the page-31 sentence. |
| 18 | `18-how-checked-1440.png` | Capri p.31, "How this was checked" on a laptop: handbook words, law words, the test case, pages 1–85 searched with nothing found, the replay command. |
| 19 | `19-how-checked-390.png` | The same panel on a phone, opened (it starts closed). |
| 20 | `20-same-words-1440.png` | /family page for Capri's sentence: 18 handbooks in 6 districts, earliest school year in our data, the search-lead line, each handbook with its differing words marked. |
| 21 | `21-same-words-390.png` | The same family page on a phone. |
| 22 | `22-two-ways-1440.png` | /method "Two ways to decide": both answer keys, "where the logic check is worse" in full, and the both-must-agree numbers. |
| 23 | `23-home-share-390.png` | The home page below the first screen on a phone: "About 1 in 4 of these sentences appears … in more than one district" (164 of 642). |
| 24 | `24-how-we-check-1440.png` | /how-we-check: seven self-checks, each with its number from a file and a badge (two checkers 747 of 747; drafts agreed fully on 1 of 11 laws; census 382 of 481), the failing ones as plain as the passing. |
| 25 | `25-what-to-do-1440.png` | Capri's card: "What you can do" and the note to copy now sit right under the finding and the law. |
| 26 | `26-phone-law-line-390.png` | Phone first screen: the law (California Education Code § 49056) in one short line under the quote, above the fold. |
| 27 | `27-k8-note-390.png` | A K–8 school's page: "At this school the law covers only recess for kindergarten to grade 6." |
| 28 | `28-home-search-1440.png` | Laptop first screen: the headline (106), the numbers, Capri's page with "Here, “restrict” means cutting the time a student gets for recess.", and the school search box, all without scrolling. |
| 29 | `29-home-nav-390.png` | Phone: the header shows Schools · Check · Map · Method · Data, all on screen at 390; the law line and the restrict line under the quote. |
| 30 | `30-check-logic-390.png` | /check, phone: "How the logic check worked" under the finding: the facts with their words, 4 of 4 made-up students, the test case, 85 pages searched, and both checkers. |
| 31 | `31-how-we-check-106-1440.png` | /how-we-check after the two-readers rule: "The headline counts only findings both AI readers confirmed … 382 today." |

How they were made: a Playwright script (Chromium, 1600×1000, scale 1, light colour scheme, reduced motion; not
committed) against `npx next start` on the local build. /story uses the deck's own H key to hide its buttons. Shot 5 is
the real /check answer for a published example (`/check?example=clear`): the server answers it from the saved results,
so it made no AI call. Shot 12 is a 375×812 phone screenshot (2× pixels) placed on a 1600×1000 background.

Shot 13 was added on Nov 28, 2026 from branch `feat/repealed-ui` (same settings, 1600×1000). Its numbers come from
`public-data/live/deadlaw.json`.

Shots 14 and 15 were added on Nov 28, 2026 from branch `feat/first-screen` (Chromium, 1440×900 at scale 1 and 390×844 at
scale 2, no scrolling). They are the exact pictures given to six fresh readers for the 15-second test (see the handoff).
Their numbers come from `public-data/live/index.json`, `states/il/index.json` and `baseline.json`.

Shots 16 and 17 were added on Nov 29, 2026 from branch `feat/ui-2`: the same first screen with the line "For families
reading a school handbook without a lawyer." under the headline, and the law lines checked against the official text.
Six fresh readers saw these and six saw the same screens without the line; all twelve said what the site does and what
it found (see the ui-2 handoff).

Shots 18–23 were added on Nov 29, 2026 from branch `feat/ui-2` (logic-ui-claude-b.md): the logic-check panel, the
same-words family page, /method's two ways to decide, and the home share line. Every number is read from
public-data/live (logic/, reuse.json) and bench/logic/REPORT.md.

Shots 24–27 were added on Nov 29, 2026 from branch `feat/ui-3` (ui-3-claude-b.md). Every number on 24 is read from
public-data/live (trap.json, consistency.json, logic/), bench/logic, bench/compiler and docs/CENSUS.md; trap tests and
"same words" showed "being rebuilt" because those files were made from the findings before the law fix.

Shots 28–31 were added on Nov 29, 2026 from branch `feat/ui-4` (ui-4-claude-b.md), after the two-readers rule
(106 handbooks: California 76, Illinois 30). 28: the school search on the laptop first screen. 29: the phone header with
short names, all five on screen at 390. 30: "How the logic check worked" on /check for the published clear example,
drawn from the saved check file (no AI). 31: /how-we-check saying the headline counts only findings both AI readers
confirmed.
