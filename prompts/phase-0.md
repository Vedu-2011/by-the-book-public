# Phase 0 — By the Book: repo, skeleton, sample data, live URL
BUILDER: Claude Code (lead lane "claude") · FOLDER: ~/Hackathons/GenHacks · BRANCH: `main` (first commit), then create `next` · PORT: 3010
Written by the planner on Nov 25, 2026.

## Goal
A live, good-looking skeleton of By the Book that shows made-up sample findings end to end, with the shared data
contracts in place, so the other two lanes can start the moment you finish.

## Why
Three lanes can only split up once the repo, the folder layout and the data contracts exist. This phase unblocks them.

## Read first, in this order
1. ~/Hackathons/CLAUDE.md — all rules. Run the Fable playbook on this task (~/Hackathons/.claude/skills/fable-playbook/SKILL.md).
2. ~/Hackathons/_coord/START-HERE.md, ~/Hackathons/_coord/BOARD.md, the newest 2–3 files in ~/Hackathons/_coord/handoffs/
3. ./CLAUDE.md, ./docs/ARCHITECTURE.md, ./docs/SETUP.md, ./docs/SOURCES.md
Then add your row to BOARD.md and list in 3–5 bullets what you will change.

## You may touch
Everything in ~/Hackathons/GenHacks EXCEPT these planner files, which are read-only: CLAUDE.md, AGENTS.md,
docs/ARCHITECTURE.md, docs/SETUP.md, docs/SOURCES.md, prompts/. Outside this folder: only _coord/ (BOARD, handoff).

## Steps — each has a check; don't move on until it passes
1. Repo and app. `git init -b main`. Create a Next.js app (16.3 or newer, App Router, TypeScript, Tailwind) in this
   folder without losing the files already here (scaffold in a temp folder and move it in if the tool refuses a
   non-empty folder). Add shadcn/ui, zod, vitest, tsx, minisearch. Add the lines of `gitignore-extra` plus `data/`
   to `.gitignore`. Scripts: `dev` (uses PORT), `build`, `typecheck`, `test`. In `.env.local` put `PORT=3010` and
   `DATA_DIR=<DATA_DIR>` (every lane inherits this file).
   CHECK: `npm run typecheck`, `npm test` and `npm run build` pass; the dev server answers on http://localhost:3010.
2. Folder layout exactly as "Who owns which folder" in docs/ARCHITECTURE.md: `app/ components/ lib/schema/ lib/ui/
   messages/ engine/ bench/ pipeline/ scripts/ public-data/sample/ public-data/live/ tests/ui/ tests/engine/
   tests/pipeline/`. In `engine/`, `bench/`, `pipeline/` and `scripts/` put only a short README.md naming the lane
   that owns it. Don't write their code.
   CHECK: `ls` shows every folder; `git status` shows no stray files in the repo root.
3. Contracts. `lib/schema/index.ts`: Zod schemas with EXACTLY the field names in docs/ARCHITECTURE.md → "Data
   contracts" (School, Doc, Passage, Reading, Finding, SchoolResult, RuleCard), plus the inferred TypeScript types.
   CHECK: a vitest file parses every sample file from step 4 with these schemas, and fails on a wrong field.
4. Sample data in `public-data/sample/`: `schools.json` with 6 MADE-UP schools (names that are clearly not real,
   each ending in "(sample)") and one `results/<cds>.json` for each, covering: a clear finding · a possible finding ·
   none found · no handbook · unreadable (scanned) · a fixed finding. Quotes are invented sentences. One sample rule
   card for `recess-punishment` with the cite and link from docs/SOURCES.md and NO invented law text — the engine
   lane adds the official text later; until then the page says "Law text coming".
   CHECK: step 3's test passes on all of it.
5. Pages. Load the frontend-design skill first. Mobile-first (375px), no thin gray hairline borders, plain words.
   - `/` — the three headline numbers counted by code from the data, a search box (MiniSearch over schools.json),
     "How it works" in three short steps, and a clear "Sample data" banner while `public-data/live/index.json`
     doesn't exist.
   - `/school/[cds]` — one card per finding: the quote, page, link to the source file, date read, the law cite and
     link, what it means in plain words, a level badge ("Clear" / "Possible"), and "This is not legal advice."
     Plus a clear, friendly state for: none found, no handbook, unreadable, fixed.
   - `/rule/[id]` and `/method` — simple first versions with real headings and no filler text.
   Keep all UI text in `messages/en.json` so Spanish can be added later.
   CHECK: a unit test scans every string in `messages/` and fails on "illegal", "violat", "broke the law" or
   "breaking the law" (docs/SETUP.md, special rule 1). Screenshots at 375 and 1440 of `/` and one school page go in
   `docs/screenshots/phase-0/`. With the keyboard only, you can search and open a school.
6. `docs/CREDITS.md`: every library, tool and AI used so far (GenHacks requires this list).
7. GitHub and Vercel. Private repo `Vedu-2011/by-the-book`; push `main`. New Vercel project from that repo; take the
   shortest free address of: bythebook, getbythebook, by-the-book-ca (.vercel.app). Add Upstash Redis through the
   Vercel Marketplace (env prefix KV_) and pull the env into `.env.local` (keep PORT and DATA_DIR). Then create
   branch `next` from `main` and push it.
   CHECK: the production URL shows `/` and one sample school page on a phone-sized screen; `next` has a preview URL.
8. Gate: typecheck → vitest → next build → webapp-testing smoke on port 3010 → `/codex:review`. Fix real findings.

## Done when
- [ ] The production URL works and shows the sample data with its banner
- [ ] `lib/schema/index.ts` matches ARCHITECTURE.md field for field, with a passing test
- [ ] The banned-words test exists and passes
- [ ] `main` and `next` are pushed; the repo is private
- [ ] Handoff saved; BOARD row moved to Done; `bash ~/Hackathons/_coord/tidy.sh` run

## Leave alone
No crawling. No AI or other paid API calls. No real school names anywhere. No code inside engine/, bench/, pipeline/.

## If a step needs Vedhanth (CAPTCHA, terms box, new account)
Do everything else, list the step in the handoff under OPEN QUESTIONS, and add a line to
~/Hackathons/_coord/NEEDS-VEDHANTH.md. Don't wait for him.

## Handoff
Write `~/Hackathons/_coord/handoffs/<YYYY-MM-DD-HHMM>--genhacks--claude--phase-0.md` in the format from
~/Hackathons/CLAUDE.md. Include: the production URL, the `next` preview URL, the repo URL, the exact npm scripts, and
anything the other lanes must know. Then say: "Handoff saved — tell the planner: handoffs".
