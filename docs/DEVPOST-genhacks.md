<!-- Planner note (rules re-read Dec 17, 2026, https://genhacks-open.devpost.com/rules): deadline Dec 26, 2026, 5:00 PM Eastern (2:00 PM PT). Rules ask for: a project started after the hackathon began (By the Book started Nov 25; the event opened Nov 1); every open-source library, API, template and AI tool listed (see "Tools used"); a video of 3 minutes or less with embedding on; a code link; a track. The rules page and the overview set NO one-project-per-team limit. The earlier Wattch entry is still on Devpost as a safety net: keep it until By the Book is submitted, then the planner withdraws or leaves it only when Vedhanth says so (Wattch was built for Triple H, so check its start date before leaving both in). Organizers may move a project to a better-fitting track. -->

# By the Book — GenHacks

**Entered for the AI, Agentic Systems, Cybersecurity, and Dev Tools track prize.**

**What it does:** By the Book reads public school handbooks, finds sentences that appear to conflict with state law, and shows the quote, the page, the school's own file and the law side by side. Then it drafts a polite note to the school. A Chrome extension does the same for the handbook open in your tab (California laws only).

**I pulled the text from 2,082 documents linked from school and district websites, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law. An AI found those sentences, but it was never allowed to publish one by itself.**

## How the AI is kept in check

A finding puts a real school's name next to a law, so the AI's answer is never the last word.

1. **Code picks what the AI sees.** It searches each handbook for the words a law is about (recess, suspension, defiance). Most of a handbook never goes to the AI.
2. **The AI fills in a fixed form.** For each passage, Claude Haiku 5.5 (`claude-haiku-5-5`) says whether it appears to conflict, doesn't conflict, or it can't tell. It gives the exact sentence, whether it is a punishment, and which grades it names.
3. **Code checks every answer.** TypeScript checks that the sentence is word for word on that page, the grades and school year fit the law, nearby words don't change the meaning, and there are no email addresses or phone numbers. If every check passes, the engine calls it clear. If one fails, the passage is marked “worth a look” or dropped. If the AI says it can't tell, it is never a clear finding. “Worth a look” passages can still show on the site, labeled as maybes, but they are not in the 120.
4. **Two more AI readers can only say no.** In the published statewide read, a clear call stays clear only if two separate blind readers also both say it conflicts. They can lower a clear call to “worth a look”, but they can never raise one.
5. **Hidden tests grade the engine (steps 1 to 3).** I score its clear calls, before the two extra readers, on passages I set aside for testing, against two AI answer keys. To pass, at least 90% of its clear calls must be right on each key, and both keys must have decided at least 10 of those calls. California defiance is the exception: I changed that rule after some of its hidden passages had been reread, so its score is not a clean test.

**What the AI may not decide:** whether its own answer is published, which law it is compared with, or any number on the site. Code decides those.

**The test can say no.** Minnesota passed on Dec 23, just at the minimum: 12 of 12 clear calls right on one key and 10 of 10 on the other. Oklahoma had no clear call marked wrong either, 7 of 7 and 6 of 6, but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed. Calls a key couldn't decide are left out: 1 of Oklahoma's 7, and 1 and 3 of Minnesota's 13. California's defiance-suspension law is also under the bar. Findings for Oklahoma and for California defiance are still on the site, so treat them with more care. The keys are AI, not lawyers, and they are not all fully blind or independent; *Results* says exactly how.

**Being careful has a cost.** By the Book misses conflicts that plain AI finds:

<!-- whole-v2-line:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->
**The result, next to plain AI:** On 100 whole handbooks that were not in my accuracy answer keys, plain AI, given the exact law text, found more of the recess conflicts: 40 of 44 (95% range 79–96%) to By the Book's 28 (49–76%). By the Book's flags were right 28 of 28 times (88–100%) and plain AI's 45 of 74 (49–71%), but By the Book's flags had already passed two AI readers, so that score is partly built in and does not show By the Book is more precise. The flags counted are the ones both answer keys could judge, out of 29 By the Book made and 147 plain AI made. The keys are two AIs, not a lawyer. I picked 23 handbooks where By the Book had a finding and 77 where it had none, which helps its score. Handbooks gotten right: 92 vs. 82 of 100, not a significant difference (McNemar p = 0.064).
<!-- whole-v2-line:end -->

## One finding

Charles F. Brown Elementary's 2025–26 handbook ([the school's own PDF](https://core-docs.s3.us-east-1.amazonaws.com/documents/asset/uploaded_file/2737/cbala/3305509/Charles_Brown_Handbook_25-26.pdf), read on Nov 25, 2026) says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 ([law text](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056)) says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law.

<!-- IMAGE: 1-home-first-screen.png — The home page: 120 documents, text pulled from 2,082, and the page-19 sentence beside the law. -->

> **Try it in 60 seconds (3 steps)**
>
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Draft a note to the school”, then “Copy the note”. To check the quote yourself, click “Open the school's file” above the note and go to page 19.
> 2. **Check a handbook.** Open the [sample check](https://getbythebook.vercel.app/check?example=clear) (the same handbook as step 1, with its answer already saved, no typing), or paste any handbook link into [/check](https://getbythebook.vercel.app/check) for a live one. The live check and the extension test California laws only; the four-state results come from the full read.
> 3. **See the numbers.** Open [/judges](https://getbythebook.vercel.app/judges): each headline number links to the data file it comes from.

**Where it acts for you:** the [Chrome extension](https://getbythebook.vercel.app/by-the-book-extension.zip) checks the handbook open in your tab against California law and drafts the note ([install steps](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EXTENSION.md)). A read-only API and four MCP tools serve the same findings to other AI agents.

**Team:** Vedhanth Mellamputi (solo): research, data pipeline, code, video

**Judge's map (GenHacks, 25% each):** Impact → *Impact* and the experts · Technical execution → *How the AI is kept in check*, *Results*, *Technical execution* and *New for this event* · Creativity → *Creativity* · Presentation → the video, 15 gallery images and [/judges](https://getbythebook.vercel.app/judges)

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** A sociologist who studies recess said in [a Slate article](https://slate.com/technology/2026/09/recess-high-school-teenagers-learning.html) this September that recess laws have no tracking systems. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

<!-- IMAGE: 2-finding-page.png — A finding page: the sentence, its page picture and the law. -->

## Results

| Measure | California | Illinois | Minnesota | Oklahoma | All |
|---|---:|---:|---:|---:|---:|
| Documents I pulled text from | 1,291 | 388 | 296 | 107 | 2,082 |
| Documents with a clear finding | 76 | 30 | 9 | 5 | 120 |
| Clear calls right on the hidden test (two AI answer keys) | 20 of 21 · 18 of 20 | 22 of 22 · 21 of 22 | 12 of 12 · 10 of 10 | 7 of 7 · 6 of 6 (too few) | |
| 95% range | 77–99% · 70–97% | 85–100% · 78–99% | 76–100% · 72–100% | 65–100% · 61–100% | |
| Marked fixed | 0 | 0 | 0 | 0 | 0 |

Data from Nov 26 (CA, IL) and Nov 28 (MN, OK); one district handbook can serve several schools. The answer keys are AI keys (Claude, Codex), not lawyers. The Claude key for California recess is not fully blind: 42 of its 100 hidden labels were redone after results were seen (my notes give an alignment error as the reason). The Codex key is blind. California defiance got 8 of 8 on both keys, below its own minimum of 10 clear calls, so treat that law with more care. Minnesota and Oklahoma were tested on Dec 23 on their frozen census samples (52 and 28 hidden passages) with two new blind keys from two Claude models with different prompts (no Codex key this time). Minnesota passes, just at the minimum (exactly 10 clear calls both keys decided). These keys are not independent of the engine or of each other (all Claude); the Opus key matched the earlier Claude census reader on 52 of 52 Minnesota rows, and scored against the earlier blind Codex census reader Minnesota is 10 of 11. Neither key marked any Oklahoma clear call wrong (7 of 7 and 6 of 6; one key couldn't tell on one), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet. Treat Oklahoma with more care too. Files: [index.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/index.json) · [bench.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/bench.json) · [Illinois bench](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/states/il/bench.json)

**How often it answers.** A score on clear calls says nothing about the passages it did not call clear, so the two belong side by side. Across the five live laws the engine decided 2,407 passages: it called 324 clear (13%), and the AI said it can't tell on 242 (10%). These are full counts, not a sample, so they have no range.

**What the AI called on every passage in the engine's current decision file** (not just the test set) ([calls.json](https://getbythebook.vercel.app/data/calls.json)):

| Live law | Decided | Clear | Worth a look (AI saw a conflict) | AI said can't tell (shown as worth a look) | No finding |
|---|---:|---:|---:|---:|---:|
| California recess | 803 | 152 (19%) | 32 (4%) | 89 (11%; 23 shown) | 530 (66%) |
| California defiance | 833 | 49 (6%) | 39 (5%) | 97 (12%; 29 shown) | 648 (78%) |
| Illinois recess | 297 | 88 (30%) | 7 (2%) | 15 (5%; 4 shown) | 187 (63%) |
| Minnesota recess detention | 417 | 25 (6%) | 4 (1%) | 38 (9%; 14 shown) | 350 (84%) |
| Oklahoma recess | 57 | 10 (18%) | 0 (0%) | 3 (5%; 1 shown) | 44 (77%) |

“No finding” also holds conflicts a code check dropped (like a quote not on the page) and a few passages with no saved answer; “can't tell” also holds answers in the wrong shape.

**Plain AI vs. By the Book** (same hidden passages, same model, plain AI given the exact law text; in each pair By the Book comes first): California recess 20 of 21 vs. 24 of 25 (Claude key, not fully blind; 95% ranges 77–99% vs. 80–99%; on the blind Codex key, 18 of 20 vs. 20 of 24, ranges 70–97% vs. 64–93%); Illinois recess 22 of 22 vs. 25 of 26 (85–100% vs. 81–99%). **On every law the 95% ranges overlap** ([table](https://getbythebook.vercel.app/judges)), so the test is too small to say By the Book is more accurate. What it adds: every quote is checked against its page, at about a quarter of the cost per handbook ($0.0017 vs. $0.0066; the two numbers come from different runs: plain AI's is from the round 3 test, 100 whole handbooks, recess law only; mine is my real reading bill, $2.86 for all 1,679 CA and IL documents, every law and re-ask, not counting the benchmark tests or the two blind readers). Round 1: I also ran both on 20 real, whole handbooks end to end. That was real use, but small. Plain AI judged all of § 49056 (including minutes), while By the Book checks only recess taken away, so its extra flags are a difference in scope. By the Book's 10 known handbooks came from its own findings ([BASELINE.md](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/BASELINE.md)).

<!-- whole-v2:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->
**Round 3: a bigger whole-handbook test.** 100 whole handbooks that were not in my accuracy answer keys (73 California, 27 Illinois; 23 where By the Book had a clear finding, 77 it left clear; picked by a script with a fixed seed). Plain AI (claude-haiku-5-5), given the exact law text, read every page of each handbook. By the Book's published answers were used as they are, not re-run. Two blind AI answer keys (claude-sonnet-5-5 and claude-opus-5-5) marked every recess sentence; a sentence counts as a conflict only where both agree, and only recess taken away as punishment counts. Flags that were right (flags on other parts of the law, or on sentences the keys disagreed on, count as neither): By the Book 28 of 28 (95% range 88–100%), plain AI 45 of 74 (95% range 49–71%). Key conflicts caught: By the Book 28 of 44 (95% range 49–76%), plain AI 40 of 44 (95% range 79–96%). Handbooks with no conflict that got a wrong flag: By the Book 0 of 70 (95% range 0–5%), plain AI 17 of 70 (95% range 16–35%). Quotes on the page named: By the Book 29 of 29 (95% range 88–100%), plain AI 141 of 147 (95% range 91–98%). Handbooks gotten right: By the Book 92 of 100 (95% range 85–96%), plain AI 82 of 100 (95% range 73–88%); **the difference is not significant** (paired McNemar p = 0.064), so this test can't say one is better per handbook (key A alone p = 0.011, key B alone p = 0.087). On single conflicts, plain AI caught significantly more of the key's conflicts (p < 0.001). By the Book is careful, not complete. The script drew the 100 from a pool of 440: every handbook there that By the Book had flagged, but only 77 of the 417 where it had found nothing. Weighted back to the whole pool, By the Book caught about 22 of an estimated 61 handbooks with a conflict (36%, 95% range 25–56%) and plain AI about 60. That is a rough estimate, because it rests on 7 handbooks with a conflict in the group where it had found nothing. Limits: the keys are AI, not a lawyer; they disagreed on 116 sentences, which I listed for a person to check; the two groups came from By the Book's own findings, and every flag it made here had already passed two blind AI readers, so its 28 of 28 and 0 of 70 are partly built in and this test does not show it is more precise; conflicts from one handbook are not fully independent, so the conflicts-caught test is a bit too sure of itself; I did not change the engine after seeing this set. The run cost $5.87 ([table](https://getbythebook.vercel.app/judges); method and saved answers in data/bench/whole-handbook-v2 in the repo).
<!-- whole-v2:end -->

## Impact

A family who reads “loss of recess may be issued by any staff member” has no easy way to know a state law says otherwise. By the Book puts the sentence and the law side by side, with the page, so anyone can check it in a minute. It checks California recess (Ed. Code § 49056) and willful-defiance suspension (§§ 48900(k), 48901.1), and Illinois recess (105 ILCS 5/27-715(e)). It also reads Minnesota and Oklahoma recess rules; Oklahoma has not passed the accuracy test yet.

The need is current: Illinois Families for Public Schools told me it still hears from families about the recess law there, more than five years after it took effect.

A family opens a finding, reads the sentence on its page, opens the law, and copies a polite note to the school. The app doesn't send anything for them. Reading all 1,679 California and Illinois documents cost $2.86 in AI fees (not counting the benchmark tests or the two blind readers), so I can afford to read them again each year. Researchers get the same data as tables with a codebook at [/data](https://getbythebook.vercel.app/data). **This is not legal advice**, and a handbook sentence is not proof of what a school does.

### What experts told me, and what I changed

**Six researchers and advocates looked at examples of my findings. Three of them invited me to meet or talk.**

**Derek Black**, a law professor at the University of South Carolina who wrote *Ending Zero Tolerance*, read three examples:

> “I am both flattered and very impressed by what you have done here. In fact, I could imagine your tool being very useful in my own research and would be interested to chat with you about other types of potential application. Second, yes, these three examples, as I read them, are inconsistent with California regs.”

He warned that a handbook only *allows* a penalty, so “it is possible that no violations occur in practice.” **What I changed:** after a phone call I built his idea, “Written vs. real”: each California school page with a clear defiance finding now shows the school's own state-reported suspension numbers, when the state has them, including for students with disabilities.

**Two University of California research teams invited me to meet them.**

> “What amazing work... this could be incredibly useful.”
> — Hannah R. Thompson, Director, Nutrition Policy Institute, University of California

> “This is really great work.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

> “You uncovered a source of data that Hannah Thompson and I had not thought of... We are thinking seriously about this and will be back in touch.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

Dr. Thompson noticed one of my examples was a suspension rule, not a recess rule. **What I changed:** each law is now its own rule card; Minnesota passed a hidden accuracy test on Dec 23, and Oklahoma still needs a bigger one. I met both teams on December 21; they asked for clean data they can analyze, which is now [/data](https://getbythebook.vercel.app/data).

Dr. Davrina Rianda, one of the UC researchers in that meeting, wrote to me afterward about the size of the project. She was not checking my results:

> “It is very impressive that you initiated and developed such an extensive project.”
> — Dr. Davrina Rianda, MD, PhD, Assistant Project Scientist, Nutrition Policy Institute (UC ANR)

**An Illinois advocate looked at some of the Illinois findings.**

> “This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level.”
> — Cassie Creswell, executive director, Illinois Families for Public Schools

**What I changed:** Illinois results now sort by state legislative district, as she suggested.

**Dr. Catherine Ramstetter** (Successful Healthy Children; co-author of the American Academy of Pediatrics policy statement on recess) wrote: “At a glance, it seems accurate. I especially appreciate the information about how it works and how it checks accuracy.”

<!-- IMAGE: 5-judges-page.png — /judges: every number linked to its data file, with 95% ranges. -->

## Technical execution

A TypeScript pipeline finds handbooks from state school directories, saves each file, pulls page text, shortlists passages, runs the reader and applies the checks. A Z3 checker re-checks the rule logic on a test set. The site has school, law, map, method and data pages in English and Spanish, a live check, “Ask a handbook”, the extension, an API and four MCP tools. It has over 1,500 automated tests (Vitest, Playwright, axe). In the [public repo](https://github.com/Vedu-2011/by-the-book-public), `npm run reproduce` rebuilds the hidden-test scores, the plain-AI comparison, the 20-handbook whole-handbook round and the repealed-law hits from saved answers. `npm run eval` re-checks 15 real hidden-test passages in one command with no API key and prints each one: the handbook text, what both answer keys say, what the engine said ([EVAL.md](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EVAL.md)). The coverage table is a published snapshot ([calls.json](https://getbythebook.vercel.app/data/calls.json)), since it needs the full local data.

<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

### New for this event: built during GenHacks

I started By the Book on Nov 25, 2026, after GenHacks opened on Nov 1, so all of it was built during the event. Nothing existed before. The first commit is `f972175f2` in my private working repo. The public repo is a copy without the full history, so that hash won't open there. This is what I built: the handbook pipeline, the AI reader and code checks, four states of data, the answer-key tests, the site in English and Spanish, the API and MCP tools, “Ask a handbook”, “Written vs. real”, the Chrome extension (Dec 20), the repealed-law page, the researchers' data page, and the coverage and 95%-range tables and `npm run eval` (Dec 22). My Git history dates every step, and `docs/BUILD-LOG.md` lists the work by day through Dec 18.

## Creativity

Checking school rules against state law is not a new idea. In 2024 the [ACLU of Texas](https://www.aclutx.org/press-releases/aclu-texas-finds-51-school-districts-likely-remain-violation-crown-act/) reviewed school dress codes and wrote to 51 districts whose codes, it said, still appeared to conflict with the state's CROWN Act. [Brightmine](https://www.brightmine.com/us/products/automated-handbook-management/), a company, uses AI to check employee handbooks. By the Book is made for families, and it gives them three things:

- **It finds rules the state already repealed.** In California, 14 handbooks (used by 34 schools) still cite a recess rule the state repealed on Jan 1, 2024. [/repealed](https://getbythebook.vercel.app/repealed)
- **It shows the history of one sentence.** It has 24 saved copies of one handbook page from the Internet Archive, back to 2021. [Capri Elementary](https://getbythebook.vercel.app/school/43693936046536#saved-copies)
- **Written vs. real.** It puts the school's own state-reported suspension numbers next to a handbook's defiance rule. [Magnolia Elementary](https://getbythebook.vercel.app/school/36750696037246#state-data)

I also built it so the AI can be told no. It says what it sees, code decides what is published, the two extra AI readers can only lower a clear finding to “worth a look”, and a state can have no wrong calls and still not pass the test.

## Presentation

In the first 10 seconds of the demo video (2:41), the Chrome extension checks a real handbook, shows the page-19 sentence beside the law and drafts the note. Then it shows a school page, the sample check (a saved answer), the method and the test. I recorded it before the Dec 24 redesign, so the pages look different now. Video: https://youtu.be/6a_2_iqjd9c. The gallery has 15 images, and the first is the number. [/judges](https://getbythebook.vercel.app/judges) shows the whole thing in 60 seconds.

## What's next

- **Prof. Black's list:** run the discipline rules his research assistant picks across every handbook and send him the results.
- **Every state with a recess law,** as the UC teams asked.
- **Did schools fix it?** No handbook is marked fixed so far, but that isn't a real measure yet. Reading every handbook again each year would show whether schools change these rules.
- **A bigger Oklahoma test,** so it can pass or fail on enough calls.
- **More laws, carefully:** Draft cards for Connecticut, New Jersey, Tennessee and West Virginia recess stay off for now.

## Tools used

Claude Haiku 5.5 reads shortlisted passages. I used Claude Code, Claude and OpenAI Codex to build and review the project; Claude and Codex also made the two AI answer keys. Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, the Anthropic TypeScript SDK, unpdf/pdf.js, Mammoth, Z3, Vitest, Playwright, axe. Data: state school directories (CA, IL, MN, OK), public handbooks, Census TIGER/Line, NCES EDGE, California suspension data, the Internet Archive. Hosting: Vercel, Upstash Redis, GitHub. Full list with versions and licenses: [Credits](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/CREDITS.md) · [Sources](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/SOURCES.md)

## Also entered in

By the Book is also entered in Arbiter Hacks V1, FRONTIER//26 and Teens in AI Global Challenge 2027, each with its own description.
