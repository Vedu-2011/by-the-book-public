# Card 2 bench — willful defiance suspensions (draft card)

- `to-label.csv`: 120 shortlisted passages drawn statewide on Nov 26, 2026
  (`npx tsx scripts/sample-for-labels.ts --rule defiance-suspension --count 120 --dev 40 --seed 20261126`).
  Only files from school years the law applies to (2024-25 on). Labels are blank: builders never label.
- `split.json`: 40 dev passages, 80 hidden ("frozen"). Do not tune the card against the hidden 80.
- Answer keys go beside it as `labels-<name>.csv` (columns at least `passageId,label`; labels: conflict / not / unclear).
  `labels-person.csv` counts as the person's key; any other name is an AI key. The gate needs two AI keys.
- Engine decisions for all 120 are saved in `$DATA_DIR/bench-predictions.jsonl` (live run Nov 26, $0.0942; 38 answers first cut off at 700 output tokens were re-asked at 1500, 0 cut off now).
- Score: `npx tsx scripts/bench.ts --rule defiance-suspension --write` → `public-data/live/bench-defiance-suspension.json`.
