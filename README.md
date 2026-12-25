# By the Book

Live site: https://getbythebook.vercel.app

Built from Nov 25, 2026; this public copy is updated in snapshots, so it has only a few commits. Day-by-day build log: [docs/BUILD-LOG.md](docs/BUILD-LOG.md).

**What it does:** compares selected public school handbook sentences with the state law and shows the evidence.
**For whom:** families, students, educators and judges who want to check a handbook statement themselves.
**The number:** I pulled the text from 2,082 documents linked from school and district websites in four states, most of them student or family handbooks. 120 of those documents have a clear finding that appears to conflict with a law (California 76, Illinois 30, Minnesota 9, Oklahoma 5). They are 111 different handbooks: the other 9 are a second copy or an older year of one already counted. Every one of the 120 was confirmed by two separate AI readers who did not see the engine's answer. 98 of them (59 California recess, 30 Illinois recess and 9 Minnesota) are for laws that passed my hidden accuracy test. The other 22 are only for California defiance (17) or Oklahoma recess (5), which were tested but have not passed it. None are marked fixed.
**Live link:** [getbythebook.vercel.app](https://getbythebook.vercel.app/)
**Demo video:** https://youtu.be/6a_2_iqjd9c
**Public code repository:** [Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public)
**Chrome extension (new, Dec 20):** check the handbook open in your tab and draft the note from the toolbar. [Install it in 4 steps](docs/EXTENSION.md) from [the zip](extension/by-the-book-extension.zip) ("Load unpacked"; not on the Chrome Web Store yet).
**Check one finding yourself:** open [Charles F. Brown Elementary](https://getbythebook.vercel.app/school/09619296005599) (Mother Lode Union Elementary, El Dorado), read the page 19 quote in the school's own 2025–26 handbook ("Loss of recess may be issued by any staff member…"), then open California Education Code § 49056 beside it. A text match does not prove how the school applied the wording. [Capri Elementary](https://getbythebook.vercel.app/school/43693936046536) is a separate example with saved copies of its handbook pages.

Read the [technical overview](docs/TECHNICAL.md), [Arbiter write-up](docs/DEVPOST-arbiter.md), and [gallery captions](docs/gallery/devpost/README.md).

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

![By the Book home page](docs/screenshots/phase-2/home-1440.png)

## Check my numbers yourself

You need Node.js 22.12 or newer (the test runner, Vitest 5, requires 22.12+, 24, or 26+; the reproduction below was run on Node 26.3 and npm 11.16 with no API keys). After `npm ci`, run one command:

```sh
npm run reproduce
```

It prints one table and checks the saved passage benchmarks for all three rules, both plain-AI comparison rounds, whole-handbook answers, the word-search comparison, repealed/renumbered-law totals, the README/Devpost number checker, and 32 adversarial traps. It uses committed saved answers and makes no AI calls. A passing run means the reproduced values match the checked-in snapshots, including any reported trap failures.

## How it works

1. It reads public state school directories and finds posted handbook links.
2. It saves available public handbooks and extracts page text.
3. Search selects passages that may relate to an active rule card.
4. An AI reader proposes a preliminary conflict, no-conflict, or unclear label for a selected passage.
5. TypeScript checks the quote, page text, grade and year scope, context, and contact details before deciding whether the result can be published as clear or possible.
6. The site serves validated public snapshots with a source link and law link beside each result.

```mermaid
graph LR
  A[Public school lists] --> B[Posted handbooks]
  B --> C[Page text and search]
  C --> D[Structured AI reading]
  D --> E[Code checks evidence and scope]
  E --> F[Validated public result]
```

## Limits

The snapshots cover California, Illinois, Minnesota, and Oklahoma, not every handbook or every law. Online availability and text quality limit what can be read. A clear match is an evidence flag, not a legal determination or proof of how a school applied a policy. The checks can miss passages outside their rule-card scope; possible results call for a closer look at the source and law. A nightly no-AI workflow checks whether published quotes remain in their source files and opens a pull request with dated results; absence is reported as “not there now,” not as a legal outcome. Saved law text is the official text as read on the date recorded in each file in [`engine/laws/`](engine/laws/) (the California recess text was replaced with the official text on Nov 28, 2026; see [`docs/LAW-AUDIT.md`](docs/LAW-AUDIT.md)); a law can be amended after that date. This is not legal advice.

## Credits

The project uses public state school directories, public handbook links, and Internet Archive captures. Code and documentation use Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, Anthropic's TypeScript SDK, unpdf/pdf.js, Mammoth, Vitest, Playwright, and axe. AI and coding tools include Claude Haiku, Claude Code, Claude, and OpenAI Codex. Hosting and support include Vercel, Upstash Redis, and GitHub. See [`docs/CREDITS.md`](docs/CREDITS.md) and [`docs/SOURCES.md`](docs/SOURCES.md) for versions, licenses, source details, and credits.

## Current snapshot

The current indexes were generated Nov 30, 2026: California and Illinois data snapshots are dated Nov 26, and Minnesota and Oklahoma snapshots Nov 28. Together, they cover five law checks across four states.

California has 59 recess and 19 defiance documents, with two counted under both laws, for 76 documents. Illinois has 30 recess documents. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 documents. Neither state index has a separate accuracy benchmark.

| State | Schools listed | Documents read as text | Documents with a clear finding |
|---|---:|---:|---:|
| California | 7,680 | 1,291 | 76 current documents (59 recess benchmark passed; defiance gate not passed) |
| Illinois | 2,537 | 388 | 30 current documents (recess benchmark passed) |
| Minnesota | 595 | 296 | 9 census-confirmed documents |
| Oklahoma | 1,020 | 107 | 5 census-confirmed documents |

Together, the state snapshots hold the **text from 2,082 documents** and **120 documents with a clear finding that appears to conflict with a law**. Of these, there are 106 census-confirmed CA/IL documents; 89 (59 California recess and 30 Illinois recess) come from rules whose accuracy benchmarks passed. The California defiance benchmark did not pass its minimum sample gate: only 8 clear calls were decided by both keys, below the required 10. In Minnesota and Oklahoma, two separate AI readers blind to the engine's answer confirmed clear results in 9 and 5 documents. The Minnesota and Oklahoma indexes do not mark themselves as benchmarked, but both had a hidden census test on Dec 23: Minnesota passed (12 of 12 · 10 of 10). Both blind AI answer keys agreed with all of Oklahoma's clear calls (7 of 7 and 6 of 6), but that is fewer than the 10 calls my bar needs, so Oklahoma has not passed the test yet. In California, two handbooks appear in both law-specific counts, so 59 + 19 − 2 gives 76 unique handbooks. A district handbook may supply results for multiple schools, so handbook-file counts and school-level result rows are different measures. Totals come from the California [`index`](public-data/live/index.json), Illinois [`index`](public-data/live/states/il/index.json), Minnesota [`index`](public-data/live/states/mn/index.json), and Oklahoma [`index`](public-data/live/states/ok/index.json); law-specific counts are current handbook families (the newest edition per school or district), the same grouping as the indexes. The /method "if both ways had to agree" list counts each saved file once instead, so its California numbers are 60 and 20.
The recess check's clear-match precision on the frozen set is:

| Answer key | Correct clear matches / clear matches | Precision | Scored passages |
|---|---:|---:|---:|
| Planner AI key (hidden set) | 20 / 21 | 95.2% (95% Wilson: 77.3–99.2%) | 80 decided |
| Codex AI key (hidden set) | 18 / 20 | 90% (95% Wilson: 69.9–97.2%) | 75 decided |
| human-labeled practice set | 6 / 6 | 100% (95% Wilson: 61.0–100%) | 28 decided |

The California clear-match badge gate requires at least **90% clear precision against each AI key** on the hidden set, at least **20 decided passages per key**, at least **10 hidden clear calls both keys decided**, and at least **85% clear precision on human-labeled practice passages**. The November 27, 2026 benchmark passes: planner key **20/21 (95.2%; 95% Wilson 77.3–99.2%)** across **80 decided passages**, Codex **18/20 (90%; 95% Wilson 69.9–97.2%)** across **75**, and **19** shared clear calls. Human-labeled practice results were **6/6 (95% Wilson 61.0–100%)** across **28 decided passages**. The planner key is not fully blind: **42 of 150** labels were relabeled after results were seen; Codex's key is blind for all **100** labels. Precision does not measure every conflict the system might miss. See [`public-data/live/bench.json`](public-data/live/bench.json).

California and Illinois recess gates passed; Illinois had 22/22 and 21/22 clear calls right on its two AI keys (95% Wilson intervals 85.1–100% and 78.2–99.2%). On frozen California defiance passages, each key rated 8/8 clear predictions correct; the gate did not pass because both keys decided only 8 shared clear calls, below the 10-call minimum. The keys decided 94 and 96 passages. This finite sample does not measure every conflict the system may miss. The planner recess key is not fully blind: 42 of 150 labels changed after results were seen. Vedhanth labeled 41 practice passages; 6 were excluded before scoring, leaving 35 scored (28 decided and 7 unclear); Codex's hidden key has 100 blind labels. See [`public-data/live/bench.json`](public-data/live/bench.json), [`public-data/live/bench-defiance-suspension.json`](public-data/live/bench-defiance-suspension.json), and [`public-data/live/states/il/bench.json`](public-data/live/states/il/bench.json).

The interface and navigation are available in English and Spanish. The Nov 28 site QA crawl checked 1,248 pages across production and next at 375px and 1440px. It found zero broken pages, broken links, serious or critical axe issues, or sideways-scrolling pages at 375px; two Spanish pages had English text, translated on Dec 22. See `docs/SITE-QA.md`; the Dec 22 recheck is `docs/SITE-QA-079.md`. Mobile Lighthouse 12.8.2 on production, Dec 17, 2026: the home page and Charles F. Brown Elementary's school page each scored **96** Performance, **100** Accessibility, **100** Best Practices and **100** SEO. That is one run per page from a busy laptop, so the Performance number can move a few points between runs. The earlier route audit is in [`docs/AUDIT-1.md`](docs/AUDIT-1.md).

To verify the README and Devpost number claims against the checked-in sources, run `npx tsx scripts/check-doc-numbers.ts`. To reproduce the saved analyses, run `npm run reproduce`; it uses committed answers and makes no AI calls.


**More current evidence.** The California repealed-law scan found 14 files citing Education Code § 44807.5 among 1,305 distinct readable files. Eight files print the former rule, covering 30 schools; six are for school years after repeal and two are older copies. Six other files cite only the section number. The 1,305 scanned files are a separate measure from the index’s 1,291 document groups, grouped by link owner. Illinois had 0 of 376 scanned files citing old section 27-6.3. The production read-only API serves all four states; its API and four read-only MCP tools use published data and make no AI calls or writes. See `docs/DEADLAW.md` and `docs/API.md`.

## Run it locally

Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open [http://localhost:3010](http://localhost:3010). The checked-in public data powers the site pages. To use **Check a handbook**, configure `ANTHROPIC_API_KEY` and the Upstash `KV_REST_API_URL` and `KV_REST_API_TOKEN` in an ignored `.env.local`; live checks use the Claude reader and daily limits. Never commit secrets.

Other useful commands:

```sh
npm run typecheck
npm test
npm run lint
npm run build
```

## Data and law sources

- School names, codes, and websites: [California Department of Education public school directory](https://www.cde.ca.gov/ds/si/ds/pubschls.asp).
- Handbook findings: each result links to the public handbook the school uses, whether the school or district posted it. The result labels the source as a school or district handbook; its source and reading date appear with the quote.
- Current laws: [California Education Code § 49056](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49056.&lawCode=EDC), with saved text in [`engine/laws/edc-49056.md`](engine/laws/edc-49056.md); [California Education Code §§ 48900(k) and 48901.1](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=48900.&lawCode=EDC), amended by [SB 274](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240SB274), with saved text in [`engine/laws/edc-48900.md`](engine/laws/edc-48900.md) and [`engine/laws/edc-48901-1.md`](engine/laws/edc-48901-1.md); and Illinois School Code, 105 ILCS 5/27-715(e), with research notes in [`docs/states/il.md`](docs/states/il.md).
- Saved handbook copies: [Internet Archive Wayback Machine](https://web.archive.org/), with a direct link for each copy.
- Full list of project sources: [`docs/SOURCES.md`](docs/SOURCES.md).

## Data and reuse

The school directory records come from the California Department of Education and the Illinois State Board of Education, and the site links to the public school or district handbook behind each result. A result may show a short quote from that handbook with its page number, reading date, and a direct source link; the project does not publish a whole handbook. School and district names and document contents remain attributable to their public sources. The repository's MIT license covers this repository's code and documentation only; it does not relicense source handbooks, state laws, or third-party datasets. See [`docs/SOURCES.md`](docs/SOURCES.md) and [`docs/CREDITS.md`](docs/CREDITS.md) for source details.

## Tools and libraries

The app uses Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Base UI, Zod, MiniSearch, Anthropic's TypeScript SDK, and the other packages listed in [`package.json`](package.json). The pipeline reads PDFs with unpdf/pdf.js and DOCX files with Mammoth. It uses the Claude Haiku reader model for shortlisted passages. The project was built with Claude Code, Claude, and OpenAI Codex. Hosting and supporting services include Vercel, Upstash Redis, GitHub, and the Internet Archive. See [`docs/CREDITS.md`](docs/CREDITS.md) for versions, licenses, datasets, fonts, and the full credits list.

## Careful wording

California's SB 274 rule means a school may not suspend a student in grades K–5 for willful defiance, permanently; for grades 6–12, the rule runs until July 1, 2029. Under Education Code § 48910, a teacher may still remove a student from that teacher's class for the day and the next day. By the Book flags handbook sentences that appear to conflict with these rules; a flag is not a legal determination. **This is not legal advice.** Always read the linked handbook and law in context.
