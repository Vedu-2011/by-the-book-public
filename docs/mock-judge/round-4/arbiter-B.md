# Arbiter Hacks V1 — Judge B, engineer

## Scores

| Criterion | Score | Reason |
|---|---:|---|
| Technical execution (35) | 29 | The documented workflow includes public source discovery, extraction, passage selection, structured AI output and deterministic evidence/scope checks. Clone install and saved-data reproduction passed. I discount for small finite benchmark sets and the critical dependency advisory. |
| Innovation and originality (25) | 21 | Evidence beside the law, plus an archive timeline and a separate logic cross-check, is a distinctive combination. |
| Completeness and polish (25) | 20 | Four states, English/Spanish routes, map, school pages and self-check are substantial. All 64 sampled pages returned 200 at 390px with no overflow; there are still English strings in Spanish explanations and a mismatched showcase path. |
| Presentation and demo clarity (15) | 9 | The judge route is useful, but the current home-to-story example changes, and the required video is absent. |
| **Total** | **79 / 100** | |

## What I remembered

The tool publishes source-linked evidence only after code checks a selected AI reading.

## What I checked

The four published indexes sum to 2,085 read handbooks and 120 current handbook families with clear findings. These are not the 402 school-level clear rows described as the headline on `/how-we-check` and `/method`; both English and Spanish pages need to label the unit and stop calling it the home-page total. Public clone `npm ci`, `npm run reproduce` and `npm test` passed. `npm audit` reported six distinct advisories across five affected package groups, including one critical and two high in `cross-spawn`.

## Biggest score gains

1. Reconcile 120 handbooks vs 402 rows vs 382 census-confirmed CA/IL rows across UI and submission: +2–4 completeness / technical points; 1–2 hours.
2. Record the required video using one exact showcase result across all surfaces: +3–5 presentation points; 4–6 hours.
3. Triage the critical and moderate dependency advisories and regenerate the lockfile / gates: +1–2 technical points; 1–2 hours.

## Video should show

One real result, its source page and law, the deterministic checks at a high level, the limits of the benchmark, and a successful local reproduction command. Do not submit a live checker request just for the video unless it is rate- and budget-controlled.
