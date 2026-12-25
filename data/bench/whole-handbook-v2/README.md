# Whole-handbook test, round 3 (job 081b, Dec 23 2026)

A bigger test, on handbooks that were in none of my answer keys, of By the Book against plain AI on whole handbooks. Round 1/2 (20 California handbooks, seed
`baseline-2026-11-28`, docs/BASELINE.md) stays as it is, labeled round 1.

## The handbooks — `picked.json` (made by `npx tsx scripts/whole-v2.ts pick`, $0)

- Seed: `whole-v2-2026-12-23` (per state and stratum: `<seed>:<state>:<stratum>`, sha256 order, engine/bench/baseline.ts `seededPick`).
- States and laws: California (Education Code § 49056, recess card `recess-punishment`) and Illinois (105 ILCS 5/27-715, card `il-recess`).
- In scope: a published handbook (public-data/live results) with saved text, linked to at least one school whose grades touch
  the law's grades (CA TK–6, IL K–5), and not skipped by By the Book on purpose (superseded file, old school year, staff
  handbook, belongs to no school we list — scripts/bench.ts `skippedDocReasons`).
- Held out: no handbook whose id appears in any labeled or scored file under bench/ (answer keys, to-label sets, splits,
  round 1, earlier result files). One file is not counted: `bench/logic/results-live.jsonl`, the logic check's run over
  every live flag with no answer key. It lists every handbook By the Book flags, so counting it leaves no "known" handbook.
- Strata: **known** = By the Book has a clear finding for the law and at least one of its quotes is word for word on the cited
  page; **clean** = no finding of any level for the law, and the handbook uses the word "recess".
- The job asked for about 40 known + 60 clean. Only 23 known handbooks are held out (17 CA + 6 IL: By the Book has clear
  findings in just 90 handbooks, and earlier answer keys used most of them), so all 23 are in and clean fills the rest:
  77 (56 CA + 21 IL), split in proportion to each state's pool.

## Important limits

- The strata come from By the Book's own published findings. That favors By the Book on "found the known ones" and on
  "clean handbooks flagged" by stratum. So the scoring never uses the strata as truth: truth is the two blind answer keys,
  and every number is reported against them.
- Every clear finding By the Book publishes had already passed two blind AI readers before this test. So "28 of 28 flags right"
  is partly built in, and this test does not show that By the Book is more precise than plain AI.
- The 100 handbooks are not a normal mix: all 23 flagged ones, but only 77 of 417 left clear. See "Weighted back to the pool".
- No system was tuned on these handbooks; the engine's published answers are used as they are (not re-run).

## Scoring — `results.json`, `details.json`, `disagreements.csv` (made by `npx tsx scripts/whole-v2.ts score`, $0)

- Each key's items are merged first: a sentence a handbook repeats on several pages counts once (copies with different
  labels become "unsure"). The agreed key is a conflict only where both keys say so; any disagreement is "unsure".
- Scope "recess" counts only recess taken away as punishment (what By the Book checks); a flag on a conflict with another
  part of the law, or on an "unsure" sentence, counts as neither right nor wrong. Scope "any" is in results.json too.
- McNemar is exact and two-sided, on the same handbooks and on the same key conflicts. Conflicts inside one handbook are
  not fully independent, so the conflicts test is somewhat too sure of itself.
- `disagreements.csv` lists the raw key items that the keys label differently (before merging) for a person to check;
  the published numbers do not depend on how those rows get labeled.
- `public-data/live/whole-v2.json` is the site's small copy; `npx tsx scripts/whole-v2.ts docs` writes the Devpost
  paragraph from it.

## Weighted back to the pool — `pool-rate.json` (made by `npx tsx scripts/whole-v2.ts pool`, $0)

| Group | In the pool | Picked | Both keys found a conflict | By the Book caught | Plain AI caught |
|---|---:|---:|---:|---:|---:|
| CA flagged | 17 | 17 | 17 | 16 | 16 |
| CA left clear | 302 | 56 | 2 | 0 | 2 |
| IL flagged | 6 | 6 | 6 | 6 | 6 |
| IL left clear | 115 | 21 | 5 | 0 | 5 |

- Each picked handbook stands for (in the pool / picked) handbooks. That gives about 61 handbooks with a conflict among the
  440, and By the Book caught about 22: **36%, 95% range 25–56%**. Plain AI caught about 60.
- The range is a bootstrap: 20,000 redraws inside the two "left clear" groups, fixed seed. The flagged groups were taken
  whole, so they stay fixed. It rests on only 7 handbooks with a conflict, so read it as rough. Plain AI has no range because
  it missed nothing in the sampled groups, and redrawing them would give a falsely narrow one.
- This counts handbooks. The 28 of 44 above counts sentences, on the 100 handbooks as picked. Both are right; they answer
  different questions.
- It is a rate for this pool, not for all 2,082 documents I pulled the text from. The pool leaves out handbooks where By the Book found only a
  "possible" conflict, and handbooks that never use the word "recess". Earlier tests had already used most of the handbooks By the Book
  flags (67 of 90) and a smaller part of the ones it leaves clear, so flagged handbooks are scarcer here than overall.
