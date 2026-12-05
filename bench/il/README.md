# Illinois bench — recess / play time as punishment (draft card il-recess, 105 ILCS 5/27-715(e))

- `to-label.csv`: 120 shortlisted passages from Illinois handbooks, drawn Nov 27, 2026
  (`DATA_DIR=$DATA_DIR/states/il npx tsx scripts/sample-for-labels.ts --rule il-recess --count 120 --dev 40 --seed 20261126`).
  The whole Illinois shortlist is 297 passages in 414 handbooks. Only years the law applies to (2025-26 on). Labels are blank: builders never label.
- `split.json`: 40 dev passages, 80 hidden ("frozen"). Do not tune the card against the hidden 80.
- Answer keys go beside it as `labels-<name>.csv` (columns at least `passageId,label`; labels: conflict / not / unclear).
  `labels-person.csv` counts as the person's key; any other name is an AI key. The gate needs two AI keys.
- Engine decisions for all 120 are saved in `$DATA_DIR/states/il/bench-predictions.jsonl` (live read Nov 27, $0.0974 for the
  whole state): clear 38 · possible 3 · none 79.
- Score: `DATA_DIR=$DATA_DIR/states/il npx tsx scripts/bench.ts --rule il-recess --write` → `public-data/live/bench-il-recess.json`.
