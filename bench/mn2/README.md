# Minnesota targeted bench — recess detention (draft card mn-recess, Minn. Stat. §121A.611(c)-(e))

- Why a second sample: bench/mn (random, 120) had only 9 clear calls in total, so the gate's "≥ 10 clear calls on the hidden
  set that both AI keys decided" could never pass there.
- `to-label.csv`: 160 passages drawn Nov 27, 2026 from the 355-passage Minnesota shortlist — 80 that take recess away as a
  consequence (the `mn-recess` pattern in scripts/sample-targeted.ts) + 80 random
  (`npx tsx scripts/sample-targeted.ts --data-dir $DATA_DIR/states/mn --rule mn-recess --count 160 --dev 60`, seed 20261129).
  Labels are blank: builders never label.
- `split.json`: 60 dev passages, 100 hidden ("frozen"). Do not tune the card against the hidden 100.
- Engine decisions for all 160 are in `$DATA_DIR/states/mn/bench-predictions.jsonl` (replay of the Nov 27 live read, $0):
  clear 16 · possible 11 · none 133 when drawn.
- After the restatesLaw rule (mn-fix, Nov 27): clear 12 · possible 7 · none 132 · 9 with no decision (two district
  "High School Handbook" files that now attach to no Minnesota school, since the state list only has the K–6
  elementary). The hidden 100 now hold **8** engine clear calls, so the "≥ 10 clear calls" gate cannot pass here.
- Score: `DATA_DIR=$DATA_DIR/states/mn npx tsx scripts/bench.ts --rule mn-recess --bench-dir bench/mn2`.
