# Mock judge round 5 — Dec 17, 2026 (Arbiter General rubric)

Three fresh AI subagents judged By the Book on the Arbiter Hacks V1 General rubric: Technical execution 35,
Innovation and originality 25, Completeness and polish 25, Presentation and demo clarity 15. None of them saw
earlier rounds' scores or reports.

What they judged: branch `fix/judge-polish` merged with `origin/next` (Dec 17 evening). That is the same code as the
one `next` preview this job deploys. A production build (`next build` + `next start`) ran on this laptop. Judges used
that local build, the repo's README and docs/DEVPOST-arbiter.md. The live checker form was not submitted (it can
make a paid AI call), and no judge edited code.

Roles (same as round 4):
- A: three-minute skim. Write-up (docs/DEVPOST-arbiter.md), README top and the home page only.
- B: engineer. Reads the repo and README, runs `npm test` on a few files, uses the site.
- C: skeptic. Checks the numbers and claims against the data files and the pages, in English and Spanish.

Changes since round 4 (Arbiter 70 / 79 / 72) that this round can see:
- The three counts are named on home (laptop), /method, /how-we-check and /judges, EN + ES: 120 handbooks,
  402 school-level clear findings, 382 of them in CA + IL (the census set).
- Spanish pages: no plain English left outside evidence (quotes, law text, names); an e2e check guards it.
- docs/DEADLAW.md and FINDINGS-REPORT.md match deadlaw.json (14 of 1,308 CA; 0 of 376 IL).
- README: measured Lighthouse numbers (mobile, production, Dec 17: 96 / 100 / 100 / 100).
- Lockfile: critical cross-spawn advisory fixed.

Scores are mock estimates, not predictions. Video still missing (owned by another lane).
