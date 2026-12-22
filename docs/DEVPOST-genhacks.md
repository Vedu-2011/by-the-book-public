<!-- Planner note (rules re-read Dec 17, 2026, https://genhacks-open.devpost.com/rules): deadline Dec 26, 2026, 5:00 PM Eastern (2:00 PM PT). Rules ask for: a project started after the hackathon began (By the Book started Nov 25; the event opened Nov 1); every open-source library, API, template and AI tool listed (see "Tools used"); a video of 3 minutes or less with embedding on; a code link; a track. The rules page and the overview set NO one-project-per-team limit. The earlier Wattch entry is still on Devpost as a safety net: keep it until By the Book is submitted, then the planner withdraws or leaves it only when Vedhanth says so (Wattch was built for Triple H, so check its start date before leaving both in). Organizers may move a project to a better-fitting track. -->

# By the Book — GenHacks

**Track:** AI, Agentic Systems, Cybersecurity, and Dev Tools (also entered in Open)

**What it does:** reads public school handbooks, finds sentences that appear to conflict with state law, and shows the quote, the page, the school's own file and the law side by side.

**Team:** Vedhanth Mellamputi (solo): research, data pipeline, code, video

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** Researchers who study California's recess law point out that no one really tracks whether schools follow it. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

**I read 2,085 school handbooks. 120 of them print a rule that appears to conflict with state law, and By the Book drafts a note you can send to the school.**

Charles F. Brown Elementary's 2025–26 handbook says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law.

<!-- IMAGE: 1-home-first-screen.png — The home page: 120 handbooks, 2,085 read, and the page-19 sentence beside the law. -->

> **Try it in 60 seconds (3 clicks)**
>
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Open the school's PDF at page 19”, then “Copy the note”.
> 2. **Check a handbook.** Open the [live check](https://getbythebook.vercel.app/check?example=clear) (a sample handbook, no typing), or paste any handbook link into [/check](https://getbythebook.vercel.app/check).
> 3. **See every number.** Open [/judges](https://getbythebook.vercel.app/judges): each number links to the data file it comes from.

> **How the AI works (4 steps)**
>
> 1. **Search picks the passages.** Code searches each handbook for the words a law is about (recess, suspension, defiance). Most of a handbook never goes to the AI.
> 2. **Claude Haiku 5.5 (`claude-haiku-5-5`) fills in a fixed form** for each passage: does it appear to conflict, not conflict, or can't it tell; the exact sentence; is it a punishment; which grades it names.
> 3. **TypeScript checks every answer:** the sentence is word for word on that page, the grades and school year fit the law, nearby words don't change the meaning, and there are no email addresses or phone numbers. The AI is also told to leave out names.
> 4. **Only then is it published.** Every check passes: a clear finding. One fails: “worth a look”, or dropped. If the AI says it can't tell, it is never a clear finding.
>
> **What the AI may not decide:** whether anything is published, which label it gets, which law it is compared with, or any number on the site. AI reads, code decides.
>
> **Where it acts for you:** a [Chrome extension](https://getbythebook.vercel.app/by-the-book-extension.zip) checks the handbook open in your tab and drafts the note ([install steps](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EXTENSION.md)); a read-only API and four MCP tools serve the same findings to other AI agents.

<!-- IMAGE: 2-finding-page.png — A finding page: the sentence, its page picture and the law. -->

## Results

| Measure | California | Illinois | Minnesota | Oklahoma | All |
|---|---:|---:|---:|---:|---:|
| Handbooks read | 1,294 | 388 | 296 | 107 | 2,085 |
| Handbooks with a clear finding | 76 | 30 | 9 | 5 | 120 |
| Clear calls right on the hidden test (two AI answer keys) | 20 of 21 · 18 of 20 | 22 of 22 · 21 of 22 | no test yet | no test yet | |
| 95% range | 77–99% · 70–97% | 85–100% · 78–99% | | | |
| Marked fixed | 0 | 0 | 0 | 0 | 0 |

Data from Nov 26 (CA, IL) and Nov 28 (MN, OK); one district handbook can serve several schools. The answer keys are AI keys (Claude, Codex), not lawyers. California defiance got 8 of 8, below its own minimum of 10, so it counts as untested. Files: [index.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/index.json) · [bench.json](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/bench.json) · [Illinois bench](https://github.com/Vedu-2011/by-the-book-public/blob/main/public-data/live/states/il/bench.json)

**What the AI called on every passage in the engine's current decision file** (not just the test set) ([calls.json](https://getbythebook.vercel.app/data/calls.json)):

| Live law | Decided | Clear | Worth a look (AI saw a conflict) | AI said can't tell (shown as worth a look) | No finding |
|---|---:|---:|---:|---:|---:|
| California recess | 803 | 152 (19%) | 32 (4%) | 89 (11%; 23 shown) | 530 (66%) |
| California defiance | 833 | 49 (6%) | 39 (5%) | 97 (12%; 29 shown) | 648 (78%) |
| Illinois recess | 297 | 88 (30%) | 7 (2%) | 15 (5%; 4 shown) | 187 (63%) |
| Minnesota recess detention | 417 | 25 (6%) | 4 (1%) | 38 (9%; 14 shown) | 350 (84%) |
| Oklahoma recess | 57 | 10 (18%) | 0 (0%) | 3 (5%; 1 shown) | 44 (77%) |

“No finding” also holds conflicts a code check dropped (like a quote not on the page) and a few passages with no saved answer; “can't tell” also holds answers in the wrong shape. Minnesota and Oklahoma have no hidden accuracy test yet.

**Plain AI vs. By the Book** (same hidden passages, same model, plain AI given the exact law text): California recess 20 of 21 vs. 24 of 25; Illinois recess 22 of 22 vs. 25 of 26. **On every law the 95% ranges overlap** ([table](https://getbythebook.vercel.app/judges)), so the test is too small to say By the Book is more accurate. What it adds: every quote is checked against its page, at less than a ninth of the cost per handbook ($0.0017 vs. $0.0156; $2.86 for all 1,682 CA and IL handbooks). I also ran both on 20 real, whole handbooks end to end. That is real use, but small; plain AI judged all of § 49056 (including minutes) while By the Book checks only recess taken away, so its extra flags are a difference in scope; and By the Book's 10 known handbooks came from its own findings ([BASELINE.md](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/BASELINE.md)).

## Impact

A family who reads “loss of recess may be issued by any staff member” has no easy way to know a state law says otherwise. By the Book puts the sentence and the law side by side, with the page, so anyone can check it in a minute. It checks California recess (Ed. Code § 49056) and willful-defiance suspension (§§ 48900(k), 48901.1), and Illinois recess (105 ILCS 5/27-715(e)). Minnesota and Oklahoma have results confirmed by two AI readers but no accuracy test yet.

A family opens a finding, reads the sentence on its page, opens the law, and copies a polite note to the school. Nothing is sent for them. Researchers get the same data as tables with a codebook at [/data](https://getbythebook.vercel.app/data). **This is not legal advice**, and a handbook sentence is not proof of what a school does.


### What experts told me, and what I changed

**Six researchers and advocates read my findings. Three of them asked to work with me.**

**Derek Black**, a law professor at the University of South Carolina who wrote *Ending Zero Tolerance*, read three examples:

> “I am both flattered and very impressed by what you have done here. In fact, I could imagine your tool being very useful in my own research and would be interested to chat with you about other types of potential application. Second, yes, these three examples, as I read them, are inconsistent with California regs.”

He warned that a handbook only *allows* a penalty, so “it is possible that no violations occur in practice.” **What I changed:** after a phone call I built his idea, “Written vs. real”: each California finding now sits next to the school's own suspension numbers, including for students with disabilities.

**Two University of California research teams invited me to meet them.**

> “What amazing work... this could be incredibly useful.”
> — Hannah R. Thompson, Director, Nutrition Policy Institute, University of California

> “This is really great work.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

> “You uncovered a source of data that Hannah Thompson and I had not thought of... We are thinking seriously about this and will be back in touch.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

Dr. Thompson noticed one of my examples was a suspension rule, not a recess rule. **What I changed:** each law is now its own rule card with its own test. I met both teams on December 21; they asked for clean data they can analyze, which is now [/data](https://getbythebook.vercel.app/data).

**An Illinois advocate checked the Illinois findings.**

> “This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level.”
> — Cassie Creswell, executive director, Illinois Families for Public Schools

**What I changed:** Illinois results now sort by state legislative district, as she suggested.

**Dr. Catherine Ramstetter** (Successful Healthy Children; co-author of the American Academy of Pediatrics policy statement on recess) wrote: “At a glance, it seems accurate. I especially appreciate the information about how it works and how it checks accuracy.”

<!-- IMAGE: 5-judges-page.png — /judges: every number linked to its data file, with 95% ranges. -->

## Technical execution

A TypeScript pipeline finds handbooks from state school directories, saves each file, pulls page text, shortlists passages, runs the reader and applies the checks. A Z3 checker re-checks the rule logic on a test set. The site has school, law, map, method and data pages in English and Spanish, a live check, “Ask a handbook”, the extension, an API and four MCP tools. Over 1,500 automated tests (Vitest, Playwright, axe). In the [public repo](https://github.com/Vedu-2011/by-the-book-public), `npm run reproduce` rebuilds the hidden-test scores, the plain-AI comparison, the whole-handbook rounds and the repealed-law hits from saved answers. The coverage table is a published snapshot ([calls.json](https://getbythebook.vercel.app/data/calls.json)), since it needs the full local data.

<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

### What I built during the hackathon

I started By the Book on Nov 25, 2026, after GenHacks opened, so all of it was built during the event: the handbook pipeline, the AI reader and code checks, four states of data, the answer-key tests, the site in English and Spanish, the API and MCP tools, “Ask a handbook”, “Written vs. real”, the Chrome extension (Dec 20), the repealed-law page, the researchers' data page, and the coverage and 95%-range tables (Dec 22). Git history and `docs/BUILD-LOG.md` date every step.

## Creativity

Three things I have not seen any other tool do:

- **It finds rules the state already repealed.** In California, 14 handbooks (used by 34 schools) still cite a recess rule the state repealed on Jan 1, 2024. [/repealed](https://getbythebook.vercel.app/repealed)
- **It shows the history of one sentence.** 24 saved copies of one handbook page from the Internet Archive, back to 2021. [Capri Elementary](https://getbythebook.vercel.app/school/43693936046536#saved-copies)
- **Written vs. real.** Next to a handbook's defiance rule, the school's own state-reported suspension numbers. [Magnolia Elementary](https://getbythebook.vercel.app/school/36750696037246#state-data)

And the method itself: AI reads, code decides. The AI never publishes anything.

## Presentation

The demo video (under 3 minutes) opens on one real handbook sentence beside the law, then shows a school page, the live check, the method, the test and the extension, all recorded from the live site. Video: _add the YouTube link here_. The gallery has 13 designed cards. [/judges](https://getbythebook.vercel.app/judges) shows the whole thing in 60 seconds.

## What's next

- **Prof. Black's list:** run the discipline rules his research assistant picks across every handbook and send him the results.
- **Every state with a recess law,** as the UC teams asked.
- **Did schools fix it?** Re-read every handbook each year so “0 marked fixed” becomes a real measure.
- **More laws, carefully:** each new rule card goes live only after it passes the same test.

## Tools used

Claude Haiku 5.5 reads shortlisted passages. I used Claude Code, Claude and OpenAI Codex to build and review the project; Claude and Codex also made the two AI answer keys. Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, the Anthropic TypeScript SDK, unpdf/pdf.js, Mammoth, Z3, Vitest, Playwright, axe. Data: state school directories (CA, IL, MN, OK), public handbooks, Census TIGER/Line, NCES EDGE, California suspension data, the Internet Archive. Hosting: Vercel, Upstash Redis, GitHub. Full list with versions and licenses: [Credits](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/CREDITS.md) · [Sources](https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/SOURCES.md)

## Also entered in

By the Book is also entered in Arbiter Hacks V1, FRONTIER//26, ForgeHacks December 2026 and Teens in AI Global Challenge 2027, each with its own description.
