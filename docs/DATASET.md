# Handbook passage benchmark

This card describes the passage samples and answer keys in `bench/`. The passages are short excerpts selected from real, publicly linked school and district handbooks for a particular rule. A sample row records a passage ID, document ID, page, and text. The saved document record in the local `$DATA_DIR/documents.jsonl` or `$DATA_DIR/manual/documents.jsonl` supplies its school/district, title, school year, scope, and original handbook URL. The CSV does not repeat the school name or URL; use that record to trace a quote to its source. Those local records are not checked into this repository, so a redistributed copy of the passage CSVs needs a `docId`-to-school/source-URL map to be independently traceable.

The corpus is a sample of retrieved passages, not a census of all handbook language. `to-label.csv` uses the columns `passageId,docId,page,text,label,labeler,date`. `split.json` assigns IDs to `dev` and `frozen` groups. The frozen group is the hidden evaluation set; do not use it to tune a rule card.

## Folders and keys

| Folder | Rule | Sample and split | Answer keys currently present |
|---|---|---|---|
| `bench/` | California recess (`recess-punishment`) | 150 passages; 50 dev / 100 frozen | Person key in `to-label.csv` (41 total labels in the published snapshot); Claude planner AI key in `labels-planner.csv`; Codex AI key in `labels-codex.csv` |
| `bench/defiance/` | California willful defiance (`defiance-suspension`, draft) | 120; 40 dev / 80 frozen | Claude and Codex blind AI keys for frozen; Codex blind practice key for dev |
| `bench/il/` | Illinois recess (`il-recess`, draft) | 120; 40 dev / 80 frozen | Claude and Codex blind AI keys for frozen; Codex blind practice key for dev |
| `bench/immigration/` | Immigration questions (`immigration-questions`, draft) | 120; 40 dev / 80 frozen | Codex blind AI key for frozen |
| `bench/pupil/` | Pupil fees (`pupil-fees`, draft) | 120; 40 dev / 80 frozen | Claude and Codex blind AI keys for frozen; Codex blind practice key for dev |
| `bench/ssn/` | Social Security number collection (`ssn-collection`, draft) | 120; 40 dev / 80 frozen | Codex blind AI key for frozen |

In each rule folder, `to-label.csv` and `split.json` hold the sample and its fixed split. `labels-<name>.csv` holds an answer key; `labels-dev-<name>.csv` holds that same labeler's separate dev practice key. A dev key is not another independent frozen key. The frozen keys listed above contain 80 labels each. A key is called blind only when its labeler attribution says so and the labeler did not see engine answers. The labels are `conflict`, `not`, or `unclear`; `unclear` means the passage does not provide enough context to decide.

The `person` key is the non-AI reader's key. Claude and Codex keys are AI answer keys, separate from the engine's reader. For the California recess snapshot, the person key is marked blind. The Codex key is blind. The Claude planner key is **not fully blind**: its report lists 108 blind labels and 42 labels relabelled after seeing results. Do not describe that key or its score as an independent blind check.

Labels are judgments about the passage text against the applicable rule and its scope: `conflict` when the passage describes conduct the rule forbids for covered students, `not` when it does not, and `unclear` when the text leaves a material detail unresolved. The blind labelers work from the passage and law/card without engine answers. The engine's saved decisions are scored afterward; the scoring script does not create labels or call an AI model.

## Scoring gate

The hidden-set gate requires each of two AI keys to have at least 20 decided labels (`conflict` or `not`) and at least 0.90 precision for engine `clear` decisions. It also requires at least 10 hidden passages that the engine marked `clear` and both AI keys labeled decisively. `unclear` labels are excluded from precision. Where a person key is present, the badge also requires at least 0.85 `clear` precision on that person's labeled passages. The California recess report includes that person-key check.

Clear precision is the number of engine `clear` decisions labeled `conflict`, divided by all engine `clear` decisions with a decisive `conflict` or `not` label. The gate evaluates `clear`, not `clear` plus `possible`.

## Published score snapshots

These are the dated score files in `public-data/live/`, checked Dec 23, 2026. A report date is the date of that snapshot; it can lag answer-key files. Read the date and key list before quoting a score.

| Snapshot | Reported result | Context |
|---|---|---|
| `bench.json` — 2026-11-28, California recess | Gate marked passed. On the frozen set, the Claude planner key reports 95% clear precision (20/21; 80 decisive labels) and Codex reports 90% (18/20; 75 decisive labels). There are 19 shared hidden `clear` calls where both AI keys decided. Of 41 total person labels, 35 are scored after intentional exclusions (28 decisive, 7 unclear); clear precision is 100% (6/6). | The Claude planner key includes 42 labels marked as relabelled after seeing results, so the pass is not evidence from two fully blind AI keys. The person labels are practice-set labels, not hidden-set results. |
| `bench-defiance-suspension.json` — 2026-11-30, California willful defiance | Gate not passed. Clear precision is 100% on both AI keys (Claude 8/8, 94 decisive labels; Codex 8/8, 96 decisive labels), but 8 clear calls is below the minimum of 10. | Too few clear calls to rely on. Treat this law with more care. |
| `states/il/bench.json` — 2026-11-28, Illinois recess | Gate marked passed. Clear precision is 100% on the Claude key (22/22; 75 decisive labels) and 95% on Codex (21/22; 76 decisive labels). There are 21 shared `clear` calls where both AI keys decided. | 120 passages. Both keys are AI, made without seeing the engine's answers. No person labels. |

There are no published score files for California pupil fees, SSN collection, or immigration questions, or for Minnesota and Oklahoma recess. Their key files are not evidence of an engine score by themselves.

## Source text and reuse

The original handbook text remains with the school, district, or other rights holder. The project publishes only short excerpts with links to the source handbook and does not republish full handbooks or grant a license to reuse them. Follow the source's terms when retrieving or reusing a handbook. See `docs/SETUP.md` for the 60-word quote limit and the project wording rules.

## Reproduce a score

Set `$DATA_DIR` to the local handbook data directory. These commands read saved engine decisions from `$DATA_DIR/bench-predictions.jsonl`; they do not make AI calls. They need the corresponding sample, split, answer keys, and saved decisions to be present.

```sh
# California recess, scored against its person and AI keys
npx tsx scripts/bench.ts --two-keys

# A rule-specific folder; repeat with another rule ID as needed
npx tsx scripts/bench.ts --rule defiance-suspension
npx tsx scripts/bench.ts --rule pupil-fees
npx tsx scripts/bench.ts --rule ssn-collection
npx tsx scripts/bench.ts --rule immigration-questions

# Illinois predictions are stored in the state-specific data directory
DATA_DIR="$DATA_DIR/states/il" npx tsx scripts/bench.ts --rule il-recess
```

These commands print a report without writing a public snapshot. Add `--write` only when intentionally refreshing it: `--two-keys --write` updates `public-data/live/bench.json` and its `benchmarked` index flag; `--rule <rule-id> --write` writes `public-data/live/bench-<rule-id>.json`. The scoring script consumes existing predictions; generating new engine predictions is a separate step.
