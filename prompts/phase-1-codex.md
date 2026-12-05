# Phase 1, engine lane — law text, the recess card, validator, bench tools
BUILDER: Codex (lane "codex") · BRANCH: `feat/engine` (base `next`) · PORT: 3011 (no dev server needed)
Written by the planner on Nov 25, 2026. START ONLY AFTER the phase-0 handoff exists in ~/Hackathons/_coord/handoffs/.

## Goal
An engine that takes handbook text and returns findings that code has checked: the quote is real, the scope fits,
nothing nearby says the opposite. Plus the tools for an honest test.

## Why
This is the part judges will poke at. "AI reads, code decides" only counts if the code half is airtight and tested.

## Set up your lane
`bash ~/Hackathons/_coord/new-lane.sh "GenHacks" codex feat/engine next`
Work only in the folder it prints (~/Hackathons/_worktrees/genhacks--codex). Run `npm ci` there if needed.

## Read first, in this order
1. ~/Hackathons/CLAUDE.md — all rules, including the "Fable playbook" section.
   Full playbook: ~/Hackathons/.claude/skills/fable-playbook/SKILL.md.
2. ~/Hackathons/_coord/BOARD.md and the newest handoffs, especially phase 0.
3. In your lane: AGENTS.md, CLAUDE.md, docs/ARCHITECTURE.md (rule cards, data contracts, "How code decides",
   money), docs/SETUP.md (special rules 2, 4, 7, 8), docs/SOURCES.md.
Then add your BOARD row and list in 3–5 bullets what you will change.

## You may touch
`engine/` · `bench/` · `scripts/` · `tests/engine/` · `public-data/live/results/` · `public-data/live/index.json` ·
`docs/CREDITS.md` (append only) · inside `$DATA_DIR`: `findings.jsonl ai-ledger.jsonl manual/`.
Not yours: `app/ components/ lib/ messages/ pipeline/ public-data/sample/` and package.json.
Need a package or a contract change? Ask the lead on the BOARD ("deps" / "schema") and wait for it on `next`.

## Steps — each has a check
1. Law text. Fetch the OFFICIAL text of Education Code §§ 49056, 48900 and 48901.1 from
   leginfo.legislature.ca.gov. Save `engine/laws/edc-49056.md`, `edc-48900.md`, `edc-48901-1.md`: first lines = the
   cite, the source URL and the date fetched; then the text exactly as published. If the official site can't be
   fetched by script, use the chaptered bill links in docs/SOURCES.md, say so at the top of the file, and flag it in
   the handoff. Never type law text from memory.
   CHECK: each file has its URL and date; the § 49056 file contains the sentence about denying recess and its
   safety exception.
2. Rule cards (`engine/cards/`), following the `RuleCard` contract: `recess-punishment` (status "on") and
   `defiance-suspension` (status "draft" — written, tested on made-up text, NOT run on real handbooks this phase).
   Fill them from docs/ARCHITECTURE.md and the saved law text. Plain-words text in English; leave Spanish empty.
3. Shortlist (`engine/retrieve`): page text + card → `Passage[]`. A pure function, no network.
   CHECK, on made-up handbook text: a clear punishment sentence is shortlisted · indoor recess for weather is not ·
   "recess will not be taken away" is caught as an override · a section headed "Grades 7–8" keeps that label.
4. Reader (`engine/reader`): Anthropic SDK. Model from env `READER_MODEL`. Look up the current small-model ID and
   its price on Anthropic's models and pricing pages and write both in docs/CREDITS.md — don't guess either.
   The prompt = the card's question + the `Reading` form. Output must parse with the Zod schema; one retry on bad
   output, then `unclear`. `AI_MODE=replay` (the default in tests) reads recorded answers from
   `tests/engine/recordings/`. `AI_MODE=live` needs `AI_BUDGET_USD`, appends every call to
   `$DATA_DIR/ai-ledger.jsonl` (tokens, price used, running total) and stops before the total passes the budget.
   CHECK: a test proves replay mode makes zero network calls; a test proves the budget guard stops a run.
5. Validate and decide (`engine/validate`, `engine/decide`): pure functions that implement "How code decides" in
   docs/ARCHITECTURE.md, row by row.
   CHECK: one test per row, including — a quote that is NOT in the text is dropped · a quote with an email address
   or phone number is dropped · unknown school year → "possible" · everything passes → "clear".
6. Scripts. `scripts/run-engine.ts`: documents + text in `$DATA_DIR` → `$DATA_DIR/findings.jsonl`.
   `scripts/build-public-data.ts`: → `public-data/live/results/<cds>.json` and `public-data/live/index.json`
   (counts, the data date, `benchmarked: false`, AI spend so far). A district handbook applies to every TK–6 school
   in that district. Counts are by handbook, not by school. `$DATA_DIR/overrides.json` can mark a finding `hidden`.
   CHECK: both scripts run on a small made-up fixture and the output parses with the contracts in `lib/schema`.
7. Real test. Take the PAID-API LOCK on the BOARD. Budget: $1. Run the engine live on the three real handbooks in
   docs/SOURCES.md (use the pipeline lane's text if it is there; otherwise fetch those three yourself into
   `$DATA_DIR/manual/`). Expected: handbook 1 gives a finding whose quote includes "Sit out at recess"; handbook 2
   gives a finding about a recess time-out; handbook 3 is unknown. Report exactly what came back, what it cost, and
   every miss. Save the AI answers as recordings for the replay tests. Release the lock.
8. Bench tools. `scripts/sample-for-labels.ts` draws random shortlisted passages into `bench/to-label.csv`
   (columns: passageId, docId, page, text, label, labeler, date — label left empty). `scripts/bench.ts` reads the
   labelled sheet and prints precision and recall of "clear", plus every miss. `bench/README.md` explains dev (50)
   and frozen (100). Do NOT fill in labels yourself — a person does that.
9. Gate for this lane: typecheck → vitest → `npm run build` → a careful self-review pass → MAIN LOCK → merge into
   `next` → push → check the preview still builds → release the lock.

## Done when
- [ ] Three law files saved with link + date
- [ ] Every row of "How code decides" has a passing test
- [ ] Replay tests spend $0; the budget guard is tested
- [ ] The real test on three handbooks is reported honestly, cost included
- [ ] Bench tools exist; no labels were invented
- [ ] Merged into `next`; handoff saved; BOARD row moved to Done

## Leave alone
No crawling (that is the pipeline lane). No UI. No labels. No paid call without the lock. No law text from memory.

## Handoff
`~/Hackathons/_coord/handoffs/<YYYY-MM-DD-HHMM>--genhacks--codex--engine-phase-1.md`, BUILDER: Codex. Include the
real-test table (expected vs got), $ spent, the model ID and price you used, and open questions about the cards.
Then say: "Handoff saved — tell the planner: handoffs".
