# Engine scripts — owned by the codex lane

- `run-engine.ts` reads pipeline or manual documents/text from `$DATA_DIR`, runs enabled cards, and writes
  `$DATA_DIR/findings.jsonl` plus `bench-predictions.jsonl`. Replay mode is the default; live mode needs the
  Anthropic SDK, `ANTHROPIC_API_KEY`, `AI_BUDGET_USD`, and `DATA_DIR`; `READER_MODEL` defaults to the
  checked model in `engine/reader/index.ts`. `--card-ids <comma-separated IDs>` explicitly selects named cards,
  including drafts, for controlled evaluation; without it, only cards with status `on` run. District documents are
  evaluated for schools whose grade ranges overlap each card's scope.
- `build-public-data.ts` writes schema-checked per-school results and `index.json` to `public-data/live/`.
  For fixture runs, pass `--data-dir` and `--output-dir` so a test cannot switch the site to empty live data.
- `sample-for-labels.ts` draws shortlisted passages into the bench CSV without filling in labels.
- `bench.ts` reads the human-labelled CSV and saved predictions, then reports clear-only precision, recall and misses.

All generated handbook PDFs, extracted text, findings, AI ledgers and runtime recordings stay under `$DATA_DIR` and are gitignored.
- `recheck.ts` re-downloads every handbook that has a CLEAR finding (robots.txt, 1 request/second per site, a fresh
  cache in `$DATA_DIR/recheck/cache/<day>`), compares the words, and saves `$DATA_DIR/recheck/state.json`.
  Same words → `lastChecked` only. Changed (same school year) → the new version replaces the old file
  (`$DATA_DIR/recheck/links.jsonl`), the engine reads it (saved answers reused), and each old finding becomes
  still-there / fixed / replaced. `fixed` needs the quote gone AND no finding for that rule in the new version.
  A newer school year → a new document beside the old one, never a fix. 404/410 → `sourceMissing`, never a fix.
  Any other failure changes nothing. `--mode live` needs the PAID-API LOCK and `AI_BUDGET_USD` (total ledger cap).
- One rule's bench: `sample-for-labels.ts --rule <id> --count 120 --dev 40` writes `bench/<first word>/to-label.csv`
  + `split.json`; `run-engine.ts --card-ids <id> --passage-ids-file <ids.txt>` reads only those passages;
  `bench.ts --rule <id> [--write]` scores every `bench/<dir>/labels-<name>.csv` (`labels-person.csv` = a person,
  any other name = an AI key) and writes `public-data/live/bench-<id>.json`.
