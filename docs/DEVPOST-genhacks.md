<!-- Planner note (rules re-read Dec 17, 2026, https://genhacks-open.devpost.com/rules): deadline Dec 26, 2026, 5:00 PM Eastern (2:00 PM PT). Rules ask for: a project started after the hackathon began (By the Book started Nov 25; the event opened Nov 1); every open-source library, API, template and AI tool listed (see "Tools used"); a video of 3 minutes or less with embedding on; a code link; a track. The rules page and the overview set NO one-project-per-team limit. The earlier Wattch entry is still on Devpost as a safety net: keep it until By the Book is submitted, then the planner withdraws or leaves it only when Vedhanth says so (Wattch was built for Triple H, so check its start date before leaving both in). Organizers may move a project to a better-fitting track. -->

# By the Book — GenHacks

**Track:** AI, Agentic Systems, Cybersecurity, and Dev Tools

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

**Where a judge sees each part of the GenHacks rubric.**

| Criterion | Where to look |
|---|---|
| Impact (25) | [a finding page](https://getbythebook.vercel.app/school/09619296005599): a real sentence, the law, and a note you can send. [/judges](https://getbythebook.vercel.app/judges): 120 of 2,085 handbooks. |
| Technical execution (25) | [/how-we-check](https://getbythebook.vercel.app/how-we-check), [/judges](https://getbythebook.vercel.app/judges) (answer-key results with data links), [/check](https://getbythebook.vercel.app/check?example=clear) (live check). Public repo: `npm run reproduce`. “What I built during the hackathon” below. |
| Creativity (25) | AI reads, code decides, and a second logic checker. [/repealed](https://getbythebook.vercel.app/repealed): repealed rules still in print. |
| Presentation (25) | The demo video (Devpost video box), [/judges](https://getbythebook.vercel.app/judges), and this write-up. |


**Public code repository:** [Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public)

**AT A GLANCE** — By the Book compares public school handbook sentences with state law and lets families inspect the source and evidence. **Real data:** 2,085 handbooks read across four states; 120 current handbooks have a clear finding that appears to conflict with a law. 106 census-confirmed CA/IL handbooks (confirmed by two separate AI readers who did not see the engine's answer); 89 (59 California recess and 30 Illinois recess) come from rules whose accuracy benchmarks passed. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 handbooks. Neither state index has a separate accuracy benchmark. None marked fixed. Counts: the four state indexes in `public-data/live/`, generated Nov 30, 2026 from California and Illinois snapshots dated Nov 26, and Minnesota and Oklahoma snapshots dated Nov 28. **Try it in 60 seconds:** [the judge page](https://getbythebook.vercel.app/judges). **Video (under 3 minutes):** _add the YouTube link here_. **Simple-method comparison:** in a 20-handbook comparison, By the Book had already identified 10 positive handbooks; plain AI without the law found 0/10 of those known sentences in round 1, then recovered all 10 when given the exact law text in round 2. Quotes were on the cited page in 12/12 By the Book cases and 34/36 plain-AI cases; plain AI flagged 6/10 clean handbooks. This was a small, bounded comparison, not a general accuracy result. See `docs/BASELINE.md`.

The American Academy of Pediatrics' 2026 policy says recess supports children's social, emotional, physical, and cognitive development, and recommends that it not be withheld for academic or punitive reasons ([AAP policy statement](https://publications.aap.org/pediatrics/article/157/6/e2026077025/207527/The-Crucial-Role-of-Recess-in-School-Policy)).

Rule-specific findings: 59 California recess handbooks, 19 California defiance handbooks, and 30 Illinois recess handbooks; two handbooks appear under both California laws, so the California total is 76. The California recess and Illinois recess benchmark gates passed; the defiance gate did not meet its 10-case minimum, with 8 shared clear calls. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 handbooks; neither state index has a separate accuracy benchmark.

## What experts told me, and what I changed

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

## Impact

School handbooks can be long and hard to compare with state rules. A parent or student might find a sentence about missing recess or suspension but still need to locate the law and understand whether it applies. By the Book puts a short handbook quote and the related law together, then links to the original handbook so a person can read the surrounding pages. It gives families a place to start their own questions. It does not make a legal decision for them.

Together, the current snapshots report 2,085 handbooks read and 120 current handbooks with a clear finding that appears to conflict with a law. California has 76 current clear handbooks across two checked laws; Illinois has 30. The current CA/IL census had 159 distinct clear passages covering 481 school finding rows, plus 391 other passages. Two readers confirmed 382 of those 481 school finding rows (293 CA, 89 IL); 99 prior clear rows became possible. These passage and finding-row counts are distinct from the 106 census-confirmed CA/IL handbooks. The California recess and Illinois recess benchmark gates passed (59 + 30 = 89); the defiance gate missed its minimum because only 8 clear calls were decided by both keys, below 10. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 handbooks; neither index has a separate accuracy benchmark. Two California handbooks (editions and translations counted once) appear in both law counts. No files are marked fixed. The indexes were generated Nov 30, 2026 from CA/IL snapshots dated Nov 26 and MN/OK snapshots dated Nov 28. School counts are 7,680 CA, 2,537 IL, 595 MN, and 1,020 OK. District handbooks can apply to multiple schools, so these units differ.

California's first check looks at recess restrictions under Education Code § 49056. Its second check looks at suspension for willful defiance under Education Code §§ 48900(k) and 48901.1. Illinois's check uses 105 ILCS 5/27-715(e). By the Book keeps each state's law and evidence separate. A family can follow the law link and handbook link without taking the app's word for it.

<!-- IMAGE: 4-method-accuracy.png — How we check: AI reads and proposes, code decides. -->

## Technical execution

### What I built during the hackathon

I started this project on Nov 25, 2026. Since then, I built a TypeScript site, a school and handbook data pipeline, a passage search step, an AI-assisted reader, and code that checks each proposed match. I added data for California, Illinois, Minnesota, and Oklahoma, a county map, school pages, an explanation of the method, a Spanish interface, and a way to check a handbook link. I also added an Internet Archive timeline that shows saved versions of a handbook page. On Dec 20 I added a Chrome extension that checks the handbook open in your tab and drafts the note (`docs/EXTENSION.md`). The Git history records these dated changes; `docs/BUILD-LOG.md` lists work by day.

The reader uses Claude Haiku to fill in structured fields about passages selected by search. It does not decide what is published. TypeScript code checks that the quote appears in the extracted text, that grades and handbook year fit the rule, and that nearby text does not change the meaning. It also checks for personal contact details. AI can rule a passage out; TypeScript applies the documented checks before assigning the published label. If evidence is incomplete, a result may be marked possible or omitted. The app does not store or display student or staff names, emails, or phone numbers.

The California recess rule passed its published precision gate on a frozen set: 20/21 (95.2%; 95% Wilson 77.3–99.2%) clear matches right on the planner key and 18/20 (90%; 95% Wilson 69.9–97.2%) on the blind Codex key. A person-labeled practice set scored 6/6 (100%; 95% Wilson 61.0–100%). The three sets had 80, 75, and 28 decided passages. One person labeled 41 practice passages; 6 were excluded before scoring, leaving 35 scored (28 decided and 7 unclear). The planner key includes 42 labels revised after seeing results and is not fully blind; the Codex key's 100 labels are blind. The result is a precision measurement on those scored passages, not proof that the engine finds every conflict. California defiance is separate from recess: each key was right on 8/8 shared clear calls, but that gate did not pass because it requires at least 10. See `public-data/live/bench.json`, `public-data/live/bench-defiance-suspension.json`, and `public-data/live/states/il/bench.json`.




**More current evidence.** The California repealed-law scan found 14 files citing Education Code § 44807.5 among 1,308 distinct readable files. Eight files print the former rule, covering 30 schools; six are for school years after repeal and two are older copies. Six other files cite only the section number. The 1,308 scanned files are a separate measure from the index’s 1,294 handbook groups, grouped by link owner. Illinois had 0 of 376 scanned files citing old section 27-6.3. The production read-only API serves all four states; its API and four read-only MCP tools use published data and make no AI calls or writes. See `docs/DEADLAW.md` and `docs/API.md`.

## Creativity

The project treats the handbook sentence as something a person should be able to inspect, not just a label. A result includes the exact quote, page, source, date read, and law link. The saved-copy timeline adds dates from the Internet Archive, but it only shows when text appeared in an archived page. It cannot tell why a school chose or changed its wording.

AI can help with reading lots of text, but its answer can be wrong. I use the model for a small reading task, then use ordinary code to check what can be checked. A benchmark makes some errors visible. When the available evidence is not enough, the system keeps that uncertainty rather than calling every sentence a match.

## Presentation

Try the [judge page](https://getbythebook.vercel.app/judges), which is meant to show a result and the checking steps in about a minute. You can follow the quote to the handbook and open the law alongside it. The site has English and Spanish navigation. The seven production gallery screenshots show the home page, Capri finding and page image, its saved check details, a real sentence family, the self-check page, the idle check form, and the method coverage table. The check screenshot shows no submitted URL or generated result.

The demo video runs under 3 minutes. It opens on one real handbook sentence from Charles F. Brown Elementary and the California law beside it, then walks through a school page, the live handbook check, the method, the accuracy test and the Chrome extension. Every clip was recorded from the live site. In the 20-handbook baseline, plain AI given the exact law text recovered all 10 sentences By the Book had already identified in the positive handbooks; this is not an independent recall test. By the Book quotes were on the cited page in 12/12 cases; plain AI with law text got 34/36 on-page, and flagged 6/10 handbooks judged clean. Plain AI without the law found 0/10 in round 1. These are small tests; see `docs/BASELINE.md` for the prompts, dates, costs, and misses.

By the Book is entered in the **AI, Agentic Systems, Cybersecurity, and Dev Tools** track. The tools and data sources used are listed below.

### Tools used

I used Claude Haiku 5.5 to read selected handbook passages; Claude Code, Claude, and OpenAI Codex to help plan and build the project. The app is made with Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, and MiniSearch. The pipeline uses unpdf/pdf.js for PDF text and Mammoth for DOCX text. Vitest, Playwright, and axe are used for checks. The project uses the California Department of Education school directory, Illinois State Board of Education directory, U.S. Census county boundary files, Minnesota and Oklahoma school directories, public handbooks, the Internet Archive, Vercel, GitHub, and Upstash Redis. The complete versions, licenses, data sources, and service details are in `docs/CREDITS.md`.

<!-- IMAGE: 5-judges-page.png — /judges: every number linked to its data file. -->

## Results

| Measure | California | Illinois | Minnesota | Oklahoma | Combined |
|---|---:|---:|---:|---:|---:|
| Schools in state directory | 7,680 | 2,537 | 595 | 1,020 | 11,832 |
| Handbooks read | 1,294 | 388 | 296 | 107 | 2,085 |
| Handbooks with a clear finding | 76 current handbooks | 30 current handbooks | 9 clear under two-reader review | 5 clear under two-reader review | 120 |
| Handbooks marked fixed | 0 | 0 | 0 | 0 | 0 |
| Snapshot generated | Nov 30, 2026 | Nov 30, 2026 | Nov 30, 2026 | Nov 30, 2026 | Nov 30, 2026 |

Sources: the four state indexes in `public-data/live/`. School-directory counts can be summed because states are separate; a district handbook can serve several schools, so the 120 current handbooks with clear findings are not counts of schools or students. California's 76 unique current handbooks combine 59 recess and 19 defiance handbooks, with two counted under both laws. Zero marked fixed describes the data state, not whether any school changed its handbook.


<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

## Check it yourself in 5 minutes

1. Open [the judge page](https://getbythebook.vercel.app/judges). It shows a short route through a real example and explains where the evidence appears.
2. Search for Capri Elementary and open its page. Note the “district handbook” label: this is a Campbell Union document shared by schools in that district.
3. Read the page 31 quote and open the handbook link. The quote in the result is the sentence extracted from that public file. The surrounding PDF page remains available from the original source.
4. Open the law link beside it. The app's language is “appears to conflict with.” It links the rule text and keeps a “This is not legal advice” notice beside the explanation.
5. Open the method page and its accuracy section and inspect the test split, answer keys, counts of decided passages, and known limits. Then use the map or change the interface to Spanish.
6. Install the Chrome extension (`docs/EXTENSION.md`), open a handbook and click the By the Book icon. It checks that handbook and drafts a note. It sends only the page's link.


## One real case

For the Capri Elementary example, the school directory supplies the public school record and district relationship. The handbook pipeline finds a Campbell Union document, downloads it, and stores a fingerprint and source details. A text step extracts the PDF page. Search selects a passage on page 31 for the California recess card. Claude Haiku returns a structured reading of that passage. TypeScript checks whether the proposed quote is in the extracted text, whether the grades and school year match the rule's scope, whether nearby words override the reading, and whether the quote contains personal contact details.

The current live result contains this sentence from the Campbell Union 2026–27 Parent/Guardian Handbook: “A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student’s physical needs are met.” It is listed on page 31, with the district's source URL and the handbook year. The output is a clear match under the project's rule checks. That label means the defined checks passed; it is not a court decision or a human review of the school's practice. A reader can open the original PDF, read the full page, and open California Education Code § 49056 from the result.

This example is also a useful architecture trace. AI proposes fields about a selected sentence. Ordinary code checks the proposed quote and scope. The published page can show the evidence only after those checks pass. When a check fails or evidence is missing, the engine can keep a result possible or omit it. The same process is not a promise that every relevant sentence was found: the pipeline depends on documents that are online, accessible, and readable as text.


## Reading the gallery

The production gallery contains seven screenshots: the home page; a real Capri finding with its handbook page image; Capri’s saved check details; a law-related sentence family; the self-check page; the idle handbook-check form before submission; and the California county coverage table. Captions in `docs/gallery/devpost/README.md` describe each screenshot. No screenshot depicts an Illinois finding, map, Spanish page, synthetic check stream, or accuracy chart.

## What this does not show

The 2,085 handbook count is not a count of every school handbook in these four states, and it is not national coverage. Online availability and file quality limit what can be read. A “clear match” is the output of this project's checks, not a court or agency decision. Benchmarks test a defined set of passages; they do not measure all possible misses. The zero fixed count means this snapshot marks no handbook fixed. It does not mean that no school has updated a policy. The app does not contact schools or tell a family what legal step to take. “This is not legal advice.”

## What's next

**Already built:** “Written vs. real” (each California school page with a finding shows the school's own state-reported suspension numbers next to its handbook rule) and “Ask a handbook” (a family asks a plain question and gets back the exact handbook sentence, with code checking that the quote is really on its page) are both live on the site now.

**Five things, in order.**

- **Prof. Black's list.** His research assistant is reviewing the California discipline code to pick the rules most worth checking next. I'll run them across every handbook and send him the results.
- **Every state with a recess law.** Dr. Thompson's and Prof. London's teams asked me to expand the recess check to every state with a law against taking away recess.
- **A data page for researchers.** A separate page of clean data their teams can analyze (link to /data once it is live).
- **Did schools fix it?** Re-read every handbook each school year and compare the old and new copies, so “0 marked fixed” becomes a real measure.
- **More states and laws, carefully.** Draft rule cards for Connecticut, New Jersey, Tennessee and West Virginia recess and California fee, Social Security number and immigration-question rules are written but off. Each one goes live only after it passes the same accuracy test.
- **Illinois student data privacy.** Ms. Creswell suggested checking Illinois' student data privacy law (SOPPA), which requires districts to post their ed-tech contracts.

## Also entered in

By the Book is also being entered in Arbiter Hacks V1, FRONTIER//26, ForgeHacks December 2026 and Teens in AI Global Challenge 2027. The same project has a separate event-specific description for each entry.
