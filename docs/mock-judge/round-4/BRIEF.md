# Mock judge round 4 — Dec 5, 2026 (rechecked Dec 17)

Dec 17 recheck: production routes, counts (120 families / 402 rows / 2,085 read), the link results and the public clone (`5acd18b3`, still the newest snapshot) matched the evidence below, so the nine scores below were kept. The Arbiter General rubric (35/25/25/15) is used in the three arbiter files.

Judge the public submission as a first-time reviewer, using the live site, public README, matching event draft in the public repository and gallery. Do not contact or identify real judges or organizers. Do not submit the live checker form; it can make a paid AI call. Do not edit app code. The site, README, Arbiter / GenHacks drafts, and gallery were read from production / public clone. FRONTIER scores use the weights supplied by the planner; the event rules file does not yet document FRONTIER.

Evidence snapshot: the 64-route English/Spanish 390px crawl had all 200 responses, no route over 3 seconds and no horizontal overflow. Four index totals equal 2,085 read handbooks and 120 current handbook families. The page also uses 402 school-level rows and 382 census-confirmed CA/IL rows. Homepage example is Charles F. Brown; story and public submission guides use Capri. The Charles PDF URL is not yet listed in `docs/SOURCES.md`. Spanish method/how-we-check contain untranslated explanatory UI copy. No video was present. Public clone `npm ci`, `npm run reproduce`, and `npm test` passed; the full suite had 1,355 passes and two skips. `npm audit` showed five affected package groups and six distinct advisory IDs. The README lacks a Node version prerequisite; the clone was tested with Node v26.3.0 and npm 11.16.0. The public clone has no Frontier-specific submission draft, so Frontier scores used the shared site, README, gallery and Arbiter draft.

## Roles

- A: three-minute skim of submission draft and gallery only; A does not assess live-site differences.
- B: engineering judge, reads repository / README and uses the live site.
- C: skeptic, checks claims and whether cited evidence is easy to verify.

Each report gives rubric scores and concrete improvements. Scores are mock estimates, not predictions.
