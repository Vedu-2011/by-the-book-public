# Baseline round 2 plan — FROZEN Nov 28, 2026, before any round-2 paid call

Job: prompts/baseline-2-claude.md. This file and `prompts-round2.json` are committed together as
"baseline round 2: frozen plan" before the paid call. Round 1 (`PLAN.md`, `prompts.json`, `laws/`, `handbooks.json`) is
unchanged. Each paid question is asked once; answers are saved in `$DATA_DIR/baseline/answers/handbook-with-law/` and
reused on every rerun. Cap for round 2: **$0.80** on top of the baseline ledger total at the start of the run
(`$DATA_DIR/baseline/ai-ledger.jsonl`, same Haiku 5.5 price incl. 5× above 100k input tokens), and never past round 1's $3.00.

## 1. The review pile ($0, saved decisions)
For each passage set and answer key, beside "clear only": `clearOrPossibleCalls` = passages the key decided that By the
Book marked clear OR possible (its review pile); `clearOrPossibleRight` = those the key calls conflict. Same `scoreKey`
code (`clearOrPossible`). Also filled for plain AI, where "possible" = "can't tell" or an answer code can't read.

## 2. Test 4 (paid) — plain AI WITH the exact law text on the same 20 whole handbooks
`npx tsx scripts/baseline.ts handbooks-law --live`
- Same 20 handbooks (`handbooks.json`, unchanged), same whole-handbook text, same model (claude-haiku-5-5), same 8,000
  output tokens, no system prompt.
- Frozen prompt: `handbookWithLaw` in prompts-round2.json = round 1's `handbook` question with the law block of round 1's
  `passageWithLaw` in front (law text = `laws/recess-punishment.txt`, unchanged).
- Measured exactly as round 1 step 3: found the known sentence (a flagged quote shares 6 words in a row with a known
  quote) · quotes given · quotes word-for-word on the page they name · quotes word-for-word anywhere in the handbook ·
  clean handbooks with any flag · $ and seconds per handbook (measured). Every flag on a clean handbook, and every flag
  on a known handbook that is not the known sentence, is read by hand afterwards and reported.
- A cut-off answer (max tokens) is not re-asked; publishing refuses it, as in round 1.

## 3. At scale ($0)
- By the Book's real cost per handbook = its AI ledgers' total spend (California `$DATA_DIR/ai-ledger.jsonl` + Illinois
  `$DATA_DIR/states/il/ai-ledger.jsonl`, every paid call incl. test runs and re-asks, all laws) ÷ handbooks it read
  (`counts.handbooksRead` in `public-data/live/index.json` + `public-data/live/states/il/index.json`) at publish time.
- Plain AI's = measured $ per handbook from round 1 step 3 (no law text) and from test 4 (with law text). One law
  (recess) only.
- baseline.json keeps the cost per handbook only. Any total = cost per handbook × the live handbook count read from the
  published index files at that moment (never a typed number); docs/BASELINE.md gives the count and the date it was read.

## 4. Names and By the Book's quotes ($0)
- Each passage row gets `keyLabel`, a plain name for its answer key (the id stays in `keyName`).
- By the Book's `quotesNotInText` = its clear calls on the scored passages whose saved reader quote
  (`$DATA_DIR[/states/il]/recordings/<doc>:<page>:<rule>:<passage>.json`, `reading.quote`) is not word-for-word in the
  passage (same `quoteInText` check as plain AI). Counted, with a test, not assumed.
