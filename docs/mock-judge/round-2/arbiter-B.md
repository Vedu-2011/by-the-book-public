# Arbiter Hacks V1 (General) — Judge B (software engineer)

## 1. Scores

| Rubric line | Points | Why |
|---|---:|---|
| Technical Execution (35) | 30 | A real pipeline: state school lists, crawler, PDF text, search, Haiku filling a form, then plain TypeScript deciding "clear" or "possible" (`engine/decide/index.ts` is careful work, e.g. it marks a "suspension" cell placed before "defiance" in a flattened table row as only possible). 110 test files and a benchmark with Wilson intervals. I lost points because the headline number does not match the site or the data file it cites (see 4). |
| Innovation & Originality (25) | 20 | "Put the exact sentence next to the law, with the page" plus the Internet Archive timeline ("in every copy, before and after the law took effect") is a fresh, strong idea. Handbook-vs-law checking is not a brand-new category, but a public, cited, two-state version is new to me. |
| Completeness & Polish (25) | 19 | The site is finished and good on a phone: no sideways scroll at 375px on the home page (scrollWidth 375), a clear story page, English/Spanish, map, live check. But three sources give three different numbers, and the write-up says the API is "not yet deployed" when it answers on production. |
| Presentation & Demo Clarity (15) | 9 | No video. The write-up is long, careful and dense with caveats and Wilson intervals; the human point gets buried. The /story page is the best part of the presentation. |
| **Total** | **78 / 100** | |

## 2. What I remembered after one minute

A California handbook (Campbell Union, page 31 of 85) still says a teacher may take away recess as punishment, and state law says staff can't do that except for a safety threat. The app found about 150 handbooks like that across California and Illinois, and shows the sentence, the page and the law.

## 3. What confused me

- The headline number. Write-up and README: "154 with a clear match (California 112, Illinois 42)". Home page (production and preview): "145 school handbooks appear to conflict". /il page: "44 have a rule that appears to conflict". Which is it?
- Write-up "AT A GLANCE": "Counts: `public-data/live/index.json`". That file says `"handbooksWithConflict": 101` for California, and the Illinois file says 44. Neither says 112 or 42.
- Write-up: "These endpoints are not yet deployed on the current production site". `https://getbythebook.vercel.app/api/v1/stats` returned 200 with JSON for me.
- Home page: "One finding, checked by hand". The data file for that finding has `"humanChecked": false`.
- /check page: "We read it the same way we read every California handbook" — fine, but does it check Illinois law too?
- Write-up: "the planner key", "the blind Codex key". A judge does not know what a "planner" or "Codex key" is.

## 4. What I did not believe, or could not check

- "154 with a clear match": I could not make the cited files give 154. `index.json` gives 101 + 44 = 145, which is what the site shows. My guess: 154 counts distinct handbook IDs in the results folder, and 145 is the index counter, which counts differently. The write-up must use one number and say how it is counted.
- Capri quote: **checked and true.** I downloaded `https://www.campbellusd.org/docs/parent-handbook/pdf` (85 pages). Page 31 says "Use of Recess or Break Time: A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student's physical needs are met." Page 22 has "B= Defiance of authority" too, which matches the second finding.
- "Two separate checkers must agree before this is shown" (story page): I did not trace this in code within my time.
- Benchmark numbers (20/21, 18/20, 6/6, 22/22): I did not run `npm run reproduce` (not allowed). The write-up says the planner key had "42 labels revised after seeing results", so it is not blind. That honesty helps, but it also means the 6-passage person-labeled set is the only clean key, and 6 is very small.
- "1,248 pages crawled, zero broken": not checked.

## 5. The changes that would raise my score most

1. **Record a 2-minute video** (+4, Presentation): Capri sentence, then law, then the archive timeline, then a live check of a new handbook.
2. **Fix the number so it is the same everywhere** (+3, Completeness +2, Technical +1): one number on the home page, README, write-up and the cited JSON file, with one line saying what it counts.
3. **Shorten the write-up's top** (+2, Presentation): one plain paragraph and one picture first; move Wilson intervals, key names and caveats lower. Drop internal words like "planner key" and "Codex key".
4. **Grow the person-checked set** (+2, Technical): 6 passages is too few; even 30 checked by hand would make the accuracy claim believable.
5. **Remove stale claims** (+1, Completeness): the "not yet deployed" API line, and "checked by hand" unless `humanChecked` is true.

## 6. What the video must show

- The Capri sentence on the real PDF page 31, then the law text next to it (10 seconds, no talking over it).
- The archive timeline: "the sentence was in every copy, before and after Jul 1, 2024".
- A live check of a handbook the judges have not seen, start to result, including a "possible" or "can't tell" answer.
- The home page number, and one sentence on how the AI only fills a form while code decides.
- Under 2:30, his own voice.

## 7. Phone and code notes

- Phone (375 x 812, production): home page fits with no sideways scroll; the headline "145" is big and clear; the top nav is cut off at the right ("Ho…") and must be swiped to reach "How we check" and "Data". The /story page is excellent on a phone: one big sentence, "Page 31 of 85", and a "1 of 11" step bar.
- Code: `engine/decide/index.ts` is clean and well commented; the AI cannot make a "clear" result alone, because the quote must be in the text and the grade, year, nearby-override and personal-data checks all run in code. Reader model is pinned in `engine/reader/index.ts`. 110 test files. AI cost in the index files is small (about $2.77 for California, $0.10 for Illinois), which is a nice point to mention.
- The defiance finding for Capri quotes a table row ("B= Defiance of authority R= Conference, counseling, ... suspension"). Suspension is one option among many there; I would want the page to explain why that counts as "clear" and not "possible".
