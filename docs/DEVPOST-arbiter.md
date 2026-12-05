# By the Book — Arbiter Hacks V1

**What it does:** compares selected public school handbook sentences with the state law and shows the evidence.
**For whom:** families, students, educators and judges who want to check a handbook statement themselves.
**The number:** 2,085 handbooks read across four states; 120 current handbooks have a clear finding that appears to conflict with a law. 106 census-confirmed CA/IL handbooks (confirmed by two separate AI readers who did not see the engine's answer); 89 (59 California recess and 30 Illinois recess) come from rules whose accuracy benchmarks passed. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 handbooks. Neither state index has a separate accuracy benchmark. None are marked fixed.
**Live link:** [getbythebook.vercel.app](https://getbythebook.vercel.app/)
**Check one finding yourself:** open [Capri Elementary](https://getbythebook.vercel.app/school/43693936046536), inspect the page 31 quote and handbook link, then open California Education Code § 49056 beside it.

## What an advocate said

Cassie Creswell looked at some Illinois findings and shared this comment:

> "This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into effect more than five years ago, we continue to hear from families in school districts that aren't in compliance, and having a way to search across multiple schools for instances where schools' own policies are in conflict with the School Code would be helpful for advocates talking to policymakers at the state level."

Cassie Creswell, executive director, Illinois Families for Public Schools (quoted with her permission, Nov 30, 2026).

Rebecca London looked at example findings and shared:

> "This is really great work."

Rebecca London, Professor and Chair of Sociology, UC Santa Cruz (quoted with her permission, Dec 1, 2026).

Hannah R. Thompson looked at example findings and shared:

> "What amazing work... this could be incredibly useful."

Hannah R. Thompson, Director, Nutrition Policy Institute, University of California (quoted with her permission, Dec 1, 2026).

## Technical Execution

I built a TypeScript pipeline to find public handbooks, extract text and search for rule-related passages. Claude Haiku reads selected passages into structured fields; TypeScript checks the quote, grade and year scope, context and contact details before publishing. Incomplete evidence can remain possible or be omitted. The site says it is not legal advice.

California checks recess restrictions under Education Code § 49056 and willful-defiance suspension restrictions under §§ 48900(k) and 48901.1. Illinois checks recess under 105 ILCS 5/27-715(e). Each finding links the quote, handbook and law. The product says “appears to conflict”; it does not determine what staff did.

State counts, snapshot dates and per-rule benchmark limits are summarized under Results and limits.

On saved California recess sets, clear precision was 20/21 on the planner key (95.2%; Wilson 77.3–99.2%), 18/20 on the blind Codex key (90%; 69.9–97.2%), and 6/6 on the human-labeled practice set (100%; 61.0–100%), over 80, 75 and 28 decided passages. One person labeled the practice set; 6 of 41 labels were excluded before scoring, leaving 35 scored passages (28 decided, 7 unclear). The planner key includes 42 revised labels and is not fully blind. Illinois recess scored 22/22 and 21/22 on two AI answer keys (Wilson intervals 85.1–100% and 78.2–99.2%). These finite precision checks do not measure every miss. CA defiance is not benchmark-passed: only 8 clear calls were decided by both keys, below the 10-call minimum. See `public-data/live/bench.json`, `bench-defiance-suspension.json`, `states/il/bench.json`, and `docs/COUNTS.md`.

Two blind AI readers labeled 550 CA/IL census rows: 159 distinct clear passages covering 481 school finding rows, plus 391 other passages. Of the 481 finding rows, 382 are census-confirmed (CA 293, IL 89); 99 prior clear rows became possible. Separately, 106 census-confirmed CA/IL handbooks (CA 76, IL 30). The census readers were AI systems, not people; the census informs labels but does not replace legal review.

## Innovation & Originality

The design shows the cited sentence, source page and law together. Where available, an Internet Archive timeline shows dated captures, but not why wording changed.

AI proposes a preliminary conflict, no-conflict, or unclear label for a selected passage. Code checks whether the quote is on the cited page and whether the rule applies to the grades and handbook year. Missing context leaves a result uncertain or omitted. The system does not contact schools or advise families on legal action.

A logic panel compares TypeScript decisions with an independent Z3 checker. Agreement on the defined set does not prove either checker is right.

## Completeness & Polish

The site has English and Spanish navigation, school and law pages, search, a map, source links, an archive timeline, a method page and a handbook-link check. Family pages group similar wording without implying identical school actions.

The check page lets a person submit a handbook link for a live check. The gallery shows the production page idle; it does not imply that a check was run for the screenshot. The link check does not certify a policy; the map shows coverage, not every school or handbook.

The Nov 28 QA crawl checked 1,248 pages at 375px and 1440px: no broken links, serious/critical axe issues or mobile overflow; two Spanish pages still contained English. Local Lighthouse scored 100 in four categories on home, school and check. Details: `docs/SITE-QA.md` and `docs/AUDIT-1.md`.

## Presentation & Demo Clarity

Open the [live home page](https://getbythebook.vercel.app/), then Capri Elementary. Follow its page 31 quote to the district handbook and compare it with § 49056. A text match does not prove how the school applied the wording.

Seven production screenshots in `docs/gallery/devpost/` show the home page, a real Capri finding and page image, its saved check details, a law-related sentence family, the self-check page, the idle check form, and California county coverage. Captions identify the page and the evidence shown.

## Results and limits

Across four states, the snapshot reports 2,085 handbooks read and 120 current handbooks with a clear finding that appears to conflict with a law. Of these, 106 census-confirmed handbooks are in California and Illinois; 89 California and Illinois recess handbooks are under passed accuracy benchmarks. Minnesota has 9 current handbooks with a clear finding and Oklahoma has 5; neither state index has a separate accuracy benchmark. None are marked fixed. District handbooks can serve multiple schools, so counts differ. “Clear” means project checks passed, not a legal ruling. Online availability limits coverage. See the four indexes and `docs/COUNTS.md`.

### One example

Capri Elementary links to the Campbell Union 2026–27 Parent/Guardian Handbook. The page 31 quote reads: “A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student’s physical needs are met.” Open the district PDF and read the full page, then compare § 49056. The result says this wording appears to conflict under the app’s checks; it does not establish what happened in practice.

### Baseline comparison

On a saved 20-handbook comparison, plain AI given the exact law text recovered all 10 sentences By the Book had already identified in the positive handbooks; this is not an independent recall test. Quotes were on-page in 12/12 By the Book and 34/36 plain-AI cases; plain AI flagged 6/10 clean handbooks. Plain AI without law text found 0/10 known sentences in round one. This sample is not a general accuracy guarantee. Details: `docs/BASELINE.md`.

### Built With

- TypeScript, Next.js, React, Tailwind CSS, shadcn/ui, Base UI, Zod and MiniSearch
- Claude Haiku via Anthropic SDK; unpdf/pdf.js and Mammoth for document text; Z3 for logic checks
- Vitest, Playwright and axe; state school directories, public handbooks, Census boundaries and Internet Archive captures
- Vercel, GitHub and Upstash Redis

Versions, licenses and source links are in `docs/CREDITS.md` and `docs/SOURCES.md`.

This write-up is for Arbiter Hacks V1, General Track. By the Book is also entered in GenHacks and Teens in AI Global Challenge 2027; each event has its own project description.
