# By the Book — FRONTIER//26 (SHIP)

**What it does:** compares selected public school handbook passages with the laws that apply and shows the evidence, source, and limits.

**Track:** SHIP — Buildathon.

**Team:** Vedhanth Mellamputi (solo): research, data pipeline, code, video

<!-- Planning note (rules re-read Dec 17): one track only (SHIP); "Participants may not submit the same project to multiple tracks". Previously developed projects are allowed only if new work made during the challenge is clearly identified, which is the job of the "Built during" section. Disclose third-party tools, datasets, APIs and AI-generated resources (see Tools section). The Devpost listing (API, Dec 17) still shows "Dec 04 - 24, 2026". -->
<!-- Planning note: Use Thursday, Dec 24, 2026 at 8:45 PM PT, the deadline Vedhanth chose from the Devpost event header (https://frontier26.devpost.com/). The rules page (https://frontier26.devpost.com/rules) still gives Dec 11 AoE in its body. The challenge work dates from Dec 4 onward. -->

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** Researchers who study California's recess law point out that no one really tracks whether schools follow it. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

**I read 2,085 school handbooks. 120 of 2,085 handbooks print a rule that appears to conflict with state law, and By the Book drafts a note you can send to the school.**

**Tested against plain AI (20 handbooks, `docs/BASELINE.md`):** every By the Book quote was on the page it cited (12 of 12). Plain AI given the same law text got 34 of 36 on the page, and flagged 6 of 10 handbooks judged clean.

Charles F. Brown Elementary's 2025–26 handbook says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law. Nobody had to sue anyone to find it. It was sitting in a public PDF.

<!-- IMAGE: 1-home-first-screen.png — The home page: "120 school handbooks print a rule that appears to conflict with state law", 2,085 read, and the page-19 sentence beside the law. -->

By the Book shows the exact quote, the page, a link to the school's own file, the date I read it, and the law text with its link. A parent can check it in a minute without a lawyer. It never sends anything: the note is yours to copy and send.

> **Try it in 60 seconds (3 clicks)**
>
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Open the school's PDF at page 19” and read the sentence in the school's own file. Then click “Copy the note”.
> 2. **Check a handbook.** Open the [live check](https://getbythebook.vercel.app/check?example=clear) (a sample handbook, no typing), or paste any handbook link into [the check page](https://getbythebook.vercel.app/check).
> 3. **See every number.** Open [/judges](https://getbythebook.vercel.app/judges): each number links to the data file it comes from.

<!-- IMAGE: 2-finding-page.png — A finding page: "One sentence in this school's handbook appears to conflict with state law", the law, and the sentence with its page picture. -->

## Judge's map

**Where a judge sees each part of the FRONTIER//26 SHIP rubric.**

| Criterion | Where to look |
|---|---|
| Problem identification and relevance (15) | [a finding page](https://getbythebook.vercel.app/school/09619296005599): a real sentence beside the law it appears to conflict with. [/judges](https://getbythebook.vercel.app/judges): 120 of 2,085 handbooks. |
| Innovation and originality (20) | [/how-we-check](https://getbythebook.vercel.app/how-we-check): AI reads, code decides, and a second logic checker. [/repealed](https://getbythebook.vercel.app/repealed): repealed rules still in print. |
| Technical implementation and functionality (25) | [/judges](https://getbythebook.vercel.app/judges): answer-key results with data links. [/check](https://getbythebook.vercel.app/check?example=clear): a live check. Public repo: `npm run reproduce`. Built-during section below. |
| Practical application and impact (20) | [a finding page](https://getbythebook.vercel.app/school/09619296005599): “Copy the note” drafts a note to the school. [/map](https://getbythebook.vercel.app/map): county map. |
| Presentation and demonstration (20) | The demo video (Devpost video box), [/judges](https://getbythebook.vercel.app/judges), and this write-up. |

**Live prototype:** [getbythebook.vercel.app](https://getbythebook.vercel.app/)

**Public source code:** [github.com/Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public). This is a clean, one-commit copy published during FRONTIER//26. The timeline below identifies later production changes and drafts on the private integration branch.

**The current snapshot:** 2,085 handbooks read across four states. In 120 current handbooks, at least one clear finding appears to conflict with the applicable law. In California and Illinois, 106 current handbooks have a clear finding backed by both AI readers' review of a representative passage. Similar passages can share that review. Of those 106, 89 are California or Illinois recess handbooks covered by rules whose accuracy benchmarks passed. Minnesota has 9 handbooks with clear findings and Oklahoma has 5. Neither state has a separate accuracy benchmark. The indexes show 0 marked fixed. See the four linked indexes: [California](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/index.json), [Illinois](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/states/il/index.json), [Minnesota](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/states/mn/index.json), and [Oklahoma](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/states/ok/index.json).

## Problem Identification and Relevance (15%)

Families and advocates may need to compare a short statement in a school or district handbook with a state law. The controlling language can be hard to find in a long PDF, and the same district handbook may serve several schools. By the Book searches public handbooks for selected, law-related passages and puts the passage beside its source page and the relevant law so a reader can inspect both.

The snapshot covers California, Illinois, Minnesota, and Oklahoma. A clear result identifies handbook wording for a closer look. Coverage depends on which handbooks are available and readable and which laws the project checks.

The California checks cover recess restrictions under Education Code § 49056 and willful-defiance suspension restrictions under §§ 48900(k) and 48901.1. Illinois checks recess under 105 ILCS 5/27-715(e). Minnesota and Oklahoma currently have published handbook results and reader-confirmation snapshots; neither has a separate accuracy benchmark.

## Innovation and Originality (20%)

A search step selects passages for a rule card. An AI reader proposes a preliminary conflict, no-conflict, or unclear label. TypeScript then checks whether the quote appears in the source text, whether the grade and school year fit the rule, whether nearby context changes its meaning, and whether the evidence is complete enough to publish. A passage can remain possible, be omitted, or be marked unclear. AI does not make a legal decision.

Two AI readers, Claude and Codex, independently reviewed shuffled California and Illinois passages with the engine's labels hidden. Each reviewed passage can stand for a group of near-duplicates. Within this set, a finding stays clear when the engine marks it clear and both readers label the representative passage as a conflict. A separate Z3 checker compares logic results on a defined test set. [Two-reader review method](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/CENSUS.md)

On saved California recess sets, clear-match precision was 20/21 against the planner key, 18/20 against the blind Codex key, and 6/6 against one person's practice labels. These ratios count calls with a decisive reference label. The planner key includes 42 of 150 labels revised after the results. For Illinois recess, the two AI reference keys yielded 22/22 and 21/22. For California defiance, the eight clear calls with a decisive label from both AI keys matched both keys. That fell short of the ten shared calls required to pass its benchmark. These tests measure precision on selected sets. [California recess](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/bench.json) · [Illinois recess](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/states/il/bench.json) · [California defiance](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/public-data/live/bench-defiance-suspension.json)

<!-- IMAGE: 4-method-accuracy.png — How we check: AI reads and proposes, code decides. -->

## Technical Implementation and Functionality (25%)

The TypeScript application uses public school-directory information to find handbook links, save readable documents, extract page text, select passages, run the AI reader on selected text, and validate candidate evidence. Libraries, tools, and licenses are listed in [public credits](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/CREDITS.md); published findings link to the source handbook and law. The public site serves checked-in snapshots. It includes school, district, law, map, method, and family pages, English and Spanish navigation, and a handbook-link check form.

A production read-only API exposes the four published state snapshots. It reads saved data, makes no AI call, and does not modify the published snapshots; requests can increment a Redis rate-limit counter. The codebase uses Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, the Anthropic TypeScript SDK, unpdf/pdf.js, Mammoth, Z3, Vitest, Playwright, and axe. The reader uses Claude Haiku. Hosting and supporting services include Vercel, Upstash Redis, GitHub, and Internet Archive captures. Full sources, versions, and licenses are listed in [public credits](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/CREDITS.md) and [public sources](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/SOURCES.md).

<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

## Practical Application and Impact (20%)

A family can open a finding, read the exact passage on its cited page, open the linked handbook, and compare it with the law text. The app shows optional next steps tied to a rule card, such as asking a school to review a quoted passage. The published evidence describes the wording in the handbook. Families can use the cited sources to ask about the school's current policy. **This is not legal advice.**

### What experts told me, and what I changed

**Six researchers and advocates read my findings. Three of them asked to work with me.**

**A law professor said the tool could help his own research.** Derek Black, a law professor at the University of South Carolina who wrote *Ending Zero Tolerance*, read three examples:

> “I am both flattered and very impressed by what you have done here. In fact, I could imagine your tool being very useful in my own research and would be interested to chat with you about other types of potential application. Second, yes, these three examples, as I read them, are inconsistent with California regs.”

He also warned that a handbook only *allows* a penalty, so “it is possible that no violations occur in practice.” **What I changed:** we talked by phone, and I built his next idea. Each California school page with a finding now puts the school's own state-reported suspension numbers next to its handbook rule (“Written vs. real”), and a second line shows the numbers for students with disabilities, which he also suggested. Every finding says “appears to conflict” and that a handbook sentence is not proof of what a school does. **What's next with him:** his research assistant is reviewing the California discipline code to pick the rules most worth checking next, and I'll run them across every handbook and send him the results.

**Two University of California research teams invited me to meet them.**

> “What amazing work... this could be incredibly useful.”
> — Hannah R. Thompson, Director, Nutrition Policy Institute, University of California

> “This is really great work.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

Prof. London's team is evaluating California's Recess for All law. She wrote:

> “You uncovered a source of data that Hannah Thompson and I had not thought of... We are thinking seriously about this and will be back in touch.”
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz

Dr. Thompson's research helped shape California's recess law, the law By the Book checks. She pointed out that one of my three examples was a suspension rule, not a recess rule. **What I changed:** each law is its own rule card with its own accuracy test, and the write-up counts findings law by law. She and Prof. London then asked to meet with me and their teams to learn how it works; one of her graduate students is using AI to collect school recess schedules, which could connect to this data. I met with both teams on December 21. They asked me to expand the recess check to every state with a law against taking away recess, and to publish a separate page of clean data their teams can analyze. The longer-term goal we talked about is peer-reviewed papers built on this data.

**An Illinois advocate checked the Illinois findings.**

> “This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level.”
> — Cassie Creswell, executive director, Illinois Families for Public Schools

**What I changed:** she suggested sorting Illinois results by state legislative district, so advocates can bring them to their own lawmakers. The site now does that. She also suggested a next law to check: Illinois' student data privacy law, which requires districts to post their ed-tech contracts.

**Two more researchers.** Dr. Catherine Ramstetter, a school health consultant at Successful Healthy Children, a founding member of the Global Recess Alliance and a co-author of the American Academy of Pediatrics policy statement on recess and author of Why Recess Matters, wrote: “At a glance, it seems accurate. I especially appreciate the information about how it works and how it checks accuracy.” She added: “It could be a helpful tool for other school leaders and recess advocates.” She gave me written permission to name her. She asked to share it with the Alliance's members and newsletter, and I said yes. She also pointed out that one handbook's “as long as the student's physical needs are met” wording needs extra care, and asked to keep seeing updates as it grows. A kinesiology professor who studies children's play at school (not named, no written permission) wrote that it should be used for research and to push for change at schools and districts, and offered to introduce me to a playground and recess organization.

<!-- IMAGE: 5-judges-page.png — /judges: every number linked to its data file. -->

## Presentation and Demonstration (20%)

The judge page leads to the story walkthrough and the live handbook checker. Open the example to see the exact passage, cited page, original file, read date, and law. [Judge page](https://getbythebook.vercel.app/judges)

The demo video (under 3 minutes) opens on one real handbook sentence and the law beside it, then walks through a school page, the live handbook check, the method, the accuracy test and the Chrome extension. Every clip was recorded from the live site. Video: _add the YouTube link here_.

The gallery contains seven 1600×900 production screenshots taken on Dec 5 after the redesign and before the polish release. It shows the earlier home page, a finding beside its handbook page, saved check details, a sentence family, the self-check page, the idle handbook-check form, and California county coverage. [Production gallery](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/gallery/devpost/README.md)

## Built during FRONTIER//26 (from Dec 4, 2026)

The challenge began Dec 4. The work below is dated Dec 5 in Git history and the project release log. The public code snapshot contains the morning release. Later production changes and research drafts are identified by their release status.

- Added the Illinois legislative-district snapshot and matching Minnesota and Oklahoma reader-confirmation summaries so readers can inspect those results by geography or state. Dec 5 commits: `571b26577` (sources), `9e96013cf`, `dbd72ef49`, and `8281e0bef` (data). The changes are in production and in the public source snapshot.
- Updated the home-page example and several navigation/status details in `a93764104` (Dec 5, 12:44 AM PT); the merged `main` snapshot is `69156e161` (Git timestamp Dec 5, 1:42 AM PT; BOARD records the polish release at 2:25 AM). The update changes the example shown on the home page and links `/ca` to the California map.
- Corrected event-facing counts and claims and refreshed the production gallery in `20ffe8b85` (Dec 5, 1:18 AM PT), merged to `next` as `5537588cf` (1:41 AM). BOARD records “writeup fixed on next.”
- Published a clean public source-code copy as one commit, `5acd18b3` (Dec 5, 2:16 PM PT). The public repository lets judges inspect the code, data, and reproducibility checks.
- Updated the story walkthrough and judge demo to use the same handbook example as the home page, with the source file and read date visible. Dec 5 commits: `0df275764`, `65c0ee7d0`, and `f5fccadf7`, merged as `5a54d00e6`. These changes are live and came after the public code snapshot.
- Corrected how the site labels a school-specific handbook hosted on a district website. The home example now identifies it as the school's own handbook, and finding counts stayed the same. The fix went live Dec 5 at `cb90bf3f9`, with the home label restored in `3c7a3fd47`.
- Built a draft California restraint and seclusion rule card and a passage set for human review. The card and research landed Dec 5 on the private integration branch in `474780bc4`, `790f0afea`, and `af548839a`. The card is off, so it contributes no published findings or counts.
- Wrote a draft study comparing handbook findings with school-level California defiance suspension data. The study found too few schools with clear findings to establish a difference in rates. Dec 5 commit `bd400e333`, integrated as `c6cca8197`. The report and analysis are on the private integration branch.

### Written Dec 5–17, 2026, live on the site now

Both pages below were merged on Dec 17 and are live on the site (checked Dec 19). They came after the public code snapshot.

- **Ask a handbook** (`/ask`): pick a school, ask a question, and get an answer only when an exact handbook sentence backs it. A fake quote is rejected. Branch `feat/ask-slim`: first written Dec 5 (`ecf593f1b`, `1cd56d502`, `96f182027`; rebased Dec 17), then slimmed and finished Dec 17 (`7c75b7c15` through `62005c01c`).
- **Written vs. real**: under a school's clear defiance finding, the school page shows the state's own 2025–26 count of defiance-only suspensions at that school. The state counts were added Dec 6 (`ceed306c7`) and the school-page view Dec 17 (`165b72a86`, `c83b2140d`, `52abad3da`, `e1378945f`). Reached `next` on Dec 17; now live.

### Built Dec 20, 2026

- **Chrome extension.** Open a handbook, click the icon, and it checks that handbook and drafts a note. It sends only the page's link. Built Dec 20 (`be317e501`, `a7718f788`, `5846338eb`), merged to `main` the same day; it calls the live site. Install steps: `docs/EXTENSION.md`.

- [ ] Refresh the public code copy with `scripts/public-copy.sh` so it matches production, then change the `5acd18b3` links on this page to the new commit.

## What's next

**Already built:** “Written vs. real” (each California school page with a finding shows the school's own state-reported suspension numbers next to its handbook rule) and “Ask a handbook” (a family asks a plain question and gets back the exact handbook sentence, with code checking that the quote is really on its page) are both live on the site now.

**Five things, in order.**

- **Prof. Black's list.** His research assistant is reviewing the California discipline code to pick the rules most worth checking next. I'll run them across every handbook and send him the results.
- **Every state with a recess law.** Dr. Thompson's and Prof. London's teams asked me to expand the recess check to every state with a law against taking away recess.
- **A data page for researchers.** A separate page of clean data their teams can analyze (link to /data once it is live).
- **Did schools fix it?** Re-read every handbook each school year and compare the old and new copies, so “0 marked fixed” becomes a real measure.
- **More states and laws, carefully.** Draft rule cards for Connecticut, New Jersey, Tennessee and West Virginia recess and California fee, Social Security number and immigration-question rules are written but off. Each one goes live only after it passes the same accuracy test.
- **Illinois student data privacy.** Ms. Creswell suggested checking Illinois' student data privacy law (SOPPA), which requires districts to post their ed-tech contracts.

## Before the challenge (started Nov 25, 2026)

By the Book began as a California handbook checker built with Next.js, TypeScript, a document pipeline, and saved accuracy benchmarks. Before FRONTIER//26 began, the project added Illinois recess results, California willful-defiance and suspension checks, separate human- and AI-labeled benchmark sets, citations and archive links, and English/Spanish navigation. Before the challenge, it also published data for California, Illinois, Minnesota, and Oklahoma and added logic checks with Z3. The read-only API and MCP tools gained four-state support on Dec 1 (`7f1b72c37`), which reached the integration branch Dec 2 (`886faa3b5`). The major visual redesign reached production Dec 3 (`340ec9c9c`).

## Tools, datasets, and sources

State education directories supplied school records. Public school and district handbooks supplied the text. Illinois district boundaries came from Census TIGER/Line and school locations from NCES EDGE. I used Claude Code, Claude, and OpenAI Codex to build and review the project. Claude Haiku labels shortlisted passages. Claude and Codex supplied separate AI review labels, and both readers for the Dec 5 restraint and seclusion draft were Claude models. The full library, data, and AI disclosures are in the project credits. [Credits](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/CREDITS.md) · [Source catalog](https://github.com/Vedu-2011/by-the-book-public/blob/5acd18b3/docs/SOURCES.md)
