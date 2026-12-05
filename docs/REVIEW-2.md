# Judge review 2 — Codex — November 27, 2026

## Scope and method

Target: `origin/next` at `65a0d214` (18:22 PT). The requested preview is `https://getbythebook-next.vercel.app`. An unauthenticated fetch of the home, Spanish home, method, story, and school routes landed on Vercel's login page. `vercel inspect` resolved the alias to a Ready deployment created at 16:43 PT, before `65a0d214`. I therefore could not inspect the requested deployed build directly. I inspected the same `next` commit locally on the home, Spanish home, data, Illinois, Illinois rule, and Illinois school pages, and fetched the public production site. I did not run a live handbook check because it uses the shared model quota.

Point costs are rough estimates against a 100-point judge score, not a prediction; they overlap.

## Problems, ranked by likely point cost

1. **The `next` preview is both protected and behind the branch judges are meant to see** — *~8–12 points; presentation and completeness.* An unauthenticated request to the preview alias lands on Vercel login. Vercel reports its Ready deployment was created at 16:43 PT, nearly two hours before `next` reached `65a0d214` at 18:22 PT. A judge without a Vercel account cannot inspect the app, and an authorized reviewer may see an earlier build. **See it:** open `https://getbythebook-next.vercel.app` in a logged-out browser; compare the deployment time with `git show -s origin/next`.

2. **The public production URL still shows made-up sample data** — *~8–12 points; presentation, impact, and technical execution.* `https://getbythebook.vercel.app/` says its schools and quotes are made up and shows a four-handbook sample, rather than the current two-state result. `/map`, `/il`, `/story`, and `/es` return 404 there. If a judge follows the public production link while the preview is inaccessible, they see a different and much smaller product. **See it:** open the production root and compare it with the current `next` branch's home page.

3. **Illinois findings receive “Clear match” labels while the Illinois index says it is not benchmarked** — *~5–8 points; technical execution and trust.* The Illinois index has `benchmarked: false`, and the `/il` page says the accuracy test has not passed and the results should be treated only as possibilities. Yet the same page reports 42 clear-match handbooks, the rule page reports 134 clear results, and individual school pages still show a “Clear match” badge. The warning and result label send different confidence signals. **See it:** `public-data/live/states/il/index.json`, `/il`, `/rule/il-recess`, and `/il/school/350501240021001`.

4. **There is no published Illinois score sheet for that live rule** — *~3–6 points; technical execution.* `bench/il/README.md` says the Illinois labels are blank and describes a scoring command that would write `public-data/live/bench-il-recess.json`; that output file is absent. Judges can see the California gate but cannot inspect an equivalent Illinois precision result. **See it:** `bench/il/README.md`, `public-data/live/bench.json`, and the Illinois index's `benchmarked` flag.

5. **Important Illinois card text stays in English on the Spanish route** — *~3–5 points; presentation and impact.* `/es/il/school/350501240021001` has Spanish navigation and headings, but the rule title, plain-language summary, and suggested next step are English. The Illinois card's `plain.es` and `whatToDo.es` values are empty. This is especially visible in the main legal explanation. **See it:** switch the Illinois school page to Spanish and compare with `engine/cards/il-recess.json`.

6. **The source statute excerpt is also English-only on the Spanish Illinois page** — *~2–4 points; presentation and impact.* The official Illinois text is shown in English in the Spanish route's law section. Keeping the source quotation authentic is useful, but a Spanish explanation beside it would let more families understand the rule they are comparing. **See it:** `/es/il` → “La ley de Illinois que reviso.”

7. **The California badge gate is precision-focused and still misses some labeled conflicts** — *~2–4 points; technical execution.* The hidden-set recall in `bench.json` is about 68% for the planner key and 75% for Codex, while 11 of the 100 frozen passages were not scored. The Devpost drafts correctly say precision does not measure misses, but judges may still ask how many real conflicts go undetected. **See it:** `public-data/live/bench.json` → `scores.*.frozen.clear.recall` and `scoredPassages.frozen`.

8. **Illinois coverage is broad in geography but still sparse within the state** — *~1–3 points; impact.* The Illinois page reports 414 handbook reads across 53 of 102 counties; the state directory lists 2,537 schools. The page shows this split, but a judge may overread a state-level headline as representative coverage. Keep the state and county coverage caveats close to the headline. **See it:** `/il` and `public-data/live/states/il/index.json`.

9. **The judge guide's live check can spend a limited shared quota** — *~1–3 points; technical execution.* The guide asks the judge to run a real Claude check. It discloses three checks per visitor per day and 100 site-wide per day, but an exhausted quota or slow model response could interrupt the presentation. The static Capri result remains a useful fallback. **See it:** `docs/JUDGE-GUIDE.md`, step 4, and the `/check` example flow.

10. **Speed and accessibility evidence is local, not from the latest deployed preview** — *~1–2 points; presentation and technical execution.* The latest local sweep reports 26 successful page loads, no axe violations, and strong Lighthouse scores, but the preview is stale and protected, so judges cannot independently confirm those results on the current deployment. The docs appropriately label them local; preserve that qualification. **See it:** `docs/AUDIT-1.md`, the performance/accessibility paragraphs in the two Devpost drafts, and the preview deployment metadata.

## What is working

- The current `next` home page shows the combined **1,795** handbook reads and **116** files with clear matches, with California and Illinois broken out separately.
- The California benchmark's gate, key limitations, and scope are disclosed. The Illinois page also warns that its test is pending.
- Results keep the source quote, page, school or district handbook, date, and applicable state law together; the copy consistently avoids a legal verdict.
- The accessible local routes and Spanish interface provide a useful base; the Illinois card translations and live deployment still need follow-through.
