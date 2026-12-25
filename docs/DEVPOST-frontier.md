# By the Book — FRONTIER//26 (SHIP)

**Entered for the SHIP — Buildathon track.**

**What it does:** By the Book reads public school handbooks, finds sentences that appear to conflict with state law, and shows the quote, the page, the school's own file and the law side by side.

**I pulled the text from 2,082 documents linked from school and district websites, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law, and By the Book drafts a note you can send to the school.**

Charles F. Brown Elementary's 2025–26 handbook ([the school's own PDF](https://core-docs.s3.us-east-1.amazonaws.com/documents/asset/uploaded_file/2737/cbala/3305509/Charles_Brown_Handbook_25-26.pdf), read on Nov 25, 2026) says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 ([law text](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056)) says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law.

<!-- whole-v2-line:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->
**The result, next to plain AI:** On 100 whole handbooks that were not in my accuracy answer keys, plain AI, given the exact law text, found more of the recess conflicts: 40 of 44 (95% range 79–96%) to By the Book's 28 (49–76%). By the Book's flags were right 28 of 28 times (88–100%) and plain AI's 45 of 74 (49–71%), but By the Book's flags had already passed two AI readers, so that score is partly built in and does not show By the Book is more precise. The flags counted are the ones both answer keys could judge, out of 29 By the Book made and 147 plain AI made. The keys are two AIs, not a lawyer. I picked 23 handbooks where By the Book had a finding and 77 where it had none, which helps its score. Handbooks gotten right: 92 vs. 82 of 100, not a significant difference (McNemar p = 0.064).
<!-- whole-v2-line:end -->

**Team:** Vedhanth Mellamputi (solo): research, data pipeline, code, video

**Judge's map (SHIP criteria):** Problem identification and relevance (15%) → *Problem Identification and Relevance* · Innovation and originality (20%) → *Innovation and Originality* · Technical implementation and functionality (25%) → *How the AI works*, *Results*, *Technical Implementation* · Practical application and impact (20%) → *Practical Application and Impact* and the experts · Presentation and demonstration (20%) → the video, 15 gallery images and [/judges](https://getbythebook.vercel.app/judges)

<!-- Planning note: one track (SHIP); new work must be identified (see "New for this event"); deadline Thu Dec 24, 2026, 8:45 PM PT. -->

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** A sociologist who studies recess said in [a Slate article](https://slate.com/technology/2026/09/recess-high-school-teenagers-learning.html) this September that recess laws have no tracking systems. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

<!-- IMAGE: 1-home-first-screen.png — The home page: 120 documents, text pulled from 2,082, and the page-19 sentence beside the law. -->

> **Try it in 60 seconds (3 steps)**
>
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Open the school's file” (the sentence is on page 19), then “Copy the note”.
> 2. **Check a handbook.** Open the [live check](https://getbythebook.vercel.app/check?example=clear) (a sample handbook, no typing), or paste any handbook link into [/check](https://getbythebook.vercel.app/check). The live check and the extension test California laws only; the four-state results above come from the full read.
> 3. **See the numbers.** Open [/judges](https://getbythebook.vercel.app/judges): each headline number links to the data file it comes from.

> **How the AI works (4 steps)**
>
> 1. **Search picks the passages.** Code searches each handbook for the words a law is about (recess, suspension, defiance). Most of a handbook never goes to the AI.
> 2. **Claude Haiku 5.5 (`claude-haiku-5-5`) fills in a fixed form** for each passage: does it appear to conflict, not conflict, or can't it tell; the exact sentence; is it a punishment; which grades it names.
> 3. **TypeScript checks every answer:** the sentence is word for word on that page, the grades and school year fit the law, nearby words don't change the meaning, and there are no email addresses or phone numbers. The AI is also told to leave out names.
> 4. **Only then is it published.** If every check passes, the engine calls it clear. If one fails, the passage is marked “worth a look” or dropped. If the AI says it can't tell, it is never a clear finding. For the published statewide read, a clear call stays clear only if two separate blind readers also both say it conflicts; otherwise it is shown as “worth a look”.
>
> **What the AI may not decide:** whether its own answer is published, which law it is compared with, or any number on the site. Code decides those. In the statewide read, two more AI readers can lower a clear call to “worth a look” (step 4), but they can never raise one.
>
> **Where it acts for you:** a [Chrome extension](https://getbythebook.vercel.app/by-the-book-extension.zip) checks the handbook open in your tab against California law and drafts the note ([install steps](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EXTENSION.md)); a read-only API and four MCP tools serve the same findings to other AI agents.

<!-- IMAGE: 2-finding-page.png — A finding page: the sentence, its page picture and the law. -->

## Results

| Measure | California | Illinois | Minnesota | Oklahoma | All |
|---|---:|---:|---:|---:|---:|
| Documents I pulled text from | 1,291 | 388 | 296 | 107 | 2,082 |
| Documents with a clear finding | 76 | 30 | 9 | 5 | 120 |
| Clear calls right on the hidden test (two AI answer keys) | 20 of 21 · 18 of 20 | 22 of 22 · 21 of 22 | 12 of 12 · 10 of 10 | 7 of 7 · 6 of 6 (too few) | |
| 95% range | 77–99% · 70–97% | 85–100% · 78–99% | 76–100% · 72–100% | 65–100% · 61–100% | |
| Marked fixed | 0 | 0 | 0 | 0 | 0 |

Data from Nov 26 (CA, IL) and Nov 28 (MN, OK); one district handbook can serve several schools. The answer keys are AI keys (Claude, Codex), not lawyers. The Claude key for California recess is not fully blind: 42 of its 100 hidden labels were redone after results were seen (my notes give an alignment error as the reason). The Codex key is blind. California defiance got 8 of 8 on both keys, below its own minimum of 10 clear calls, so treat that law with more care. Minnesota and Oklahoma were tested on Dec 23 on their frozen census samples (52 and 28 hidden passages) with two new blind keys from two Claude models with different prompts (no Codex key this time). Minnesota passes, just at the minimum (exactly 10 clear calls both keys decided). These keys are not independent of the engine or of each other (all Claude); the Opus key matched the earlier Claude census reader on 52 of 52 Minnesota rows, and scored against the earlier blind Codex census reader Minnesota is 10 of 11. Both blind AI answer keys agreed with all of Oklahoma's clear calls (7 of 7 and 6 of 6), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet. Treat Oklahoma with more care too. Files: [index.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/index.json) · [bench.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/bench.json) · [Illinois bench](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/states/il/bench.json)

**What the AI called on every passage in the engine's current decision file** (not just the test set) ([calls.json](https://getbythebook.vercel.app/data/calls.json)):

| Live law | Decided | Clear | Worth a look (AI saw a conflict) | AI said can't tell (shown as worth a look) | No finding |
|---|---:|---:|---:|---:|---:|
| California recess | 803 | 152 (19%) | 32 (4%) | 89 (11%; 23 shown) | 530 (66%) |
| California defiance | 833 | 49 (6%) | 39 (5%) | 97 (12%; 29 shown) | 648 (78%) |
| Illinois recess | 297 | 88 (30%) | 7 (2%) | 15 (5%; 4 shown) | 187 (63%) |
| Minnesota recess detention | 417 | 25 (6%) | 4 (1%) | 38 (9%; 14 shown) | 350 (84%) |
| Oklahoma recess | 57 | 10 (18%) | 0 (0%) | 3 (5%; 1 shown) | 44 (77%) |

“No finding” also holds conflicts a code check dropped (like a quote not on the page) and a few passages with no saved answer; “can't tell” also holds answers in the wrong shape.

**Plain AI vs. By the Book** (same hidden passages, same model, plain AI given the exact law text): California recess: By the Book 20 of 21 clear calls right, plain AI 24 of 25 (Claude key, not fully blind; on the blind Codex key, 18 of 20 vs. 20 of 24). Illinois recess: By the Book 22 of 22, plain AI 25 of 26. **On every law the 95% ranges overlap** ([table](https://getbythebook.vercel.app/judges)), so the test is too small to say By the Book is more accurate. What it adds: every quote is checked against its page, at about a quarter of the cost per handbook ($0.0017 vs. $0.0066; the two numbers come from different runs: plain AI's is from the round 3 test, 100 whole handbooks, recess law only; mine is my real reading bill, $2.86 for all 1,679 CA and IL documents, every law and re-ask, not counting the benchmark tests or the two blind readers). Round 1: I also ran both on 20 real, whole handbooks end to end. That was real use, but small. Plain AI judged all of § 49056 (including minutes), while By the Book checks only recess taken away, so its extra flags are a difference in scope. By the Book's 10 known handbooks came from its own findings ([BASELINE.md](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/BASELINE.md)).

<!-- whole-v2:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->
**Round 3: a bigger whole-handbook test.** 100 whole handbooks that were not in my accuracy answer keys (73 California, 27 Illinois; 23 where By the Book had a clear finding, 77 it left clear; picked by a script with a fixed seed). Plain AI (claude-haiku-5-5), given the exact law text, read every page of each handbook. By the Book's published answers were used as they are, not re-run. Two blind AI answer keys (claude-sonnet-5-5 and claude-opus-5-5) marked every recess sentence; a sentence counts as a conflict only where both agree, and only recess taken away as punishment counts. Flags that were right (flags on other parts of the law, or on sentences the keys disagreed on, count as neither): By the Book 28 of 28 (95% range 88–100%), plain AI 45 of 74 (95% range 49–71%). Key conflicts caught: By the Book 28 of 44 (95% range 49–76%), plain AI 40 of 44 (95% range 79–96%). Handbooks with no conflict that got a wrong flag: By the Book 0 of 70 (95% range 0–5%), plain AI 17 of 70 (95% range 16–35%). Quotes on the page named: By the Book 29 of 29 (95% range 88–100%), plain AI 141 of 147 (95% range 91–98%). Handbooks gotten right: By the Book 92 of 100 (95% range 85–96%), plain AI 82 of 100 (95% range 73–88%); **the difference is not significant** (paired McNemar p = 0.064), so this test can't say one is better per handbook (key A alone p = 0.011, key B alone p = 0.087). On single conflicts, plain AI caught significantly more of the key's conflicts (p < 0.001). By the Book is careful, not complete. The script drew the 100 from a pool of 440: every handbook there that By the Book had flagged, but only 77 of the 417 where it had found nothing. Weighted back to the whole pool, By the Book caught about 22 of an estimated 61 handbooks with a conflict (36%, 95% range 25–56%) and plain AI about 60. That is a rough estimate, because it rests on 7 handbooks with a conflict in the group where it had found nothing. Limits: the keys are AI, not a lawyer; they disagreed on 116 sentences, which I listed for a person to check; the two groups came from By the Book's own findings, and every flag it made here had already passed two blind AI readers, so its 28 of 28 and 0 of 70 are partly built in and this test does not show it is more precise; conflicts from one handbook are not fully independent, so the conflicts-caught test is a bit too sure of itself; I did not change the engine after seeing this set. The run cost $5.87 ([table](https://getbythebook.vercel.app/judges); method and saved answers in data/bench/whole-handbook-v2 in the repo).
<!-- whole-v2:end -->

## Innovation and Originality (20%)

Checking school rules against state law is not a new idea. In 2024 the [ACLU of Texas](https://www.aclutx.org/press-releases/aclu-texas-finds-51-school-districts-likely-remain-violation-crown-act/) reviewed school dress codes and wrote to 51 districts whose codes, it said, still appeared to conflict with the state's CROWN Act. [Brightmine](https://www.brightmine.com/us/products/automated-handbook-management/), a company, uses AI to check employee handbooks. By the Book is made for families, and it gives them three things:

- **It finds rules the state already repealed.** In California, 14 handbooks (used by 34 schools) still cite a recess rule the state repealed on Jan 1, 2024. [/repealed](https://getbythebook.vercel.app/repealed)
- **It shows the history of one sentence.** It has 24 saved copies of one handbook page from the Internet Archive, back to 2021. [Capri Elementary](https://getbythebook.vercel.app/school/43693936046536#saved-copies)
- **Written vs. real.** It puts the school's own state-reported suspension numbers next to a handbook's defiance rule. [Magnolia Elementary](https://getbythebook.vercel.app/school/36750696037246#state-data)

The AI reads, but code checks its answer and does the publishing.

## Problem Identification and Relevance (15%)

A family who reads “loss of recess may be issued by any staff member” has no easy way to know a state law says otherwise. By the Book puts the sentence and the law side by side, with the page, so anyone can check it in a minute. It checks California recess (Ed. Code § 49056) and willful-defiance suspension (§§ 48900(k), 48901.1), and Illinois recess (105 ILCS 5/27-715(e)). Minnesota passed a hidden accuracy test on Dec 23, just at the minimum. Both blind AI answer keys agreed with all of Oklahoma's clear calls (7 of 7 and 6 of 6), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet.

## Technical Implementation and Functionality (25%)

A TypeScript pipeline finds handbooks from state school directories, saves each file, pulls page text, shortlists passages, runs the reader and applies the checks. A Z3 checker re-checks the rule logic on a test set. The site has school, law, map, method and data pages in English and Spanish, a live check, “Ask a handbook”, the extension, an API and four MCP tools. It has over 1,500 automated tests (Vitest, Playwright, axe). In the [public repo](https://github.com/Vedu-2011/by-the-book-public), `npm run reproduce` rebuilds the hidden-test scores, the plain-AI comparison, the 20-handbook whole-handbook round and the repealed-law hits from saved answers. `npm run eval` re-checks 15 real hidden-test passages in one command with no API key and prints each one: the handbook text, what both answer keys say, what the engine said ([EVAL.md](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EVAL.md)). The coverage table is a published snapshot ([calls.json](https://getbythebook.vercel.app/data/calls.json)), since it needs the full local data.

<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

## Practical Application and Impact (20%)

A family opens a finding, reads the sentence on its page, opens the law, and copies a polite note to the school. The app doesn't send anything for them. Researchers get the same data as tables with a codebook at [/data](https://getbythebook.vercel.app/data). **This is not legal advice**, and a handbook sentence is not proof of what a school does.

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

## Presentation and Demonstration (20%)

In the first 10 seconds of the demo video (2:41), the Chrome extension checks a real handbook, shows the page-19 sentence beside the law and drafts the note. Then it shows a school page, the live check, the method and the test, all recorded from the live site. Video: https://youtu.be/6a_2_iqjd9c. The gallery has 15 images, and the first is the number. [/judges](https://getbythebook.vercel.app/judges) shows the whole thing in 60 seconds.

## New for this event: built during FRONTIER//26 (from Dec 4, 2026)

By the Book existed before the challenge (started Nov 25, 2026); everything below is new since Dec 4. Dates are Git author dates. Except for `5acd18b3` (the public copy itself), the hashes come from my private working repo; the public repo is a copy without the full history, so they won't open there. `docs/BUILD-LOG.md` lists the work by day through Dec 18.

- **Dec 5:** Illinois legislative-district view and Minnesota/Oklahoma two-reader summaries (`9e96013cf`, `dbd72ef49`, `8281e0bef`); home and story pages moved to one real example (`a93764104`, `5a54d00e6`); first public source copy (`5acd18b3`); draft restraint-and-seclusion rule card (off, no published counts).
- **Dec 5–17:** “Ask a handbook” (`/ask`: an answer only when an exact handbook sentence backs it; `ecf593f1b` → `62005c01c`) and “Written vs. real” (`ceed306c7`, `165b72a86` → `e1378945f`). Both are live.
- **Dec 20:** the Chrome extension (`be317e501`, `a7718f788`, `5846338eb`).
- **Dec 17–21:** the research dataset (findings and a school-by-law table per state, with a codebook; `dc93f93ce`, Dec 17) and its `/data` page (`dad3b3239`, Dec 21).
- **Dec 22:** the coverage and 95%-range tables on `/judges` (`cab900c8c`, `689572026`) and `npm run eval`, the one-command check of 15 real test cases.
- **Dec 23:** round 3, a test on 100 whole handbooks against plain AI, on `/judges` (`000c8b031` → `f668c4525`); research dataset 1.2.0 with a 50-state recess-law list (`4eb42e327`, `b028d17db`).

## Before the challenge (started Nov 25, 2026)

The California checker, the repealed-law page (Nov 28), Illinois recess, the answer-key tests, Spanish pages, MN/OK data, Z3 checks, the API and MCP tools were built before Dec 4.

## What's next

- **Prof. Black's list:** run the discipline rules his research assistant picks across every handbook and send him the results.
- **Every state with a recess law,** as the UC teams asked.
- **Did schools fix it?** Re-read every handbook each year so “0 marked fixed” becomes a real measure.
- **More laws, carefully:** Minnesota passed the hidden accuracy test on Dec 23, just at the minimum. Both blind AI answer keys agreed with all of Oklahoma's clear calls (7 of 7 and 6 of 6), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet; a bigger Oklahoma sample is next. Draft cards for Connecticut, New Jersey, Tennessee and West Virginia recess stay off for now.

## Tools, datasets, and sources

Claude Haiku 5.5 reads shortlisted passages. I used Claude Code, Claude and OpenAI Codex to build and review the project; Claude and Codex also made the two AI answer keys. Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, the Anthropic TypeScript SDK, unpdf/pdf.js, Mammoth, Z3, Vitest, Playwright, axe. Data: state school directories (CA, IL, MN, OK), public handbooks, Census TIGER/Line, NCES EDGE, California suspension data, the Internet Archive. Hosting: Vercel, Upstash Redis, GitHub. Full list with versions and licenses: [Credits](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/CREDITS.md) · [Sources](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/SOURCES.md)
