# Baseline plan — FROZEN Nov 28, 2026, before any paid call

Job: prompts/baseline-claude.md. This file, `prompts.json`, `laws/` and `handbooks.json` are committed together as
"baseline: frozen plan" before the first paid call. They are not changed after any score is seen. Each paid question
is asked once; answers are saved in `$DATA_DIR/baseline/answers/` and reused on every rerun. Hard cap: $3.00 in total
(`$DATA_DIR/baseline/ai-ledger.jsonl`, Haiku 5.5 price incl. the 5× rate above 100k input tokens).

## 1. Search baseline ($0) — `npx tsx scripts/baseline.ts search`
- Handbooks = every handbook in the published results (`public-data/live/results` for California,
  `public-data/live/states/il/results` for Illinois) whose saved text exists.
- Word = whole word, any case: "recess" (CA recess law, IL play-time law), "defiance" (CA defiance law).
- Counts: handbooks with the word; of those, handbooks with a published clear finding for that law; pages with the
  word; of those, pages with a clear finding. Also kept (not in baseline.json): clear handbooks without the word.

## 2. Plain AI on the hidden passage sets (paid) — `npx tsx scripts/baseline.ts passages --live`
- Sets: California recess hidden 100 (`bench/`), `bench/il` (hidden 80), `bench/defiance2` (hidden 100).
- Passages asked = the hidden passages scripts/bench.ts scores for By the Book (minus the ones it skips on purpose:
  old year, staff handbook, belongs to no school; minus any without a saved engine decision). CA 89 · IL 80 · defiance2 98.
- Model claude-haiku-5-5, two frozen prompts (prompts.json): (a) `passagePlain`; (b) `passageWithLaw` = the same plus
  the exact saved law text in `laws/<rule>.txt`. Only a reply-format line was added to the asked wording, so the answer
  can be read by code.
- Answer → level: yes = clear, no = none, can't tell (or an answer code can't read) = possible.
- Scored with scripts/bench.ts `scoreKey` against both AI answer keys of each set (CA: planner + codex; IL and
  defiance2: claude + codex). Reported per key: decided, clear calls (= "yes" on a passage the key decided), clear calls
  right (key says conflict), and quotes NOT word-for-word = "yes" answers whose quote is not in the passage (same check
  as the engine: case and spacing ignored, plus curly quote marks).
- By the Book's numbers: its SAVED decisions, through the same code (not re-run). Quotes-not-in-text is null for By
  the Book (its code drops any quote that is not word-for-word before showing it).

## 3. Whole-handbook baseline (paid) — `npx tsx scripts/baseline.ts handbooks --live`
- 20 California handbooks in `handbooks.json` (picked by `scripts/baseline.ts pick`, $0):
  - 10 known: handbooks with a published clear recess finding that cover the most schools (ties by id). I read each
    known quote on its page before freezing (all 10 are word-for-word on the page named).
  - 10 clean: seeded draw (seed `baseline-2026-11-28`, order by sha256(seed + id)) from published CA handbooks that
    contain the word "recess" and have NO recess finding at all (clear or possible). Pool: 614.
- Whole handbook text as "=== Page N ===" + page text (cut only past 2,000,000 characters; none of the 20 is that long).
- Frozen question: `handbook` in prompts.json.
- Measures: found the known sentence (a flagged quote shares 6 words in a row with a known quote) · quotes word-for-word
  on the page they name · quotes given · clean handbooks with any flag · $ and seconds per handbook (measured).
  Every flag on a clean handbook is read by hand afterwards (it may be a real conflict By the Book missed).
- By the Book beside it, from its published findings (not re-run). Its found/flags columns are by construction (the 20
  were chosen from its own results), so they are not a test of By the Book. Its $ and seconds per handbook are
  estimates: its saved recess reads of these handbooks × average cost / median pace of its paid calls.

## 4. Publish — `npx tsx scripts/baseline.ts publish` → public-data/live/baseline.json (BaselineSchema).
