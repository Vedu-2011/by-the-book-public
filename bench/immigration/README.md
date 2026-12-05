# Law 5 bench — citizenship and immigration questions (draft card)

- `to-label.csv`: 120 shortlisted passages drawn statewide on Nov 27, 2026
  (`npx tsx scripts/sample-for-labels.ts --rule immigration-questions --count 120 --dev 40 --seed 20261126`).
  Only files from school years the law applies to (2018-19 on). Labels are blank: builders never label.
- `split.json`: 40 dev passages, 80 hidden ("frozen"). Do not tune the card against the hidden 80.
- Answer keys go beside it as `labels-<name>.csv` (columns at least `passageId,label`; labels: conflict / not / unclear).
  `labels-person.csv` counts as the person's key; any other name is an AI key. The gate needs two AI keys.
- Engine decisions for all 120 are saved in `$DATA_DIR/bench-predictions.jsonl` (from the statewide draft run, Nov 26–27;
  replayed for $0): clear 0 · possible 4 · none 116.
- Score: `npx tsx scripts/bench.ts --rule immigration-questions --write` → `public-data/live/bench-immigration-questions.json`.
