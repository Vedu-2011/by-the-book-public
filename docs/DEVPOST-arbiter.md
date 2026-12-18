# By the Book — Arbiter Hacks V1 (General Track)

<!-- Planner notes (do not paste). Live Overview + Rules read Dec 17, 2026 with a browser: deadline Dec 20, 2026 @ 9:00pm PST;
one submission per team, one track; General Track rubric: technical execution 35, innovation and originality 25,
completeness and polish 25, presentation and demo clarity 15. Required: public code repository, a 2–3 minute demo video on
YouTube or Vimeo, and a written description of what it does, how it was built and what comes next. Missing the repo or the
video makes an entry ineligible. Field-by-field paste guide: DEVPOST-PASTE-arbiter.md. Numbers: the four live state indexes
in public-data/live/ (also served at https://getbythebook.vercel.app/api/v1/stats, checked Dec 17). -->

**Live site:** [getbythebook.vercel.app](https://getbythebook.vercel.app/) · **Public code:** [github.com/Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public) · **60-second judge path:** [getbythebook.vercel.app/judges](https://getbythebook.vercel.app/judges)

## What it does

Charles F. Brown Elementary's 2025–26 handbook says, on page 19: “Loss of recess may be issued by any staff member. Staff members may issue loss of a partial or entire recess when classroom interventions are not effective, or school rules are not being followed.”

California Education Code § 49056 says: “A public elementary school pupil shall not be denied recess by a member of the school’s staff unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers.”

That handbook text appears to conflict with the law. Nobody had to sue anyone to find it. It was sitting in a public PDF.

By the Book reads public school handbooks and finds sentences like that one. Every finding shows the exact quote, the page, a link to the school's own file, the date I read it, and the law text with its link. A parent can check it in a minute without a lawyer.

So far it has read 2,085 handbooks across four states. 120 current handbooks print a rule that appears to conflict with state law:

- California: 1,294 handbooks read, 76 handbooks with a clear finding
- Illinois: 388 handbooks read, 30 handbooks with a clear finding
- Minnesota: 296 handbooks read, 9 handbooks with a clear finding
- Oklahoma: 107 handbooks read, 5 handbooks with a clear finding

None are marked fixed yet. The laws it checks today: California recess (§ 49056), California willful-defiance suspensions (§§ 48900(k) and 48901.1), Illinois play time (105 ILCS 5/27-715(e)), Minnesota recess detention (§ 121A.611) and Oklahoma recess (70 O.S. § 11-103.9(D)). By rule, that is 59 California recess handbooks, 19 California defiance handbooks and 30 Illinois recess handbooks; two handbook families appear under both California laws, so the California total is 76.

It also finds a quieter problem: 14 of 1,308 scanned California handbooks, used by 34 schools, still cite § 44807.5, a recess law the state repealed, and 8 of those (used by 30 schools) still state the former rule.

It never says a school “broke the law.” It says the text “appears to conflict,” shows its evidence, and says when it can't tell. This is not legal advice, and a handbook sentence is not proof of what any school actually does.

## How I built it

**AI reads, code decides.** The hard part is not finding the word “recess.” It's telling “staff may take away recess” apart from “staff may not take away recess,” “recess may be shortened for safety,” or a rule that only covers middle school.

1. **Find the files.** A TypeScript crawler starts from each state's official school directory, finds handbook links on school and district sites, and saves the files. unpdf/pdf.js and Mammoth pull out text page by page.
2. **Pick passages.** Each law is a “rule card”: the law text, the words to search for, the grades and years it covers, and its exceptions. Search narrows a 60-page handbook down to a few passages.
3. **AI reads.** Claude Haiku reads only those passages and fills in a strict form: what the sentence allows, who it applies to, any exception. It does not decide anything.
4. **Code decides.** Plain TypeScript checks that the quote really is on the cited page, that the grades and school year fit the law, and that nearby text doesn't change the meaning. If anything is missing, the result stays “possible” or is left out.
5. **A second checker.** Each law is also written as logic. Code tries every way the facts the handbook leaves open could be filled: a conflict in every case is clear, in some is possible, in none is no finding. The Z3 solver answers the same question a different way, and the logic panel shows both next to the published decision. Agreement doesn't prove either one is right, so I show the work.
6. **Two blind readers.** In California and Illinois, two separate AI readers (Claude and Codex) labeled 550 shuffled passages without seeing the engine's answer. A finding only shows as clear when the engine says clear and both readers call it a conflict. 99 earlier clear findings dropped to “possible” because of this rule.

**I test it like a model, not like a demo.** Each law is scored on saved passages against answer keys before it goes live.

- California recess: 20 of 21 clear calls right on one AI answer key and 18 of 20 on a second, blind one.
- Illinois recess: 22 of 22 and 21 of 22 on two AI answer keys.
- California defiance: the 8 clear calls that both keys decided all matched, but that is under my 10-call minimum, so I say it has not passed yet.

These measure precision on chosen sets, not every miss. Both answer keys were made with AI, and one includes labels revised after results; the method page says so.

**I compared it with the simple way.** On 20 whole handbooks, plain AI without the law found 0 of 10 known sentences in round 1. When I gave plain AI the exact law text in round 2, it found the known sentence in 10 of 10 handbooks too, but only 34 of 36 of its quotes were on the page it named, and it flagged 6 of 10 clean handbooks. By the Book's saved quotes were on the cited page in 12 of 12 cases. It's a small test, and I say so.

**The stack.** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod and MiniSearch; Claude Haiku through the Anthropic SDK; unpdf/pdf.js and Mammoth; Z3; Vitest, Playwright and axe for tests; Vercel, GitHub and Upstash Redis. Data comes from state school directories, public handbooks, Census TIGER/Line, NCES EDGE and Internet Archive captures. I used Claude Code, Claude and OpenAI Codex to build and review the code. The public repo runs `npm run reproduce` to re-check the saved results with no API key.

## What you can do on the site

- **Find a school.** Type a school, district or city. Each school page shows its handbooks, every finding, the page picture, and the law.
- **Check a handbook yourself.** Paste any handbook link and the site checks it live, with a sample “match” and a sample “clean” file to try.
- **See older copies.** Where the Internet Archive saved a handbook, a timeline shows which dated copies still contain the sentence. It doesn't say why wording changed.
- **Map and data.** A California county map, Illinois results by legislative district, and a free read-only JSON API (start at `/api/v1/stats`).
- **Spanish.** The site works in Spanish at `/es`, with the same evidence. Two pages still have some English text left on them.

## Completeness and polish

A Nov 28 crawl of 1,248 pages (624 on the live site and the same 624 on a local build of the next release), each at 375px and 1440px, found no broken links, no serious or critical axe issues, and no sideways scroll on phones. It did find two Spanish pages with some English text left on them. Local mobile Lighthouse performance scored 100 on the home and check pages. Details: `docs/SITE-QA.md` and `docs/AUDIT-1.md` in the repo.

## What people who study this said

I sent example findings to researchers and advocates whose work the app builds on. These are their exact words, quoted with their permission.

> "This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level."

Cassie Creswell, executive director, Illinois Families for Public Schools (quoted with her permission, Nov 30, 2026).

> “What amazing work... this could be incredibly useful.”
>
> — Hannah R. Thompson, Director, Nutrition Policy Institute, University of California (Dec 1, 2026)

> “This is really great work.”
>
> — Rebecca London, Professor and Chair of Sociology, UC Santa Cruz (Dec 1, 2026)

Derek Black, a law professor at the University of South Carolina who wrote *Ending Zero Tolerance*, wrote that he was “flattered and very impressed” after reading three examples (email, Dec 2, 2026).

## What's next

- **Written vs. real.** Put each school's published suspension numbers next to its handbook rule, so a reader can see what the school reports, not only what it prints. My first draft study found too few schools with clear findings to show a difference in rates, so I'll present it as context, not proof.
- **Ask your handbook.** A family types a plain question (“Can they take away recess?”) and gets back the exact sentence, with code checking that the quote is really in the file.
- **Did schools fix it?** Re-read each handbook every school year and compare the old and new copies, so “0 marked fixed” becomes a real measure.
- **More laws, carefully.** Draft rule cards for Connecticut, New Jersey, Tennessee and West Virginia recess and California fee, Social Security number and immigration-question rules are written but off. Each one goes live only after it passes the same accuracy test.

## Try it in one minute

1. Open the [home page](https://getbythebook.vercel.app/). The example is Charles F. Brown Elementary.
2. Click “Open the school's PDF at page 19” and read the sentence in the school's own file.
3. Read the law text right below it, or follow the link to § 49056.
4. Type your own school or city in the search box, or paste any handbook link into the live check.

## Built with

TypeScript · Next.js · React · Tailwind CSS · shadcn/ui · Base UI · Zod · MiniSearch · Anthropic Claude Haiku · unpdf / pdf.js · Mammoth · Z3 · Vitest · Playwright · axe · Vercel · Upstash Redis · GitHub · Internet Archive · Census TIGER/Line · NCES EDGE. Versions, licenses and every source link: `docs/CREDITS.md` and `docs/SOURCES.md` in the repo.
