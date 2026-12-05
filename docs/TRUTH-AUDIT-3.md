# Truth audit 3 — the four-state site and write-ups (Dec 1, 2026)

Fresh-eyes read by claude-d (Tab 3), $0, read-only. I find; the owners fix. Nothing here changes a site, data or
write-up file.

**What I read**
- **Live site:** https://getbythebook.vercel.app = main a4dccc43e, fetched Dec 1.
  - Pages: home, /judges, /method, /how-we-check, /story, /repealed, /check, /map, /il, /mn, /ok, and 3 school pages
    per state (one clear, one possible-only, one with nothing found). Each in English and Spanish, as text.
  - The main pages also in a headless browser at 375px and 1440px, with a check for sideways overflow. Screens are in
    [mock-judge/round-3/screens/](mock-judge/round-3/screens/).
- **Data:** the four index files on origin/main (CA 1,294/76 · IL 388/30 · MN 296/9 · OK 107/5) and the data files each
  page names.
- **Write-ups:** README.md and docs/DEVPOST-{arbiter,genhacks,teens-in-ai}.md on origin/feat/quality-3-codex 923ebb92a.
  That branch is already merged into next (e40e5c499), so it is the same text as next.

**Checked and right**
- **Headline:** 2,085 read · 120 on home, /es, /judges (both lines), /il, /mn, /ok equal the four index files.
- **Rules table:** 59 / 19 / 30 / 9 / 5.
- **Totals:** /how-we-check "402" = 293 + 89 + 14 + 6 clear findings. The census "382 of 481" is right.
- **AI spend:** /method $2.77 / $0.10 / $0.16 / $0.02 = the index files.
- **Logic files:** "286 check files" = 286 files in public-data/live/logic on main.
- **Archive:** "24 saved copies … back to 2021": 24 dates listed, the first Jan 22, 2021.
- **Benchmark:** the /judges benchmark lines (20/21, 18/20, 22/22, 21/22) = bench.json and states/il/bench.json.
- **Wording:** no "illegal", "violation" or "non-compliant" in our own words on any page. "illegal" and "violating" appear
  only inside handbook quotes.
- **Names:** no staff names.
- **Layout:** no page scrolls sideways at 375px or 1440px.

## 1. Live site

Owner tabs: **claude-b** = UI and messages (Tab 2); **lead** = engine, logic, baseline, API (Tab 1); **Tab 4** = MN/OK
data; **Tab 5** = citations/deadlaw; **Tab 6** = write-ups, reuse/consistency/trap.

Severity: **A** = an expert could call it false · **B** = contradiction or unit mix-up a careful reader will catch ·
**C** = polish.

| # | Sev | Page | Exact words | What is true (file) | Owner |
|---|---|---|---|---|---|
| 1 | A | home, /judges (item 4), /story, /repealed headline, /es same | "14 handbooks, used by 34 schools, still print a recess rule the state repealed" | `deadlaw.json` totals: 14 handbooks *cite* § 44807.5 (34 schools). Only **8 print the rule (30 schools)**; 6 only list the section number. Of those 8, **2 are pre-repeal copies** (`yearAfterChange: false`), so **6 files print it for a school year after the repeal** (these are files, not grouped handbooks: they include English and Spanish copies and editions of Compton's). /repealed's second line says so, but every headline says all 14 "still print" it. | claude-b (wording) + Tab 5 |
| 2 | A | /repealed | "Out of 1,308 California handbooks we read." | Both numbers are right but count different things. `scripts/deadlaw.ts` scans 1,308 distinct readable files. The headline 1,294 is the index's count of handbooks by link owner, a separate measure (`docs/COUNTS.md`; grouping the California school results gives yet another number, 1,264). It is not "1,308 minus duplicates". No line on the page explains the difference (open since round 2). Keep 14 of 1,308 and name each number's source and unit. | Tab 5 + claude-b |
| 3 | A | /method "Compared with the simple ways", /es same | "would open 719 handbooks to find the **75** that appear to conflict" · "…349 … the **37**" · "…210 … the **42**" | The saved search (`baseline.json` `search`) predates the law fix and the two-readers rule, but these are **not** the same unit as the home rules table (59 / 19 / 30). `searchCounts()` in `scripts/baseline.ts` counts single files that contain the word and have a clear finding. The home table groups editions and counts handbooks whether or not they contain the word. So a rebuild will not give 59 / 19 / 30. Rebuild the search on today's findings and label the unit ("files with the word"), or date the block by its saved search (before the Nov 29 law fix). `npm run reproduce` passes it only because it replays the saved search. | lead (baseline) + claude-b |
| 4 | A | /method "Two ways to decide" table and the "Where the logic check is worse" text | "California defiance, second set 10/10 (72–100%) …" · "Defiance 2 (codex key) catches 13 conflicts against today's 14" | Same page, plain-AI section: by the book **8 of 8** on that set (`baseline.json`, after the Nov 29 law fix; `bench-defiance-suspension.json`). The table is read from `bench/logic/REPORT.md` (last changed Nov 29, 11:47), whose "today" column still says 10/10. The "worse" sentences are read from `docs/LOGIC.md`. Both are older than the saved engine answers I updated on Dec 1 (d5379bb65). (`logic/consensus.json` feeds a different block, which is hidden today.) Rerun the logic report on today's saved answers, or say which saved answers it uses. | lead |
| 5 | A | /method `twoWays.tableIntro` | "the answer keys were made by AI readers (Claude, Codex and a planning AI, also Claude) that did not see either answer" | `bench.json` keys: the planner key has 42 of 150 labels "relabelled Nov 25 … not blind". /method itself says so 30 lines higher. | claude-b / lead |
| 6 | A | /il/school/480723230262002 (Dunlap) and others | "Possible match" on the quote "Disciplinary Measures 37 Corporal Punishment 38 Lunch/Recess/After School Detention 38 In-School Suspension 38". The ready-to-send note quotes this table of contents to the school. | It is a table-of-contents line, not a rule. Before the census it was published as **clear**. Now it is a "maybe", but the note still tells a parent to ask the school about it. A census-demoted row that is a ToC line or a heading should not offer a note (or should be dropped). | lead (engine) + claude-b (note) |
| 7 | A | /mn/school/01160101000000 (Pillager); also 07090155000000 | "One sentence in this school's handbook appears to conflict with Minnesota law." Quote: "A school district or charter school must require school staff to make a reasonable attempt to notify a parent or guardian within 24 hours of using recess detention." | The handbook **restates the law word for word** (§121A.611(e)). Showing it as a possible conflict, with a header that says "appears to conflict", is the easiest thing on the site for an expert to mock. | Tab 4 (MN data) + lead (engine) |
| 8 | B | state school pages (/il, /mn, /ok) with only possible matches: Dunlap, Pillager, WILSON ES | "4 sentences in this school's handbooks **appear to conflict** with Illinois law." (all 4 are "Possible match") | California's page for the same case says: "One sentence … **might conflict** with state law. Our checks couldn't confirm it, so treat it as a maybe." (/school/38684786062053). `components/state-pages.tsx` uses the clear wording for possible-only schools. | claude-b |
| 9 | B | /mn, /ok (and /es) | "9 handbooks with a **clear match**" directly under "Our accuracy test hasn't passed yet, so **treat these as maybes**"; school cards say "Clear match". | Planner decision Nov 30: MN/OK follow the census rule (clear = both blind readers confirmed: MN 14/17, OK 6/11), so they should not be called maybes. claude-b is fixing this in ui-5. | claude-b (ui-5) |
| 10 | C | /mn, /ok, /il | "I read 296 Minnesota handbooks" · "I'm reading … the same way I read California's" then "**Our** accuracy test" on the same page. Home, /method, /check say "We read". | Consistency, not a rule: the "I" rule covers scripts, Devpost text and video narration, not the site. But one page shouldn't switch voice between two lines. Pick one voice per page (or site-wide). | claude-b |
| 11 | B | /api/v1/stats | Lists only CA and IL (76 + 30 = 106). | The site says 120 from four states. The lead is fixing this (four-states-api). | lead |
| 12 | B | /method "How many schools we could check" | "So far: 1,294 handbooks read, 76 with a rule …" + "Start from the state's public list of schools that teach any of grades TK to 6" | This is California only, with no state named, on a four-state site. A reader may take 1,294/76 as the total. Label it "California". | claude-b |
| 13 | B | /method credits | Data sources: CDE directory, ISBE directory, CA/IL laws only. | No Minnesota or Oklahoma school directory and no MN/OK law text in the credits list (GenHacks requires every data source). Same gap in the write-ups' "Built With" / "Tools used". | claude-b (credits file) + Tab 6 |
| 14 | B | /method, /story, /es/method | "Tested on 100 hidden passages … a person labelled the 41 practice passages." Next block: "Practice passages: 28". | `bench.json`: 89 of 100 hidden passages scored (11 skipped). The person labelled 41. 6 were excluded before scoring (for example a pre-2024-25 handbook), and of the 35 scored, 28 were decided and 7 unclear. Both are true but unexplained side by side (round 2 item, still open). | claude-b |
| 15 | B | /method "Labels by Vedhanth" | "100% (6 of 6)" | `bench.json` human matrix: clear → conflict 6, unclear 1. 6 of 7 if "unclear" counts (round 2 item, still open). | lead + claude-b |
| 16 | B | /how-we-check, /method | "The headline counts only findings both AI readers confirmed …: 402 today." | The headline is **120 handbooks**; 402 is **findings**. Report them separately: 402 counts clear finding rows across school results (including older editions such as a 2024–25 copy), while the 120 headline counts current handbook groups (`docs/COUNTS.md`). Give them as two separate totals, and don't say the 402 come from the 120 (some rows are from older editions the headline does not count). For example: "402 clear findings on school pages; for each, both AI readers said 'conflict' about the census passage it matches (one census passage can stand for several school results or editions; it matches by handbook, rule and page, not by the exact quote shown; `docs/CENSUS.md`). Separately, the headline counts 120 current handbooks." Also, "Census check … 382 of 481" leaves out MN (14 of 17) and OK (6 of 11), and "three times as many other passages" makes readers multiply 481 by four. The CA/IL census had 159 distinct clear passages (covering 481 findings) plus 391 other passages = 550 rows. Illinois ran out of other passages to add. Give that make-up. | claude-b |
| 17 | C | /how-we-check | "Trap tests — No number yet … Being rebuilt" · "Same words, same answer — No number yet" | True on main today. On next (e40e5c499) Tab 6 rebuilt both files, and their `sourceFindingsGeneratedAt` matches the CA/IL indexes, so the next main release fixes these badges with no page change. After release, check that they show numbers. | whoever releases next to main |
| 18 | C | /story, school pages ("How this was checked" panel) | "Two separate checkers must agree before this is shown." | Inside the panel this is true: `howChecked()` shows the panel only when the Z3 solver agrees. But a reader can take "this" to mean the finding, and the two checkers do not gate findings (the engine plus both blind readers do; `docs/LOGIC.md`). Say "before this panel is shown". | claude-b |
| 19 | B | home, /judges, /il | "Counted from data checked on Nov 26, 2026" · "Data from Nov 26, 2026" | MN and OK `dataDate` is 2026-11-28. The four-state headline needs both dates or "Nov 26–28". | claude-b |
| 20 | B | /ok/school/58-I023:135 (WILSON ES) | "Grades PK to K … This law covers grades K–5; this school has grade K." Handbook: "Upper-Elementary-2026-2027-Student-Handbook.pdf". | The Oklahoma law covers *full-day* kindergarten. A PK–K school is matched to an *upper-elementary* handbook. Worth a person's look at the school → handbook match. | Tab 4 |
| 21 | C | /es/method | "Tested on 80 hidden passages against 2 independent AI answer keys; the keys decided 75 and 76 of them." · "planner (Claude Fable 5.2, relabelled Nov 25 after an alignment error; not blind)" | English on the Spanish page. | claude-b |
| 22 | C | /es/il/school/170540610042001 (logic panel) | "Caso de prueba A student in grade 3 broke a class rule (for example, talking out of turn) …" | The test-case sentence is in English. | lead (logic text) + claude-b |
| 23 | C | home rules table, /es | "NJ", "TN", "WV" in the State column next to "California", "Connecticut". Spanish: the Connecticut draft title is in English. | Use full state names; translate the CT title. | claude-b |
| 24 | C | home at 375px | The "Schools" nav item is highlighted on the home page. | Home is not the Schools page. | claude-b |
| 26 | B | home "One finding you can check yourself" (Capri), /es same | "Here, “restrict” means cutting the time a student gets for recess. The law’s words for each student: “shall not be denied recess.”" | The handbook says *restrict the time*; the law says *denied*. Reading "restrict" as "deny" is the project's reading, and it is a fair one, but the page states it as fact. Say "I read 'restrict' as …" (mock judge GenHacks C). | claude-b |
| 25 | C | OK result docs (e.g. 55-G004:930) | title "ASTEC Elementary School Student Handbook **2024-25**", schoolYear 2026-27, URL "2026-2027". | The title comes from the PDF metadata. It isn't on a page I read, but an expert who opens the data file will ask. | Tab 4 |

## 2. Write-ups (README.md, docs/DEVPOST-*.md on feat/quality-3-codex = next)

| # | Sev | Where | Exact words | What is true (file) | Owner |
|---|---|---|---|---|---|
| W1 | A | README "Results" | "Defiance now has a separate frozen-set gate: both blind AI keys scored 10/10 clear calls (100% …), on 94 and 96 decided passages." | `bench-defiance-suspension.json` (next d5379bb65): **8/8 and 8/8; gate NOT passed** ("only 8 clear calls … need 10"). The sentence reads as a pass. | Tab 6 |
| W2 | A | README line 90 | The "print the current counts" `node -e …` command | It **crashes**: it reads `b.scores["practice-ai"]`, and bench.json's keys are `human`, `planner`, `codex`. I ran it: TypeError. | Tab 6 |
| W3 | A | README, Arbiter, GenHacks, Teens ("AI-reader practice set 6/6") | "6/6 … on the AI-reader practice set"; README: "the AI practice reader labeled 41 of 50 items" | `bench.json` key `human`: kind **person**, labeler Vedhanth. /method says "Labels by Vedhanth". The write-ups call a person's labels AI. | Tab 6 |
| W4 | A | all four, top block and Results | "120 **findings** appear to conflict" · "**14 Minnesota and Oklahoma** findings/results" | 120 and 9 + 5 = 14 are **handbooks**. Minnesota alone has **14 clear findings** (and OK 6), so "14 MN and OK findings" is wrong both ways. Say "120 handbooks" and "14 Minnesota and Oklahoma handbooks". | Tab 6 |
| W5 | A | all four | "Minnesota and Oklahoma … shown as **maybes** until their accuracy tests pass" | Planner Nov 30: MN/OK follow the census rule (both blind readers confirmed: MN 14/17, OK 6/11). The site shows "Clear match" on their school pages. Match the wording to "ui-5 live". | Tab 6 (after ui-5) |
| W6 | A | GenHacks, Teens, README "More current evidence" | "8 state the former rule, covering **34** schools" | `deadlaw.json`: 8 handbooks print it, covering **30** schools (34 is all 14). Round 2 item, still open. | Tab 6 |
| W7 | A | GenHacks, README | "These endpoints are **not yet deployed** on the current production site" | `/api/v1/stats` returns 200 on production (fetched Dec 1). Round 2 item, still open. | Tab 6 |
| W8 | B | all | "106 … benchmark-supported **handbook families**" · "59 recess and 19 defiance families" | The headline counts handbooks with editions and language copies of the same handbook grouped (counting separate files gives 78 / 60 / 20 for California; `docs/COUNTS.md`). The write-ups call those groups "handbook families", but the site uses "family" for /family pages, which group similar *sentences*. That is a different idea. Say "handbooks (editions and translations counted once)" and keep "family" for /family. Also, "benchmark-supported" is not true for all 106: 17 are California defiance-only, and the defiance benchmark has not passed (`bench-defiance-suspension.json`). Say the 106 are confirmed by both census readers, and use "benchmark passed" only for the recess rules. | Tab 6 |
| W9 | B | all | "data snapshots dated Nov 26, 2026" | MN/OK `dataDate` 2026-11-28. | Tab 6 |
| W10 | B | GenHacks, Teens, README | "14 of **1,308** scanned handbooks" | The denominator is right (distinct files scanned), but it sits next to "1,294 read" with no explanation (see site #2). Add the one line. | Tab 6 |
| W11 | B | GenHacks top block | "By the Book also found 10/10 **by construction**" · "so the comparison does not show that the simple method is uniformly worse" | Round 2: three judges read "by construction" as "the test could not miss". The second sentence argues against the project. Still there. | Tab 6 |
| W12 | B | GenHacks "Presentation", "Check it yourself", Teens | "Try the [judge page](…/story)" | The page named for judges is **/judges** ("By the Book in 60 seconds"). Round 2 item, still open. | Tab 6 |
| W13 | B | GenHacks "Reading the gallery" | "The Illinois example and map …", "The Spanish image …", "The final method image maps the data path …" + 8 "*Image:*" captions | `docs/gallery/devpost/` has 7 different pictures (home, finding, how checked, family, how-we-check, check stream, method coverage table). No Illinois, Spanish or timeline image exists. | Tab 6 |
| W14 | B | all | "The check-in-progress image uses a stubbed local reply" | Still a synthetic stream. Round 2: it makes judges doubt that /check works. Replace it with a real /check run. One run can make several paid calls (one per shortlisted passage, `engine/check/index.ts`), so the cost depends on the handbook: take the PAID-API LOCK and set a budget (`docs/SETUP.md`). | claude-b / Tab 6 |
| W15 | B | Arbiter, README | "A Nov 28 QA crawl … two Spanish pages still contained English" | Done before MN/OK went live. Today at least /es/method and the IL logic panel have English (site #21, #22). Date it or rerun it. | Tab 6 |
| W16 | B | GenHacks "What I built" | "I added California and Illinois data" | Four states are live. | Tab 6 |
| W17 | C | GenHacks "Tools used" | (list) | Missing Z3 (named in the Arbiter list), the MCP SDK, and the MN/OK school directories. The list points to CREDITS.md, but GenHacks wants them in the description. | Tab 6 |
| W19 | A | gallery `docs/gallery/devpost/04-family-page.png` (all three write-ups use it) | "The same words in 303 handbooks in 180 districts … The most common wording: These include, but are not limited to, the following:" | The showcase "family" is a filler phrase, not a rule, and the picture presents it as the result of a finding. Found by mock judge Arbiter A; I opened the picture. Pick a family built on a real rule sentence (for example the Capri recess sentence) and recapture. The live data has it too: `reuse.json` sentence family `sf-0431cba8cf33887a` ("These include, but are not limited to, the following:", 116 variants, 303 handbooks, tied to `il-recess` and `recess-punishment`) groups lead-in phrases like "Consequences may include, but are not limited to:". It is the biggest family. The next four by handbook count are also boilerplate: the 48900(k) definition fragment (208), the corporal-punishment definition (75), "Corporal punishment is illegal and will not be used." (73), and "when other means of correction fail…" (38). Filter lead-ins and legal-definition text out of families. | Tab 6 (picture) + Tab 6/lead (reuse family choice) |
| W20 | A | README badge, every "see `docs/…`" pointer in all write-ups | `https://github.com/Vedu-2011/by-the-book` | `gh repo view`: **visibility PRIVATE**; the URL returns 404 to anyone else (checked Dec 1). GenHacks requires a public code link; Arbiter screens out entries without a public repo (RESEARCH-NOTES §5). Every `docs/…` reference in the write-ups is unreadable to a judge today. Found by mock judge Arbiter C. **Making it public is Vedhanth's decision.** Before that: (1) all 806 commits on next carry a personal Gmail address as author (checked Dec 1). The no-reply rewrite in `docs/REPO-CHECK.md` was a local rehearsal only. (1b) That rehearsal also had to remove old `reuse.json` blobs with email or phone data from history (`docs/REPO-CHECK.md`). Rewriting the authors alone does not remove them, so the contact-data scrub has to be redone on every ref that goes public. `docs/REPO-CHECK.md` rehearsed a no-reply rewrite locally only, so GitHub's history is not scrubbed yet. (2) Run a secrets scan. (4) Rewriting branches is not enough: merged pull requests (#1, #2) keep old commits reachable through GitHub's own refs and cached views. Either have GitHub remove them (GitHub's "removing sensitive data" guide) or publish a new, separately verified clean repo. Only after 1–4 are verified: (5) make it public, (6) put the repo URL on each Devpost entry and open it while signed out. (3) The private census key stays out (KEY-PRIVATE.json is outside git). | Vedhanth + planner |
| W21 | B | gallery `01-home-first-screen.png` and the gallery README | The picture shows 106 handbooks / 1,682 read and two states; the caption says "after production showed 106". | Live is 120 / 2,085 / four states. Recapture after "ui-5 live". Found by mock judges Arbiter C and GenHacks C. | Tab 6 |
| W22 | A | README "How it works" step 4 | "An AI reader returns structured observations about a selected passage; it does not give a verdict." | `engine/reader/index.ts` asks the model for `verdict` (conflict / no_conflict / unclear), and `engine/decide/index.ts` uses it: `no_conflict` drops the passage, `unclear` makes it possible. Code makes the final publication decision, but the AI does give a preliminary verdict (found by mock judge GenHacks B; I read the line). Say "the AI gives a first answer. A clear result needs the AI to say conflict, but that is not enough: code checks must also pass. On the published site, a clear finding that the census covered also needs both census readers to agree (a live /check result gets no census step)". | Tab 6 |
| W23 | B | `docs/SOURCES.md` (all write-ups quote Creswell) | The advocate quote is in README and both Devpost drafts. | `docs/SOURCES.md` on e40e5c499 has no entry for it, and the project rule says nothing goes on Devpost unless it is in SOURCES.md. Permission (given) and the source entry are separate checks. **Pending** until the SOURCES.md entry lands on next. I am doing it right after this audit (the planner's Dec 2 job: Creswell, London, Thompson). | claude-d (pending) |
| W18 | C | GenHacks | "8,574 … and 21,465 …; these separate year totals do not show a link to handbook wording" | A number followed by "it proves nothing" (round 2). Cut or explain why it is there. | Tab 6 |

I saw no "we" in the write-ups outside quotes (they use "I"), no "illegal", "violation" or "non-compliant" in their own
words ("aren't in compliance" is inside the advocate's quote), and no staff names. The Creswell quote is scoped to
"some Illinois findings", as her permission says.

## 3. `npm run reproduce`

The prompt asked for two runs, one on origin/next and one on feat/quality-3-codex. feat/quality-3-codex (923ebb92a) is
already an ancestor of origin/next (PR #1 merged at e40e5c499), so a single run on next covers both. I made no
throwaway branch.

Run on origin/next e40e5c499, Dec 1:

| Check | Inputs | Status |
|---|---:|---|
| derived-file freshness | 1 | PASS (3 findings-derived files match their source indexes) |
| California recess accuracy | 266 | PASS |
| California defiance accuracy | 154 | PASS |
| Illinois recess accuracy | 120 | PASS |
| saved-answer comparisons | 18 | PASS |
| whole-handbook rounds | 3 | PASS |
| word-search baseline | 3 | PASS (but see site #3: it replays the *saved* search, which is pre-law-fix) |
| repealed/renumbered finder | 14 | PASS |
| README/Devpost number checker | 5 | PASS (but it misses W1, W3, W4, W6 above) |
| adversarial trap cases | 32 | PASS (30/32, matches saved) |

Exit code 0. Note for the planner: "PASS" here means "the published file matches its own saved inputs", not "the
published file matches today's findings".
- Row #3 (word search) passes against its saved, older search.
- "saved-answer comparisons" recomputes the 18 passage rows and compares them with `bench/baseline/passages-result.json`,
  not with `public-data/live/baseline.json`. Today the two agree, but a stale published table would still pass.
- Row #4 (logic table) is outside what reproduce checks: `scripts/reproduce.ts` never reads `bench/logic/REPORT.md` or
  `docs/LOGIC.md`.

This also corrects my own reproduce-green handoff, which called baseline.json "identical": it is reproducible, but its
search inputs are older than the two-readers rule.

## 4. Top fixes by owner (most points per hour first)

0. **Vedhanth + planner (minutes to decide; the history rewrite is real work):** W20, the repo is private, and its history has a personal email. Decide when to make it public. That has to happen before
   any submission, and judges can't open any `docs/` link until then.
1. **Tab 6, about 1 hour:** fix the write-ups.
   - W1: defiance is 8/8 and its gate is not passed.
   - W3: the person's labels are not AI.
   - W4: 120 and 14 are handbooks.
   - W6: 30 schools.
   - W7: the API is deployed.
   - W2: fix the crashing command.
   - Then W11–W13.
2. **claude-b, about 1 hour, in ui-5:**
   - #1: say "6 handbook files for a school year after the repeal still print the old rule (some are editions or translations of the same Compton handbook); 2 older copies print it too, and 6 more files only cite its section number". Or deduplicate first and give a handbook count.
   - #8 and #9: possible-only state pages say "might conflict"; MN/OK stop saying maybes.
   - #10: one voice per page.
   - #12, #16, #19: labels and dates.
3. **lead, 1–2 hours:**
   - #3 and #4: rebuild the word-search counts (`scripts/baseline.ts`) and the logic report (`bench/logic/REPORT.md`,
     `docs/LOGIC.md`) on today's saved answers, or date each block by its own input. The word search is from before the Nov 29 law fix. The logic report was updated
     after the fix (07d504e61), but its defiance column uses saved engine decisions older than d5379bb65 (Dec 1).
   - #11: the API.
   - #18: the /story sentence.
4. **lead + Tab 4, 1 hour:**
   - #6 and #7: drop or stop offering a parent note for findings that are a table of contents, or that restate the law.
     Look at the MN rows that quote §121A.611(e) itself.

## 5. What I did not do

- I did not change any site, data or write-up file, and I did not open or touch main.
- I did not submit /check (no paid call).
- I did not open handbook PDFs to re-verify quotes this round (round 2 did Capri and Compton).
- I read 3 school pages per state, not all of them.
- AAP and leginfo links were not fetched (bot blocks in round 2).
