# Phase 1, lead lane — the real website
BUILDER: Claude Code (lead lane "claude") · FOLDER: ~/Hackathons/GenHacks · BRANCH: `feat/site` (base `next`) · PORT: 3010
Written by the planner on Nov 25, 2026. Start right after your own phase-0 handoff.

## Goal
Turn the skeleton into the real site: it reads live data the moment the other lanes publish it, finds any of
~10,000 schools fast on a phone, and explains every finding so a parent can act on it.

## Why
Judges give 25% for presentation and try the site themselves. A finding nobody understands doesn't count.

## Read first
~/Hackathons/CLAUDE.md (run the Fable playbook), BOARD.md, the newest handoffs, docs/ARCHITECTURE.md ("Pages",
contracts), docs/SETUP.md (special rules 1–5). `git switch -c feat/site next`. Add your BOARD row; list 3–5 bullets.

## You may touch
`app/ components/ lib/ui/ lib/schema/ messages/ public-data/sample/ tests/ui/` and the shared files (package.json,
lockfile, configs). You are the only lane that changes `lib/schema` and package.json: watch the BOARD for "deps" and
"schema" requests from the other lanes and land them on `next` quickly.
Not yours: `engine/ bench/ pipeline/ scripts/ public-data/live/`.

## Steps — each has a check
1. Data layer (`lib/ui/data.ts`). Use `public-data/live/` when `index.json` exists, otherwise the sample. Banners:
   "Sample data" for sample; "These results are still being checked" while `index.json` says `benchmarked: false`.
   CHECK: tests cover all three cases (sample · live not benchmarked · live benchmarked).
2. Search for ~10,000 schools. Build the MiniSearch index at build time into a static file. Search by school,
   district and city.
   CHECK: with a generated 10,000-school fixture, a result appears in under 200 ms on a throttled phone profile.
3. School page, final. Every state from the contract. Finding card as in phase 0, plus "from the district handbook"
   when `Doc.scope` is district. A "What you can do" box: a short, polite note the reader can copy and send
   themselves (no email addresses, nothing sent by us). A "Report a mistake" box → server route → Upstash list:
   text only (500 characters at most), no personal fields, limited per visitor per day.
   CHECK: the banned-words test still passes; the mistake box rejects empty and over-long text and the 6th message
   in a day; nothing personal is stored.
4. District page `/district/[cds]`: its schools and the handbooks that were read.
5. Rule page: the rule in plain words, the law text rendered from `engine/laws/` when the file exists, cite and link.
6. Method page: the stages from ARCHITECTURE.md in plain words, the limits, coverage from `coverage.json` when it
   exists, AI spend from `index.json`, and the credits from docs/CREDITS.md.
7. `/data`: download the published JSON, and a CSV of findings.
8. Accessibility: axe shows 0 serious or critical issues on `/`, a school page and `/method`; the whole path works
   with the keyboard; reduced-motion is respected. Screenshots at 375 and 1440 in `docs/screenshots/phase-1/`.
9. Gate: typecheck → vitest → next build → webapp-testing smoke on port 3010 + axe → `/codex:review --base next` →
   MAIN LOCK → merge into `next` → push → check the preview → release the lock. `main` is NOT touched: it moves only
   when Vedhanth says "merge".

## Done when
- [ ] The site shows live data automatically when it exists, with the right banner
- [ ] Search is fast with 10,000 schools
- [ ] School, district, rule, method and data pages are real, not stubs
- [ ] axe: 0 serious or critical; banned-words test passes
- [ ] Merged into `next`; handoff saved; BOARD row moved to Done

## Leave alone
The engine, the pipeline, the bench. No real school names typed by hand. No paid API calls. `main`.

## Handoff
`~/Hackathons/_coord/handoffs/<YYYY-MM-DD-HHMM>--genhacks--claude--site-phase-1.md`. Include the `next` preview URL
and a "How to test" list Vedhanth can follow on his phone in two minutes.
Then say: "Handoff saved — tell the planner: handoffs".
