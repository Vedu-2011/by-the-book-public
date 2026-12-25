# By the Book — ForgeHacks December 2026

**Unused draft. By the Book is not entered in ForgeHacks.**

<!-- Planner notes (do not paste). Live Overview + Rules read Dec 17, 2026 (https://forgehacks-december-2026.devpost.com/
and /rules). Submissions open Sun Dec 20, 12:00 PM ET (9:00 AM PT) and close Sun Dec 27, 12:00 PM ET (9:00 AM PT).
Teams of 1–4 students, ages 13+, under-18s need a parent's OK. One submission per team (only the newest one is judged).
Required, or the entry is not judged: title + short description, ONE track, a public demo video of 3 minutes or less
(YouTube/Vimeo), a public GitHub repo with a clear README, and a written description covering: problem + target users,
technical approach + how AI is used, real-world impact, and — because this project existed before — WHAT WAS ADDED DURING
THE HACKATHON. The rules say: "Projects must be substantially created during the hackathon period. Pre-existing projects
are not eligible unless the submission clearly states what was added during the event." That makes the "What I added"
section below the most important part of this entry; fill it from git log on Dec 27 and keep it honest. Rubric: five
criteria, weighted equally — Real-World Impact & Relevance, Technical Implementation & AI Use ("not just a wrapper"),
Innovation & Creativity, Execution & Completeness ("how much was actually shipped during the hackathon"), Presentation &
Communication. Track: AI for Social Good ("support communities", "resources for underserved groups"). AI + Education is the
other fit. Pick one. Numbers: the four live state indexes in public-data/live/ (also /api/v1/stats, checked Dec 17). -->

**Track:** AI for Social Good

**Built during ForgeHacks (Dec 20–27):** a Chrome extension that checks any open school handbook against the laws I track and drafts a note you can send (live Dec 20, commit `be317e501`, [code](https://github.com/Vedu-2011/by-the-book-public/tree/main/extension)).
<!-- FILL Dec 27: add ONLY items that are live, each with commit + live link (author date Dec 20, 9:00 AM PT or later). Still building, do NOT list yet: the recess-law list for every state + DC (written Dec 21, docs/LAWS-RECESS-ALL-STATES.md, not on the live site), new states, the /data page for researchers. -->

By the Book existed before ForgeHacks. I started it on Nov 25, 2026. Most of what you see on this page was built before Dec 20; the list under "What I added during ForgeHacks" is the part built during the event.

**Short description:** By the Book reads public school handbooks and finds rules that appear to conflict with state law. Every finding shows the exact sentence, the page, the school's own file and the law, so a family can check it in a minute.

**Live site:** [getbythebook.vercel.app](https://getbythebook.vercel.app/) · **Public code:** [github.com/Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public) · **Video (under 3 minutes):** _add the YouTube link here_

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

**Where a judge sees each part of the ForgeHacks (five equal parts) rubric.**

| Criterion | Where to look |
|---|---|
| Real-world impact and relevance | [a finding page](https://getbythebook.vercel.app/school/09619296005599): a real sentence, the law, and a note you can send. [/judges](https://getbythebook.vercel.app/judges). |
| Technical implementation and AI use | [/how-we-check](https://getbythebook.vercel.app/how-we-check): AI reads, code decides. [/judges](https://getbythebook.vercel.app/judges): answer-key results with data links. |
| Innovation and creativity | A second logic checker (Z3) and two blind AI readers. [/repealed](https://getbythebook.vercel.app/repealed). |
| Execution and completeness | “What I added during ForgeHacks” below, the live site and the public repo. |
| Presentation and communication | The demo video (Devpost video box), [/judges](https://getbythebook.vercel.app/judges), and this write-up. |


## What I added during ForgeHacks (Dec 20–27, 2026)

By the Book existed before ForgeHacks. I started it on Nov 25, 2026. This section lists only work dated Dec 20 or later in the project's Git history. Everything else on this page was built before the event.

- **Chrome extension.** Open any school handbook, click the By the Book icon, and it checks that handbook against the laws I track and drafts a note you can copy. It sends only the page's link. Install steps: `docs/EXTENSION.md`.

<!-- Fill on Sun Dec 27 before 9:00 AM PT. Count only work WRITTEN on or after Dec 20, 9:00 AM PT — check the AUTHOR date,
     not the commit date (a rebase after Dec 20 gives old work a new commit date). Run:
       git log origin/main --no-merges --since=2026-12-19 --format='%h author %ad commit %cd %s' --date=format:'%b %d %H:%M'
     (and the same for origin/next), then keep only lines whose AUTHOR date is Dec 20 or later and that are LIVE on
     getbythebook.vercel.app. Work written before Dec 20 (for example the /ask page, first written Dec 5, and the
     written-vs-real suspension counts, first written Dec 6–17) does NOT count, even if it goes live during the event:
     list it under "Before Dec 20" instead. If little was added, say so plainly. The rules make this section decide
     whether the entry is judged at all. -->

- [ ] Dec __ — _what changed, in one plain sentence_ — commit `_______` (author date Dec __)
- [ ] Dec __ — _what changed_ — commit `_______` (author date Dec __)
- [ ] Dec __ — _what changed_ — commit `_______` (author date Dec __)

Before Dec 20 the project already had: the handbook pipeline, the California, Illinois, Minnesota and Oklahoma results, the accuracy tests, the logic checker, the map, the Spanish pages, the read-only API, the “Ask a handbook” page and the “Written vs. real” suspension numbers (both first written before Dec 20, live since Dec 17).

## The problem, and who it's for

Many state laws protect students in ways families never hear about. California, for example, says staff can't take away an elementary student's recess unless the student is a safety risk. But the rule a family actually reads is the school handbook, and some handbooks still say the opposite.

Charles F. Brown Elementary's 2025–26 handbook says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law. It was sitting in a public PDF.

**Who it's for:** parents and students who want to know if a school rule matches the law, and the advocates and researchers who help them. A family doesn't need a lawyer to read a sentence next to a law. They need someone to find the sentence first.

<!-- IMAGE: 4-method-accuracy.png — How we check: AI reads and proposes, code decides. -->

## How it uses AI (and why it isn't just a wrapper)

**AI reads, code decides.** The hard part isn't finding the word “recess.” It's telling “staff may take away recess” apart from “staff may not take away recess,” “recess may be shortened for safety,” or a rule that only covers middle school.

1. **Find the files.** A TypeScript crawler starts from each state's official school directory, finds handbook links on school and district sites, and saves the files. unpdf/pdf.js and Mammoth pull out text page by page.
2. **Pick passages.** Each law is a “rule card”: the law text, the words to search for, the grades and years it covers, and its exceptions. Search narrows a 60-page handbook down to a few passages.
3. **AI reads.** Claude Haiku reads only those passages and fills in a strict form: what the sentence allows, who it applies to, any exception. It does not decide anything.
4. **Code decides.** Plain TypeScript checks that the quote really is on the cited page, that the grades and school year fit the law, and that nearby text doesn't change the meaning. If anything is missing, the result stays “possible” or is left out.
5. **A second checker.** Each law is also written as logic. Code tries every way the facts the handbook leaves open could be filled: a conflict in every case is clear, in some is possible, in none is no finding. The Z3 solver answers the same question a different way, and the site shows both next to the published decision.
6. **Two blind readers.** In California and Illinois, two separate AI readers (Claude and Codex) labeled 550 shuffled passages without seeing the engine's answer. A finding only shows as clear when the engine says clear and both readers call it a conflict. 99 earlier clear findings dropped to “possible” because of this rule.

**I test it like a model, not like a demo.** Each law is scored on saved passages against answer keys before it goes live.

- California recess: 20 of 21 clear calls right on one AI answer key and 18 of 20 on a second, blind one.
- Illinois recess: 22 of 22 and 21 of 22 on two AI answer keys.
- California defiance: the 8 clear calls that both keys decided all matched, but that is under my 10-call minimum, so I say it has not passed yet.

These measure precision on chosen sets, not every miss. Both answer keys were made with AI, and one includes labels revised after results; the method page says so.

**I compared it with the simple way.** On 20 whole handbooks, plain AI without the law found 0 of 10 known sentences in round 1. When I gave plain AI the exact law text in round 2, it found the known sentence in 10 of 10 handbooks too, but only 34 of 36 of its quotes were on the page it named, and it flagged 6 of 10 clean handbooks. By the Book's saved quotes were on the cited page in 12 of 12 cases. It's a small test, and I say so.

## Real-world impact

So far I pulled the text from 2,082 documents linked from school and district websites in four states, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law:

- California: text from 1,291 documents, 76 with a clear finding
- Illinois: text from 388 documents, 30 with a clear finding
- Minnesota: text from 296 documents, 9 with a clear finding
- Oklahoma: text from 107 documents, 5 with a clear finding

None are marked fixed yet. It also found 14 of 1,305 scanned California handbooks, used by 34 schools, that still cite § 44807.5, a recess law the state repealed; 8 of those (used by 30 schools) still state the former rule.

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

It never says a school “broke the law.” It says the text “appears to conflict,” shows its evidence, and says when it can't tell. This is not legal advice, and a handbook sentence is not proof of what any school actually does.

<!-- IMAGE: 5-judges-page.png — /judges: By the Book in 60 seconds. -->

The site works in Spanish at `/es`. A Nov 28 crawl of 1,248 pages (624 on the live site and the same 624 on a local build), at phone and desktop sizes, found no broken links and no serious or critical accessibility issues. Two Spanish pages it found with some English text left on them were translated on Dec 22.

## What's next

**Already built:** “Written vs. real” (each California school page with a finding shows the school's own state-reported suspension numbers next to its handbook rule) and “Ask a handbook” (a family asks a plain question and gets back the exact handbook sentence, with code checking that the quote is really on its page) are both live on the site now.

**Five things, in order.**

- **Prof. Black's list.** His research assistant is reviewing the California discipline code to pick the rules most worth checking next. I'll run them across every handbook and send him the results.
- **Every state with a recess law.** Dr. Thompson's and Prof. London's teams asked me to expand the recess check to every state with a law against taking away recess.
- **A data page for researchers.** A separate page of clean data their teams can analyze (link to /data once it is live).
- **Did schools fix it?** Re-read every handbook each school year and compare the old and new copies, so “0 marked fixed” becomes a real measure.
- **More states and laws, carefully.** Draft rule cards for Connecticut, New Jersey, Tennessee and West Virginia recess and California fee, Social Security number and immigration-question rules are written but off. Each one goes live only after it passes the same accuracy test.
- **Illinois student data privacy.** Ms. Creswell suggested checking Illinois' student data privacy law (SOPPA), which requires districts to post their ed-tech contracts.

## Built with

TypeScript · Next.js · React · Tailwind CSS · shadcn/ui · Base UI · Zod · MiniSearch · Anthropic Claude Haiku · unpdf / pdf.js · Mammoth · Z3 · Vitest · Playwright · axe · Vercel · Upstash Redis · GitHub · Internet Archive · Census TIGER/Line · NCES EDGE. I used Claude Code, Claude and OpenAI Codex to help build and review the code. Versions, licenses and every source link: `docs/CREDITS.md` and `docs/SOURCES.md` in the repo.
