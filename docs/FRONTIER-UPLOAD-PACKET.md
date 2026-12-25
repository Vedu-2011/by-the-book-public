# FRONTIER//26 upload packet — By the Book (SHIP track)

Made by `docs/gallery/genhacks-cover/make-frontier-paste.py` (job btbx1 088). Do not edit by hand: change
`docs/DEVPOST-frontier.md` or the script, then rerun it. Same text as `docs/frontier-paste.txt`.
**Deadline Thu Dec 24, 2026, 8:45 PM PT. Freeze 7:45 PM PT. Submit only when Vedhanth says so.**

## Before you start (planner, Thu afternoon)

1. The Thu Dec 24 deploy of `next` to production is done (the gallery URLs and `/judges` round 3 need it; see "Links").
2. The public repo copy is refreshed from the same commit (`bash scripts/public-copy.sh <ref> <empty folder>`, scan
   passes, then publish). Today it is from Dec 22 and has no `docs/EVAL.md`, `scripts/eval.ts` or
   `data/bench/whole-handbook-v2/`, which the write-up points to.
3. Done: the video is on YouTube (unlisted, embedding ON): https://youtu.be/6a_2_iqjd9c. It is already in the story below.
4. On the form, CHECK: the video length cap (ours is 2:41), any extra questions, whether a thumbnail is asked for.

## 1. Project name

```
By the Book
```

## 2. Tagline / elevator pitch (197 of 200 characters, number first)

```
Text pulled from 2,082 school documents; 120 print a rule that appears to conflict with state law. A parent would have to read every page to find one, so By the Book shows the sentence and the law.
```

## 3. Track

SHIP — Buildathon (only this one).

## 4. About the project (paste everything inside the box)

~~~~markdown
**Entered for the SHIP — Buildathon track.**

**What it does:** By the Book reads public school handbooks, finds sentences that appear to conflict with state law, and shows the quote, the page, the school's own file and the law side by side.

**I pulled the text from 2,082 documents linked from school and district websites, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law, and By the Book drafts a note you can send to the school.**

Charles F. Brown Elementary's 2025–26 handbook ([the school's own PDF](https://core-docs.s3.us-east-1.amazonaws.com/documents/asset/uploaded_file/2737/cbala/3305509/Charles_Brown_Handbook_25-26.pdf), read on Nov 25, 2026) says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 ([law text](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056)) says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law.

**The result, next to plain AI:** On 100 whole handbooks that were not in my accuracy answer keys, plain AI, given the exact law text, found more of the recess conflicts: 40 of 44 (95% range 79–96%) to By the Book's 28 (49–76%). By the Book's flags were right 28 of 28 times (88–100%) and plain AI's 45 of 74 (49–71%), but By the Book's flags had already passed two AI readers, so that score is partly built in and does not show By the Book is more precise. The flags counted are the ones both answer keys could judge, out of 29 By the Book made and 147 plain AI made. The keys are two AIs, not a lawyer. I picked 23 handbooks where By the Book had a finding and 77 where it had none, which helps its score. Handbooks gotten right: 92 vs. 82 of 100, not a significant difference (McNemar p = 0.064).

**Team:** Vedhanth Mellamputi (solo): research, data pipeline, code, video

**Judge's map (SHIP criteria):** Problem identification and relevance (15%) → *Problem Identification and Relevance* · Innovation and originality (20%) → *Innovation and Originality* · Technical implementation and functionality (25%) → *How the AI works*, *Results*, *Technical Implementation* · Practical application and impact (20%) → *Practical Application and Impact* and the experts · Presentation and demonstration (20%) → the video, 15 gallery images and [/judges](https://getbythebook.vercel.app/judges)

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** A sociologist who studies recess said in [a Slate article](https://slate.com/technology/2026/09/recess-high-school-teenagers-learning.html) this September that recess laws have no tracking systems. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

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

**Round 3: a bigger whole-handbook test.** 100 whole handbooks that were not in my accuracy answer keys (73 California, 27 Illinois; 23 where By the Book had a clear finding, 77 it left clear; picked by a script with a fixed seed). Plain AI (claude-haiku-5-5), given the exact law text, read every page of each handbook. By the Book's published answers were used as they are, not re-run. Two blind AI answer keys (claude-sonnet-5-5 and claude-opus-5-5) marked every recess sentence; a sentence counts as a conflict only where both agree, and only recess taken away as punishment counts. Flags that were right (flags on other parts of the law, or on sentences the keys disagreed on, count as neither): By the Book 28 of 28 (95% range 88–100%), plain AI 45 of 74 (95% range 49–71%). Key conflicts caught: By the Book 28 of 44 (95% range 49–76%), plain AI 40 of 44 (95% range 79–96%). Handbooks with no conflict that got a wrong flag: By the Book 0 of 70 (95% range 0–5%), plain AI 17 of 70 (95% range 16–35%). Quotes on the page named: By the Book 29 of 29 (95% range 88–100%), plain AI 141 of 147 (95% range 91–98%). Handbooks gotten right: By the Book 92 of 100 (95% range 85–96%), plain AI 82 of 100 (95% range 73–88%); **the difference is not significant** (paired McNemar p = 0.064), so this test can't say one is better per handbook (key A alone p = 0.011, key B alone p = 0.087). On single conflicts, plain AI caught significantly more of the key's conflicts (p < 0.001). By the Book is careful, not complete. The script drew the 100 from a pool of 440: every handbook there that By the Book had flagged, but only 77 of the 417 where it had found nothing. Weighted back to the whole pool, By the Book caught about 22 of an estimated 61 handbooks with a conflict (36%, 95% range 25–56%) and plain AI about 60. That is a rough estimate, because it rests on 7 handbooks with a conflict in the group where it had found nothing. Limits: the keys are AI, not a lawyer; they disagreed on 116 sentences, which I listed for a person to check; the two groups came from By the Book's own findings, and every flag it made here had already passed two blind AI readers, so its 28 of 28 and 0 of 70 are partly built in and this test does not show it is more precise; conflicts from one handbook are not fully independent, so the conflicts-caught test is a bit too sure of itself; I did not change the engine after seeing this set. The run cost $5.87 ([table](https://getbythebook.vercel.app/judges); method and saved answers in data/bench/whole-handbook-v2 in the repo).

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
~~~~

## 5. Built with (one tag each)

```
typescript, next.js, react, tailwindcss, shadcn-ui, zod, anthropic, claude, z3, pdf.js, vitest, playwright, vercel, upstash, redis
```

## 6. Links

Try-it-out links for the form: `https://getbythebook.vercel.app/` · `https://getbythebook.vercel.app/judges` · `https://github.com/Vedu-2011/by-the-book-public`

Every link in the write-up, checked Dec 23, 2026 (~3 AM PT, logged out, `curl -L`):

| Link | Today | After the Thu deploy |
|---|---|---|
| `https://getbythebook.vercel.app/` (home), `/judges`, `/check`, `/check?example=clear`, `/data`, `/data/calls.json`, `/repealed`, `/explore` | 200 | 200. `/judges` gains the round-3 table only after the deploy |
| `https://getbythebook.vercel.app/school/09619296005599`, `/school/36750696037246`, `/school/43693936046536` | 200 | 200 |
| `https://getbythebook.vercel.app/by-the-book-extension.zip` (the extension) | 200 | 200 |
| Charles F. Brown handbook PDF (core-docs.s3…) | 200 | 200 |
| `github.com/Vedu-2011/by-the-book-public` + `docs/BASELINE.md`, `CREDITS.md`, `SOURCES.md`, `EXTENSION.md`, `public-data/live/index.json`, `bench.json`, `states/il/bench.json` | 200 | 200 |
| `github.com/Vedu-2011/by-the-book-public/blob/main/docs/EVAL.md` | **404** | 200 **only after the public copy is refreshed** (step 2 above) |
| `slate.com/technology/2026/09/recess-high-school-teenagers-learning.html` (added Dec 23, ~2:20 PM PT) | 200 | 200 |
| `aclutx.org/press-releases/aclu-texas-finds-51-…` and `brightmine.com/us/products/automated-handbook-management/` (added Dec 23, ~3:15 PM PT) | 200 | 200 |
| `leginfo.legislature.ca.gov` § 49056 | 403 | 403 to scripts = bot block, not a dead link; opens in a browser |
| `https://getbythebook.vercel.app/devpost-gallery/…` (15 images) | 404 | 200 (files are on `next`) |

## 7. Video

- File: `~/Hackathons/GenHacks/_video/out/by-the-book-FINAL-v2b.mp4` · 2:41 (161.5 s) · 1920x1080 · 27.8 MB. This is v2 with one sentence cut (job 097c, Dec 23): the line saying every law is tested before it is shown, which was not true for Minnesota and Oklahoma then. His own voice, cut at the pauses; nothing re-recorded. GenHacks uses the same v2b file.
- Captions: `~/Hackathons/GenHacks/_video/out/captions-v2b.srt`
- Thumbnail: `~/Hackathons/GenHacks/_video/out/by-the-book-FINAL-v2b-thumb-1280x720.png` (1280x720, same picture as v2)
- NO AI voice: v2b is the v2 cut with one of his sentences taken out; nothing to re-record for this upload.

## 8. Gallery (15 images, upload in this order; card-00 first)

Folder: `public/devpost-gallery/` in this repo (also `https://getbythebook.vercel.app/devpost-gallery/<file>` after the deploy). Every file is
1500x1000 (3:2, Devpost's ratio), PNG, 128–453 KB (under 5 MB), and its "n / 15" footer matches its place below
(checked by eye, Dec 23). Do NOT upload the old `card-NN.png` files in the folder root: they say "n / 14".
Changed Dec 23 (job btbx1 091): the result card `card-15-result.png` is new at 3, every card after it up to 9 moved one
place later, and card 08 is out (its numbers are on card 14). `result-1280x720.png` is a spare copy, not for this list.
Changed again Dec 23 (job btbx1 600): `card-04.png` (10 in the list) shows the search on the redesigned home page. Same
place, same caption. If the older one is already uploaded, swap it.

| # | File | Caption (paste) | Chars |
|---:|---|---|---:|
| 1 | `public/devpost-gallery/card-00-genhacks-cover.png` | I pulled the text from 2,082 school documents in CA, IL, MN and OK. 120 print a rule that appears to conflict with state law. | 125 |
| 2 | `public/devpost-gallery/genhacks/card-01.png` | Charles F. Brown Elementary, page 19, read from the school's own file, beside the exact words of California Education Code § 49056. | 131 |
| 3 | `public/devpost-gallery/genhacks/card-15-result.png` | Plain AI found 40 of 44 conflicts, By the Book 28. Flags right: 45 of 74 vs. 28 of 28, but By the Book's had already passed two AI readers. | 139 |
| 4 | `public/devpost-gallery/genhacks/card-02.png` | Every finding shows the exact sentence, its page and the law, with a link to the school's own file and the day I read it. | 121 |
| 5 | `public/devpost-gallery/genhacks/card-13.png` | A Chrome extension checks the handbook open in your tab, shows the passage, page and law, and drafts the note. | 110 |
| 6 | `public/devpost-gallery/genhacks/card-03.png` | By the Book fills in a short note you can send, with the quote, the page, the law and a link. I don't send anything. | 116 |
| 7 | `public/devpost-gallery/genhacks/card-05.png` | Paste any handbook link and it gets checked live in about a minute. | 67 |
| 8 | `public/devpost-gallery/genhacks/card-07.png` | Search picks passages, Claude Haiku fills a form, and code checks every answer. Can't tell is never a clear finding. | 116 |
| 9 | `public/devpost-gallery/genhacks/card-14.png` | How the AI works: every passage it decided is counted. CA and IL shown. Defiance got 8 of 8, below its 10-call minimum. See /judges. | 132 |
| 10 | `public/devpost-gallery/genhacks/card-04.png` | Search about 2,000 school documents by school, district or city. | 64 |
| 11 | `public/devpost-gallery/genhacks/card-06.png` | Ask in plain words, and the answer only quotes handbook text that was actually read. | 84 |
| 12 | `public/devpost-gallery/genhacks/card-09.png` | Written vs. real: of 45 CA schools whose handbook lists defiance suspension, 9 reported one. That doesn't prove the handbook caused it. | 135 |
| 13 | `public/devpost-gallery/genhacks/card-10.png` | Look through every finding or download the rows (872 findings at 572 schools, CSV). | 83 |
| 14 | `public/devpost-gallery/genhacks/card-11.png` | Text pulled from 2,082 documents in four states (CA 1,291 / 76, IL 388 / 30, MN 296 / 9, OK 107 / 5). Map shown: California. | 124 |
| 15 | `public/devpost-gallery/genhacks/card-12.png` | Cassie Creswell, Illinois Families for Public Schools, quoted with her written permission (Nov 30, 2026). | 105 |

Cover / thumbnail (if the form asks): `public/devpost-gallery/card-00-genhacks-cover.png` (names no event).
