# Phase 1, pipeline lane — schools → handbooks → text, Bay Area first
BUILDER: Claude Code in a SECOND tab (lane "claude-b") · BRANCH: `feat/pipeline` (base `next`) · PORT: 3012 (no dev server needed)
Written by the planner on Nov 25, 2026. START ONLY AFTER the phase-0 handoff exists in ~/Hackathons/_coord/handoffs/.

## Goal
Go from the state's school list to readable handbook text for every Bay Area public school that teaches TK–6,
with honest coverage numbers.

## Why
The engine can't check a handbook it doesn't have. Everything By the Book shows starts with this lane.

## Set up your lane
`bash ~/Hackathons/_coord/new-lane.sh "GenHacks" claude-b feat/pipeline next`
Work only in the folder it prints (~/Hackathons/_worktrees/genhacks--claude-b). Run `npm ci` there if needed.

## Read first, in this order
1. ~/Hackathons/CLAUDE.md — all rules. Run the Fable playbook (~/Hackathons/.claude/skills/fable-playbook/SKILL.md).
2. ~/Hackathons/_coord/BOARD.md and the newest handoffs, especially phase 0.
3. In your lane: CLAUDE.md, docs/ARCHITECTURE.md, docs/SETUP.md (special rules 3–6!), docs/SOURCES.md.
Then add your BOARD row and list in 3–5 bullets what you will change.

## You may touch
`pipeline/` · `tests/pipeline/` · `public-data/live/schools.json` · `public-data/live/coverage.json` ·
`docs/COVERAGE.md` · `docs/CREDITS.md` (append only) · inside `$DATA_DIR`: `raw/ text/ documents.jsonl candidates.jsonl run.log`.
Not yours: `app/ components/ lib/ messages/ engine/ bench/ scripts/ public-data/sample/` and package.json.
Need a package? Ask the lead on the BOARD under "deps" and wait for it to appear on `next`.

## Steps — each has a check
1. Directory (`pipeline/directory`). Read the field-list page in docs/SOURCES.md FIRST; don't assume column names.
   Download the state's tab-delimited "Public Schools and Districts" file. Keep schools that are active, public
   (district-run or charter) and teach any of TK/K–6. Map them to the `School` contract in `lib/schema`. Drop every
   phone, fax and administrator-name column — we keep no personal details. Write `public-data/live/schools.json`
   for all of California and print counts by county.
   CHECK: tests on a tiny made-up fixture pass; the total is written into docs/COVERAGE.md; you compared 5 random
   schools by eye with the state's online School Directory.
2. Find (`pipeline/find`) for the nine Bay Area counties: Alameda, Contra Costa, Marin, Napa, San Francisco,
   San Mateo, Santa Clara, Solano, Sonoma. For each school site and its district site: the home page, sitemap.xml
   if there is one, then up to 40 same-site pages, following links whose text or address looks like a handbook
   (handbook, parent handbook, student handbook, family handbook, parent-student, code of conduct, discipline,
   behavior, rights and responsibilities, annual notification; Spanish: manual de padres, manual del estudiante).
   Collect candidate documents (pdf, docx, public Google Docs/Drive links, long HTML pages), score them, and write
   `$DATA_DIR/candidates.jsonl` with the reason for each score.
   Manners (special rule 6): obey robots.txt, at most 1 request per second per site, 10-second timeout, cache every
   response, never log in, never submit a form. User-Agent: `ByTheBookBot/0.1 (+<production URL>/method)` — no email.
   CHECK: unit tests use made-up HTML pages (no network in tests). A dry run on 20 schools prints found / not found,
   and you opened 5 of the "found" files yourself to confirm they are handbooks.
3. Fetch (`pipeline/fetch`). Top 3 candidates per school and per district. sha256 → `Doc.id`. Raw file to
   `$DATA_DIR/raw/<id>.<ext>`. One line per file in `$DATA_DIR/documents.jsonl` (the `Doc` contract). School year
   from the file name, title or first two pages (patterns like 2025-26 or 2025–2026); unsure → null.
   CHECK: running fetch twice downloads nothing new. A test covers year detection, including "unsure → null".
4. Read (`pipeline/text`). Per-page text to `$DATA_DIR/text/<id>.jsonl` as `{page, text}`. PDFs with a maintained
   JavaScript library (record your pick in docs/CREDITS.md), HTML → main text, docx, and public Google Docs through
   their export link. Almost no text on most pages → `textStatus: "scanned"`.
   CHECK: push the three real handbooks in docs/SOURCES.md through fetch + read (by URL if they are outside the Bay
   Area). The text of handbook 1 must contain "Sit out at recess". Report what you got for all three.
5. Run the nine counties in tmux, logging to `$DATA_DIR/run.log`. The run must be resumable (skip what is cached)
   and safe to stop at any time.
6. Coverage. `public-data/live/coverage.json` and `docs/COVERAGE.md`, by county: schools tried · with any candidate ·
   with a readable handbook (the school's own vs. the district's) · scanned · none · blocked. No rounding up.
7. Gate for this lane: typecheck → vitest → `npm run build` → `/codex:review --base next` → MAIN LOCK → merge into
   `next` → push → check the preview still builds → release the lock.

## Done when
- [ ] `public-data/live/schools.json` exists for all of California and parses with the `School` contract
- [ ] Bay Area run finished (or handed off as PARTIAL with the exact resume command)
- [ ] `coverage.json` + `docs/COVERAGE.md` show real numbers
- [ ] The three real handbooks were read and reported on
- [ ] Merged into `next`; handoff saved; BOARD row moved to Done

## Leave alone
$0 budget: no AI calls of any kind. No emails, phone numbers or staff names stored. Nothing is sent to any school.

## Handoff
`~/Hackathons/_coord/handoffs/<YYYY-MM-DD-HHMM>--genhacks--claude--pipeline-phase-1.md`. Include the coverage table,
how long the run took, sites that blocked us, and what the engine lane needs to know about the files in `$DATA_DIR`.
Then say: "Handoff saved — tell the planner: handoffs".
