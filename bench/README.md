# Handbook passage benchmark

See [the dataset card](../docs/DATASET.md) for the folder inventory, source and rights notes, split/key provenance,
the gate, current dated scores, and reproduction commands.

Each `to-label.csv` contains selected passages from public school or district handbooks. Rows include a passage ID,
document ID, page, and text; the document record provides the school/district and original URL. Each adjacent
`split.json` fixes the dev and frozen (hidden) IDs. Answer keys live in `labels-<name>.csv`; a separate
`labels-dev-<name>.csv` is that key's practice labels. Labels are `conflict`, `not`, or `unclear`.

The root `bench/` is the California recess set. Rule-specific sets are in `defiance/`, `il/`, `immigration/`,
`pupil/`, and `ssn/`. Never tune against a frozen set. Check a score snapshot's date and key list before citing it;
the snapshot may predate newly added answer keys.

The scorer reads saved predictions from `$DATA_DIR/bench-predictions.jsonl`; it does not call the AI engine. For
commands and output paths, see the dataset card. Use `--write` only when intentionally refreshing public score data.
