# Minnesota bench — recess detention (draft card mn-recess, Minn. Stat. §121A.611(c)-(e))

- `to-label.csv`: 120 shortlisted passages from Minnesota handbooks, drawn Nov 27, 2026
  (`DATA_DIR=$DATA_DIR/states/mn npx tsx scripts/sample-for-labels.ts --rule mn-recess --count 120 --dev 40 --seed 20261126 --output bench/mn/to-label.csv`).
  Labels are blank: builders never label.
- `split.json`: 40 dev passages, 80 hidden ("frozen"). Do not tune the card against the hidden 80.
- Answer keys go beside it as `labels-<name>.csv` (columns at least `passageId,label`; labels: conflict / not / unclear).
  `labels-person.csv` counts as the person's key; any other name is an AI key. The gate needs two AI keys.
- Engine decisions for all 120 are saved in `$DATA_DIR/states/mn/bench-predictions.jsonl` (live read Nov 27, $0.1609 for the
  whole state, 435 reader calls): clear 9 · possible 10 · none 101.
- Score: `DATA_DIR=$DATA_DIR/states/mn npx tsx scripts/bench.ts --rule mn-recess --bench-dir bench/mn`.
