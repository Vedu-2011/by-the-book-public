# By the Book — Teens in AI Global Challenge 2027

<!-- Numbers re-checked Dec 17, 2026 against the live https://getbythebook.vercel.app/api/v1/stats and public-data/live/ (handbooks read, clear handbooks, per-rule counts, benchmarks, repealed-law scan, school counts): all match, so no number changed. Production data has not changed since the Dec 5 release. Re-check again if a new data snapshot ships before submitting. -->

**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look — Best AI Hack, IceHacks 2026 · Wattch — Honorable Mention, STEM2Connect AI Hackathon 2026

**Why I built this:** A sociologist who studies recess said in [a Slate article](https://slate.com/technology/2026/09/recess-high-school-teenagers-learning.html) this September that recess laws have no tracking systems. I'm a high-school student in Fremont, California, so I built one piece of that tracker: software that reads the handbooks schools actually give families.

**I pulled the text from 2,082 documents linked from school and district websites, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law, and By the Book drafts a note you can send to the school.**

Charles F. Brown Elementary's 2025–26 handbook says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law. Nobody had to sue anyone to find it. It was sitting in a public PDF.

<!-- IMAGE: 1-home-first-screen.png — The home page: "120 school documents print a rule that appears to conflict with state law", text pulled from 2,082 documents, and the page-19 sentence beside the law. -->

By the Book shows the exact quote, the page, a link to the school's own file, the date I read it, and the law text with its link. A parent can check it in a minute without a lawyer. It never sends anything: the note is yours to copy and send.

> **Try it in 60 seconds (3 clicks)**
>
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Open the school's file” and read the sentence on page 19 of the school's own handbook. Then click “Copy the note”.
> 2. **Check a handbook.** Open the [live check](https://getbythebook.vercel.app/check?example=clear) (a sample handbook, no typing), or paste any handbook link into [the check page](https://getbythebook.vercel.app/check).
> 3. **See every number.** Open [/judges](https://getbythebook.vercel.app/judges): each number links to the data file it comes from.

<!-- IMAGE: 2-finding-page.png — A finding page: "One sentence in this school's handbook appears to conflict with state law", the law, and the sentence with its page picture. -->

## Judge's map

**Where a judge sees each part of the Teens in AI rubric.**

| Criterion | Where to look |
|---|---|
| Best AI use and ethics | [/how-we-check](https://getbythebook.vercel.app/how-we-check): what AI does, what code decides, and what it never says (“broke the law”). |
| Social impact | [a finding page](https://getbythebook.vercel.app/school/09619296005599): a real sentence, the law, and a note you can send. |
| Coding and implementation | [/judges](https://getbythebook.vercel.app/judges): answer-key results with data links. Public repo: `npm run reproduce`. |
| User experience and accessibility | [/check](https://getbythebook.vercel.app/check?example=clear), [/es](https://getbythebook.vercel.app/es) (Spanish), and a phone-size view of every page. |
| Creativity | [/repealed](https://getbythebook.vercel.app/repealed), and a second logic checker (Z3). |


**Public code repository:** [Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public)

**AT A GLANCE** — By the Book compares public school handbook sentences with state law and lets families inspect the source and evidence. **Real data:** I pulled the text from 2,082 documents linked from school and district websites in four states, most of them student or family handbooks; 120 of them have a clear finding that appears to conflict with a law. 106 census-confirmed CA/IL handbooks (confirmed by two separate AI readers who did not see the engine's answer); 89 (59 California recess and 30 Illinois recess) come from rules whose accuracy benchmarks passed. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 handbooks. Minnesota passed a hidden accuracy test on Dec 23. Both blind AI answer keys agreed with all of Oklahoma's clear calls (7 of 7 and 6 of 6), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet. None marked fixed. Counts: the four state indexes in `public-data/live/`, generated Nov 30, 2026 from California and Illinois snapshots dated Nov 26, and Minnesota and Oklahoma snapshots dated Nov 28. **Try it in 60 seconds:** [the judge page](https://getbythebook.vercel.app/judges). **Video:** not yet recorded. In a 20-handbook comparison, By the Book had already identified 10 positive handbooks; plain AI given the exact law text found all 10 of those sentences, so this is not an independent recall test. By the Book’s quotes were on-page in 12/12 cases; plain AI with law text was on-page in 34/36 and flagged 6/10 clean handbooks. Without the law, plain AI found 0/10 in round 1. Baseline details and limits.

The American Academy of Pediatrics' 2026 policy says recess supports children's social, emotional, physical, and cognitive development, and recommends that it not be withheld for academic or punitive reasons ([AAP policy statement](https://publications.aap.org/pediatrics/article/157/6/e2026077025/207527/The-Crucial-Role-of-Recess-in-School-Policy)).

## Best AI use & ethics

I use AI for one small part of the job: reading a few handbook passages that a search step has selected. Claude Haiku returns a preliminary conflict, no-conflict, or unclear label for a selected passage. It may be wrong. TypeScript and the publication checks determine which results can appear; the label does not establish that a school acted against the law.

Code makes the next checks. It confirms that the quote appears in the extracted handbook text, checks the grades and year against the law card, checks nearby context for exceptions, and rejects personal contact details. AI can rule a passage out; TypeScript assigns “clear” only after the stored quote and scope checks pass. If the evidence is incomplete, the result can stay “possible,” be left out, or say “can't tell.” The app links the quote to the public handbook and the law, labels school and district sources, and says “This is not legal advice.” The app does not contact schools.

The system does not store or display student or staff names, emails, or phone numbers. It publishes short passages, not whole handbooks. The checks run separately for each law and state. California includes recess restrictions under Education Code § 49056 and willful-defiance suspensions under §§ 48900(k) and 48901.1. Illinois checks recess under 105 ILCS 5/27-715(e). A law card stays separate from another state's rules.

The benchmark exposes some mistakes. On frozen California recess passages, the system got 20/21 (95% Wilson 77.3–99.2%) clear matches right on the planner key, 18/20 (95% Wilson 69.9–97.2%) on the blind Codex key, and 6/6 (95% Wilson 61.0–100%) on human-labeled practice passages; those sets had 80, 75, and 28 decided passages. The planner key has 42 of 150 labels revised after results; one person labeled 41 practice passages; 6 were excluded before scoring, leaving 35 scored (28 decided and 7 unclear); Codex’s 100 hidden labels are blind. Illinois recess scored 22/22 (95% Wilson 85.1–100%) and 21/22 (95% Wilson 78.2–99.2%) on its two AI keys. These precision scores do not measure every missed conflict. See `public-data/live/bench.json` and `public-data/live/states/il/bench.json`.


Rule-specific clear handbooks (editions and translations counted once): 59 California recess handbooks, 19 California defiance handbooks, and 30 Illinois recess handbooks. Two handbooks appear under both California laws, so the California total is 76. Only California recess and Illinois recess passed accuracy benchmarks; California defiance had 8 jointly decided clear calls, below its 10-call minimum.



**More current evidence.** The California repealed-law scan found 14 files citing Education Code § 44807.5 among 1,305 distinct readable files. Eight files print the former rule, covering 30 schools; six are for school years after repeal and two are older copies. Six other files cite only the section number. The 1,305 scanned files are a separate measure from the index’s 1,291 document groups, grouped by link owner. Illinois had 0 of 376 scanned files citing old section 27-6.3. The production read-only API serves all four states. Its API and four read-only MCP tools use published data and make no AI calls or writes. See `docs/DEADLAW.md` and `docs/API.md`.

## Social impact

School rules can affect a student's day, but a long handbook can be hard to compare with a law. By the Book helps a student or family find a sentence, see the page and law beside it, and decide what to ask next. Source links keep the original document in view. A result is evidence to inspect, not a judgment about a school or a substitute for legal advice.

The current data covers California, Illinois, Minnesota, and Oklahoma. California lists 7,680 schools, and I pulled the text from 1,291 California documents; 76 documents with a clear finding meet the census rule confirmed by two separate AI readers who did not see the engine's answer. Illinois lists 2,537 schools and I pulled the text from 388 Illinois documents; 30 documents meet that rule. Minnesota lists 595 schools and I pulled the text from 296 Minnesota documents; two separate AI readers blind to the engine's answer confirmed clear results in 9 documents. Oklahoma lists 1,020 schools and I pulled the text from 107 Oklahoma documents; two such readers confirmed clear results in 5 documents. Neither index has a separate accuracy benchmark. Together, that is text from 2,082 documents, and 120 documents with a clear finding that appears to conflict with a law. Of the CA/IL handbooks, 89 (59 California recess and 30 Illinois recess) are under rules with passed accuracy benchmarks. The California defiance gate missed its 10-call minimum: both keys decided only 8 clear calls. Two California handbooks appear under both laws. None are marked fixed. District handbooks can cover multiple schools, so school and handbook totals differ. Sources: the four indexes in `public-data/live/`, generated Nov 30, 2026.

The American Academy of Pediatrics' 2026 policy statement describes benefits of recess and recommends protecting it from academic or punitive withholding. By the Book does not turn that health guidance into a legal rule. It checks only the laws saved in its law cards. The AAP statement is a reason the question matters; the linked statutes are what the checker compares against.

### What experts told me, and what I changed

**Six researchers and advocates looked at examples of my findings. Three of them invited me to meet or talk.**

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

Dr. Thompson's research helped shape California's recess law, the law By the Book checks. She pointed out that one of my three examples was a suspension rule, not a recess rule. **What I changed:** each law is its own rule card (Minnesota passed a hidden accuracy test on Dec 23; Oklahoma still needs a bigger one), and the write-up counts findings law by law. She and Prof. London then asked to meet with me and their teams to learn how it works; one of her graduate students is using AI to collect school recess schedules, which could connect to this data. I met with both teams on December 21. They asked me to expand the recess check to every state with a law against taking away recess, and to publish a separate page of clean data their teams can analyze. The longer-term goal we talked about is peer-reviewed papers built on this data.

**An Illinois advocate checked the Illinois findings.**

> “This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level.”
> — Cassie Creswell, executive director, Illinois Families for Public Schools

**What I changed:** she suggested sorting Illinois results by state legislative district, so advocates can bring them to their own lawmakers. The site now does that. She also suggested a next law to check: Illinois' student data privacy law, which requires districts to post their ed-tech contracts.

**Two more researchers.** Dr. Catherine Ramstetter, a school health consultant at Successful Healthy Children, a founding member of the Global Recess Alliance and a co-author of the American Academy of Pediatrics policy statement on recess and author of Why Recess Matters, wrote: “At a glance, it seems accurate. I especially appreciate the information about how it works and how it checks accuracy.” She added: “It could be a helpful tool for other school leaders and recess advocates.” She gave me written permission to name her. She asked to share it with the Alliance's members and newsletter, and I said yes. She also pointed out that one handbook's “as long as the student's physical needs are met” wording needs extra care, and asked to keep seeing updates as it grows. A kinesiology professor who studies children's play at school (not named, no written permission) wrote that it should be used for research and to push for change at schools and districts, and offered to introduce me to a playground and recess organization.

<!-- IMAGE: 4-method-accuracy.png — How we check: AI reads and proposes, code decides. -->

## Coding & implementation

I built the site, pipeline, and checking engine in TypeScript. The pipeline uses public school directories, finds handbook links, downloads public files, extracts page-by-page text, and saves source details. Search narrows the text. The AI reader returns a preliminary conflict, no-conflict, or unclear label for a selected passage. The validator checks the quote, grade range, handbook year, nearby context, and contact details. A decision step keeps clear, possible, and uncertain outcomes separate. Published JSON files power the site; the original stays at its public source.

The app has school search, state and law pages, a map, method page, and handbook-link check. An Internet Archive timeline shows saved-page dates and wording, not why a change happened. Navigation is in English and Spanish. The Nov 28 QA crawl checked 1,248 production and next pages at 375px and 1440px. It reported zero broken pages or links, zero serious or critical axe issues, and zero pages that scrolled sideways at 375px; two Spanish pages contained English text (translated on Dec 22). The crawl details are in `docs/SITE-QA.md`. Local mobile Lighthouse scores were 100 for Performance, Accessibility, Best Practices, and SEO on home, school, and check routes; the noindex story route scored 60 for SEO. These are limited local checks. See `docs/AUDIT-1.md`.

## User experience & accessibility

The judge page shows an example: open the quote, inspect its source, then read the law. Search finds schools by name. Results identify school or district handbooks; possible stays separate from clear. Visitors can switch languages, use visible keyboard focus, and read the site on a phone. The map does not imply every school has an online handbook.

The check screenshot shows the live production form before submitting a URL; no check was run for that image. The live app is [getbythebook.vercel.app](https://getbythebook.vercel.app/); start at its [judge page](https://getbythebook.vercel.app/judges).

## Creativity

Instead of asking people to trust a red warning, By the Book gives them a short path to check the sentence themselves. A saved-copy timeline can put the sentence in a longer history. A benchmark makes a set of correct and incorrect predictions visible. The combination of source links, code checks, and uncertainty labels is meant to make an AI-assisted result easier to question.

The video has not been recorded. Round 1 plain AI without the law found 0/10 known cases; in round 2, plain AI with exact law text found 10/10, matching By the Book. Plain AI with the law put 34/36 quotes on the cited page and flagged 6/10 clean handbooks; By the Book quotes were on-page in 12/12 cases. This is a small, bounded test, not a claim of general superiority. See `docs/BASELINE.md`.

This write-up is for the Teens in AI Global Challenge 2027. The entrant must meet the event’s age rules at entry.

<!-- IMAGE: 5-judges-page.png — /judges: every number linked to its data file. -->

## Results

| Measure | Current snapshot | Where to verify |
|---|---:|---|
| California schools listed | 7,680 | `public-data/live/index.json` |
| California documents I pulled text from | 1,291 | `public-data/live/index.json` |
| California clear matches | 76 documents with a clear finding across two rules | `public-data/live/index.json` |
| Illinois schools listed | 2,537 | `public-data/live/states/il/index.json` |
| Illinois documents I pulled text from | 388 | `public-data/live/states/il/index.json` |
| Illinois clear matches | 30 documents with a clear finding | `public-data/live/states/il/index.json` |
| Combined totals | text from 2,082 documents; 120 with a clear finding (106 census-confirmed CA/IL; 89 under passed rule benchmarks); 0 marked fixed | four state indexes |

The source snapshots are generated Nov 30, 2026 from California and Illinois snapshots dated Nov 26, and Minnesota and Oklahoma snapshots dated Nov 28. The counts refer to handbook files and published results, not individual students. Some district handbooks are attached to several schools; California's 76 current documents combine 59 recess and 19 defiance documents, with two counted under both laws. A “clear” match means the code checks passed for that result. It does not establish what happened to a student or how a school applied a policy.

*Image: The current snapshot at a glance*

<!-- IMAGE: 3-check-result.png — The live check: one passage appears to conflict with California law. -->

## Check it yourself in 5 minutes

1. Start at [the judge path](https://getbythebook.vercel.app/judges), where a guided example points to its evidence.
2. Search Capri Elementary and open its school page. Check whether the source label says school or district; this example uses a Campbell Union district handbook.
3. Read the page 31 sentence, then open the linked public PDF. Compare the sentence in context instead of relying only on the app's summary.
4. Open the California law text linked by the finding. The page uses cautious wording, provides the date and source, and says it is not legal advice.
5. Open the method and benchmark views. Check what the AI does, what the validator checks, how many passages each answer key scored, and what the benchmark cannot measure.
- **Chrome extension.** Open a handbook, click the icon, and it checks that handbook and drafts a note. It sends only the page's link (`docs/EXTENSION.md`).

*Image: A passage with its official law link*

## One real case

A current result for Capri Elementary points to the Campbell Union 2026–27 Parent/Guardian Handbook, a district document. The directory connects the school to that district. The pipeline downloads the linked PDF, records the file fingerprint and source address, and extracts text by page. Search selects the passage for the recess rule. The AI reader describes the selected passage in structured fields. It does not receive authority to publish a legal conclusion. Code checks that the quote occurs in the extracted text, that the school grades and handbook year fit the card, that nearby context does not reverse the meaning, and that the quote has no personal contact details.

The result displays the sentence: “A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student’s physical needs are met.” It identifies page 31 and links to the original handbook and California Education Code § 49056. The published state marks this a clear match according to the defined checks. A student or family can inspect the full page and the linked law, and can decide what question to ask. The app does not contact the school, store names, or tell a family what legal action to take.

A useful safety boundary is that the quoted finding is limited to the passage. The checker cannot know whether the sentence was applied to any particular student. It cannot replace the full handbook, the current law, or advice from a qualified person. The source could also change after the saved snapshot. For those reasons, the output includes the date and source link and keeps “This is not legal advice” visible.

*Image: Saved archive captures of the source page*

## Picture guide

The seven production screenshots show the home page; a real Capri finding beside its handbook page image; the saved check details for that finding; a law-related sentence family; the self-check page; the idle handbook-check form before submission; and the California county coverage table. The check form image contains no submitted URL or generated result.

## What this does not show

The data covers four states, not every US school. Files can be unreadable, missing, old, or district-posted. The 106 is a count of CA/IL documents, not students; MN and OK have separate AI-reader confirmations and no accuracy benchmark. “Clear” is not a legal finding. Benchmarks test limited samples, not every possible error. Zero fixed means no file is marked fixed in these snapshots, not that no school changed a policy.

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

By the Book is also being entered in Arbiter Hacks V1 and GenHacks. Each event has its own judging criteria and project description.
