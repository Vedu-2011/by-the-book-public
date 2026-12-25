# By the Book — Arbiter Hacks V1 (General Track)

<!-- Planner notes (do not paste). Live Overview + Rules read Dec 17, 2026 with a browser: deadline Dec 20, 2026 @ 9:00pm PST;
one submission per team, one track; General Track rubric: technical execution 35, innovation and originality 25,
completeness and polish 25, presentation and demo clarity 15. Required: public code repository, a 2–3 minute demo video on
YouTube or Vimeo, and a written description of what it does, how it was built and what comes next. Missing the repo or the
video makes an entry ineligible. Field-by-field paste guide: DEVPOST-PASTE-arbiter.md. Numbers: the four live state indexes
in public-data/live/ (also served at https://getbythebook.vercel.app/api/v1/stats, checked Dec 17). -->

**Live site:** [getbythebook.vercel.app](https://getbythebook.vercel.app/) · **Public code:** [github.com/Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public) · **60-second judge path:** [getbythebook.vercel.app/judges](https://getbythebook.vercel.app/judges)

## What it does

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
> 1. **See a finding.** Open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599), click “Open the school's PDF at page 19” and read the sentence in the school's own file. Then click “Copy the note”.
> 2. **Check a handbook.** Open the [live check](https://getbythebook.vercel.app/check?example=clear) (a sample handbook, no typing), or paste any handbook link into [the check page](https://getbythebook.vercel.app/check).
> 3. **See every number.** Open [/judges](https://getbythebook.vercel.app/judges): each number links to the data file it comes from.

<!-- IMAGE: 2-finding-page.png — A finding page: "One sentence in this school's handbook appears to conflict with state law", the law, and the sentence with its page picture. -->

## Judge's map

**Where a judge sees each part of the Arbiter General Track rubric.**

| Criterion | Where to look |
|---|---|
| Technical execution (35) | [/how-we-check](https://getbythebook.vercel.app/how-we-check): the pipeline in plain words. [/judges](https://getbythebook.vercel.app/judges): 20 of 21, 18 of 20, 22 of 22 and 21 of 22 on the answer keys, each linked to `bench.json`. The public repo's `npm run reproduce` re-checks saved results with no API key. |
| Innovation and originality (25) | [a finding page](https://getbythebook.vercel.app/school/09619296005599): AI reads, code decides, and a second logic checker (Z3) shows its work. [/repealed](https://getbythebook.vercel.app/repealed): handbooks that still print a rule the state repealed. [/check](https://getbythebook.vercel.app/check?example=clear): a note you can copy and send. |
| Completeness and polish (25) | [/es](https://getbythebook.vercel.app/es): the whole site in Spanish. [/map](https://getbythebook.vercel.app/map): county map. [/api/v1/stats](https://getbythebook.vercel.app/api/v1/stats): free JSON API. Repo `docs/SITE-QA.md`: 1,248 pages checked at phone and laptop size. |
| Presentation and demo clarity (15) | The demo video (Devpost video box), [/judges](https://getbythebook.vercel.app/judges), and this write-up. |


**What it finds.** By the Book reads public school handbooks and finds sentences like that one.

**So far:** I pulled the text from 2,082 documents linked from school and district websites in four states, most of them student or family handbooks. 120 of those documents print a rule that appears to conflict with state law:

- California: text from 1,291 documents, 76 with a clear finding
- Illinois: text from 388 documents, 30 with a clear finding
- Minnesota: text from 296 documents, 9 with a clear finding
- Oklahoma: text from 107 documents, 5 with a clear finding

None are marked fixed yet. The laws it checks today: California recess (§ 49056), California willful-defiance suspensions (§§ 48900(k) and 48901.1), Illinois play time (105 ILCS 5/27-715(e)), Minnesota recess detention (§ 121A.611) and Oklahoma recess (70 O.S. § 11-103.9(D)). By rule, that is 59 California recess handbooks, 19 California defiance handbooks and 30 Illinois recess handbooks; two handbook families appear under both California laws, so the California total is 76.

**A quieter problem.** It also finds this: 14 of 1,305 scanned California handbooks, used by 34 schools, still cite § 44807.5, a recess law the state repealed, and 8 of those (used by 30 schools) still state the former rule.

**What it never says.** It never says a school “broke the law.” It says the text “appears to conflict,” shows its evidence, and says when it can't tell. This is not legal advice, and a handbook sentence is not proof of what any school actually does.

## How I built it

<!-- IMAGE: 4-method-accuracy.png — How we check: “AI reads and proposes. Code decides. When we can't tell, we say so.” -->

**AI reads, code decides.** The hard part is not finding the word “recess.” It's telling “staff may take away recess” apart from “staff may not take away recess,” “recess may be shortened for safety,” or a rule that only covers middle school.

1. **Find the files.** A TypeScript crawler starts from each state's official school directory, finds handbook links on school and district sites, and saves the files. unpdf/pdf.js and Mammoth pull out text page by page.
2. **Pick passages.** Each law is a “rule card”: the law text, the words to search for, the grades and years it covers, and its exceptions. Search narrows a 60-page handbook down to a few passages.
3. **AI reads.** Claude Haiku reads only those passages and fills in a strict form: what the sentence allows, who it applies to, any exception. It does not decide anything.
4. **Code decides.** Plain TypeScript checks that the quote really is on the cited page, that the grades and school year fit the law, and that nearby text doesn't change the meaning. If anything is missing, the result stays “possible” or is left out.
5. **A second checker.** Each law is also written as logic. Code tries every way the facts the handbook leaves open could be filled: a conflict in every case is clear, in some is possible, in none is no finding. The Z3 solver answers the same question a different way, and the logic panel shows both next to the published decision. Agreement doesn't prove either one is right, so I show the work.
6. **Two blind readers.** In California and Illinois, two separate AI readers (Claude and Codex) labeled 550 shuffled passages without seeing the engine's answer. A finding only shows as clear when the engine says clear and both readers call it a conflict. 99 earlier clear findings dropped to “possible” because of this rule.

**I test it like a model, not like a demo.** Each law is scored on saved passages against answer keys before it goes live.

| Law | AI answer key 1 | AI answer key 2 |
|---|---|---|
| California recess | 20 of 21 clear calls right | 18 of 20 (a blind key) |
| Illinois recess | 22 of 22 | 21 of 22 |
| California defiance | not passed yet: the 8 clear calls both keys decided all matched, under my 10-call minimum | |

These measure precision on chosen sets, not every miss. Both answer keys were made with AI, and one includes labels revised after results; the method page says so.

**I compared it with the simple way.** On 20 whole handbooks, plain AI without the law found 0 of 10 known sentences in round 1. When I gave plain AI the exact law text in round 2, it found the known sentence in 10 of 10 handbooks too, but only 34 of 36 of its quotes were on the page it named, and it flagged 6 of 10 clean handbooks. By the Book's saved quotes were on the cited page in 12 of 12 cases. It's a small test, and I say so.

**The stack.** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod and MiniSearch; Claude Haiku through the Anthropic SDK; unpdf/pdf.js and Mammoth; Z3; Vitest, Playwright and axe for tests; Vercel, GitHub and Upstash Redis. Data comes from state school directories, public handbooks, Census TIGER/Line, NCES EDGE and Internet Archive captures. I used Claude Code, Claude and OpenAI Codex to build and review the code. The public repo runs `npm run reproduce` to re-check the saved results with no API key.

## What you can do on the site

**Search, check, copy a note.**

<!-- IMAGE: 3-check-result.png — The live check: “1 passage appears to conflict with California law”, with the quote and the law side by side. -->

- **Find a school.** Type a school, district or city. Each school page shows its handbooks, every finding, the page picture, and the law.
- **Check a handbook yourself.** Paste any handbook link and the site checks it live, with a sample “match” and a sample “clean” file to try.
- **See older copies.** Where the Internet Archive saved a handbook, a timeline shows which dated copies still contain the sentence. It doesn't say why wording changed.
- **Chrome extension.** Open a handbook, click the icon, and it checks that handbook and drafts a note. It sends only the page's link (`docs/EXTENSION.md`).
- **Map and data.** A California county map, Illinois results by legislative district, and a free read-only JSON API (start at `/api/v1/stats`).
- **Spanish.** The site works in Spanish at `/es`, with the same evidence.

## Completeness and polish

**Checked on phone and laptop, in English and Spanish.** A Nov 28 crawl of 1,248 pages (624 on the live site and the same 624 on a local build of the next release), each at 375px and 1440px, found no broken links, no serious or critical axe issues, and no sideways scroll on phones. It did find two Spanish pages with some English text left on them; those were translated on Dec 22. Local mobile Lighthouse performance scored 100 on the home and check pages. Details: `docs/SITE-QA.md` and `docs/AUDIT-1.md` in the repo.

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

Dr. Thompson's research helped shape California's recess law, the law By the Book checks. She pointed out that one of my three examples was a suspension rule, not a recess rule. **What I changed:** each law is its own rule card with its own accuracy test, and the write-up counts findings law by law. She and Prof. London then asked to meet with me and their teams to learn how it works; one of her graduate students is using AI to collect school recess schedules, which could connect to this data. That meeting is on Monday, December 21, 2026.

**An Illinois advocate checked the Illinois findings.**

> “This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level.”
> — Cassie Creswell, executive director, Illinois Families for Public Schools

**What I changed:** she suggested sorting Illinois results by state legislative district, so advocates can bring them to their own lawmakers. The site now does that. She also suggested a next law to check: Illinois' student data privacy law, which requires districts to post their ed-tech contracts.

**Two more researchers, named here only once they say yes.** A recess researcher who co-wrote a pediatrics policy statement on recess said that at a glance the findings seemed accurate and that it could help school leaders and recess advocates; she asked to share it with an international recess advocacy network's members and newsletter, and I said yes. She also pointed out that one handbook's “as long as the student's physical needs are met” wording needs extra care. A kinesiology professor who studies children's play at school wrote that it should be used for research and to push for change at schools and districts, and offered to introduce me to a playground and recess organization.

## What's next

**Already built:** “Written vs. real” (each California school page with a finding shows the school's own state-reported suspension numbers next to its handbook rule) and “Ask a handbook” (a family asks a plain question and gets back the exact handbook sentence, with code checking that the quote is really on its page) are both live on the site now.

**Five things, in order.**

- **Prof. Black's list.** His research assistant is reviewing the California discipline code to pick the rules most worth checking next. I'll run them across every handbook and send him the results.
- **Meeting the UC teams.** On Monday, December 21, 2026, I meet Dr. Thompson's and Prof. London's teams to show them how it works.
- **Did schools fix it?** Re-read every handbook each school year and compare the old and new copies, so “0 marked fixed” becomes a real measure.
- **More states and laws, carefully.** Draft rule cards for Connecticut, New Jersey, Tennessee and West Virginia recess and California fee, Social Security number and immigration-question rules are written but off. Each one goes live only after it passes the same accuracy test.
- **Illinois student data privacy.** Ms. Creswell suggested checking Illinois' student data privacy law (SOPPA), which requires districts to post their ed-tech contracts.

<!-- IMAGE: 5-judges-page.png — /judges: By the Book in 60 seconds, with every number linked to its data file. -->

## Built with

TypeScript · Next.js · React · Tailwind CSS · shadcn/ui · Base UI · Zod · MiniSearch · Anthropic Claude Haiku · unpdf / pdf.js · Mammoth · Z3 · Vitest · Playwright · axe · Vercel · Upstash Redis · GitHub · Internet Archive · Census TIGER/Line · NCES EDGE. Versions, licenses and every source link: `docs/CREDITS.md` and `docs/SOURCES.md` in the repo.
