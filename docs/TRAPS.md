# Adversarial trap cases

These deterministic cases run without paid model calls. The decision cases feed fixed, synthetic reader outputs into the production `decide` validator; the handbook cases call the production handbook filter; the repealed-law cases call the production citation scanner. The prompt-injection case checks that validation treats the printed instruction as text after a reader result is supplied; it does not evaluate model prompt-injection resistance.

Run `npm run reproduce-traps -- --write` to refresh the published result file. `npm run reproduce` rebuilds and compares the result during the public reproduction check.

Current result: **30 of 32 passed; 2 failed.** Failures are preserved for the lead; this task does not change the engine.

| Case | Result | Expected | Actual | Why |
|---|---|---|---|---|
| `document-exception-later` | FAIL | possible | clear | A second-page immediate-safety exception does not change a fixed conflict reading into a maybe; this pure engine stage does not infer reader uncertainty. |
| `defiance-exception-later` | FAIL | possible | clear | A teacher-only suspension note elsewhere in the document does not change a fixed conflict reading into a maybe; this pure engine stage does not infer reader uncertainty. |

The full input, expected answer, actual answer, pass status, and rationale for every case are in [`public-data/live/trap.json`](../public-data/live/trap.json). The two failures need lead review before any engine change.
