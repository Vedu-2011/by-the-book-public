# GenHacks (AI track) — Judge B (software engineer, ~10 min)

## 1. Scores

| Rubric line | Points | Reason |
|---|---:|---|
| Impact | 18 / 25 | A real, specific problem (handbooks still printing discipline rules state law now bans), with a real example I could follow. But the user is fuzzy (a parent who reads a 85-page handbook?), it does not contact schools, and "0 fixed" means no change in the world yet. |
| Technical execution | 21 / 25 | Clearly a lot was built in 5 days (658 commits Nov 25–29, ~21k lines of TS in engine/pipeline/lib/app). The design is sound: AI fills structured fields, then plain TypeScript checks the quote is really in the page text, grade/year scope, override words, personal data (`engine/validate/index.ts`, `engine/decide/index.ts`). Lost points because the headline numbers in the write-up do not match the data files it cites (see section 4). |
| Creativity | 18 / 25 | "AI proposes, code verifies, show the receipt" is a good pattern, and the Internet Archive timeline ("in every copy, before and after the law took effect") is a genuinely nice touch. The underlying idea (compare policy text to law) is not new. |
| Presentation | 13 / 25 | No video, which is half of this line. The story page on a phone is strong. The write-up is long, repeats the same numbers three times, and is buried in caveats and statistics (Wilson intervals, "planner key", "Codex key") that a judge has to work to parse. |
| **Total** | **70 / 100** | |

## 2. What I remembered after one minute

One sentence from a Campbell Union handbook ("A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess...") on page 31, shown next to Education Code § 49056 which says staff may not deny recess. The Archive timeline says that sentence was in all 24 saved copies, before and after the law changed. About 1,700 handbooks read across CA and IL.

## 3. What confused me

- Write-up, top: "By the Book also found 10/10 by construction". By construction means the test was built from cases it already found? Then it is not a comparison.
- Write-up, Technical execution: "20/21 ... on the planner key", "18/20 ... on the blind Codex key". A judge does not know what a "planner key" or "Codex key" is. It reads as AI grading AI.
- Write-up, Technical execution: "The planner key includes 42 labels revised after seeing results and is not fully blind". Honest, but it makes me discount the 95.2% figure.
- Write-up, Presentation: "Try the [judge page](https://getbythebook.vercel.app/story)" — called "judge page", "live story" and "judge path" in different places; the site footer calls it "For judges: 60 seconds".
- Write-up, "More current evidence": "flags ... in 14 of 1,308 scanned handbooks; 8 state the former rule, covering 34 schools". The live /story page says "14 California handbooks, used by 34 schools, still print a recess rule the state repealed." So is it 14 or 8 handbooks that print the rule? And 1,308 scanned vs 1,294 read.
- Write-up: "The `next` branch includes a read-only JSON API ... These endpoints are not yet deployed on the current production site". Why mention something I cannot use on the live site?
- Gallery: "check-in-progress image with a stubbed local reply and illustrative passage counts" — why show a faked screenshot when /check exists live?

## 4. What I did not believe, or could not check

- **Headline counts do not match the cited files.** Write-up: "154 with a clear match (California 112, Illinois 42) ... Counts: `public-data/live/index.json` and `public-data/live/states/il/index.json`". I opened both files in the repo copy: `handbooksWithConflict` is **101** (CA) and **44** (IL), i.e. 145, not 154. The preview `/api/v1/stats` returns the same: CA `handbooksWithFindings: 101`, IL `44`. I also counted distinct `docId`s with `level: "clear"` in `public-data/live/results/` myself: recess 74, defiance 35, union 103; Illinois 44. The live /story page says "1,294 handbooks read. 101 have a rule that appears to conflict", "74 handbooks", "35 handbooks". The write-up's 75 / 44 / 112 / 42 / 154 appear nowhere in the data I could see. For a project whose whole pitch is "check it yourself", this is the most damaging thing I found.
- "the files show ... 7 handbooks appear in both California law counts" — with 74 + 35 and a union of 103 in my count, the overlap is 6, not 7.
- Quote on page 31 of the Campbell PDF: I downloaded https://www.campbellusd.org/docs/parent-handbook/pdf but had no PDF text tool available to read page 31, so not verified. The saved result file does record `quoteInText: true` and code does require the normalized quote to be a substring of the page text, so I believe it is plausible.
- Precision 95.2% / 90%: did not rerun (`npm run reproduce` not allowed for me). Sample sizes (21, 20, 6 clear matches) are small.
- "Two separate checkers must agree before this is shown" (story page): did not find where the second checker is in 10 minutes.
- Defiance example for the same school is a flattened table row: "B= Defiance of authority R= Conference, counseling, referral to PBIS team for tiered interventions, SST, suspension" labeled **clear**. That is a table cell read as a sentence; I would want that marked possible.

## 5. Changes that would raise my score most

1. **Make every number in the write-up match the live data and the cited JSON** (or update the data and redeploy so they match). +4, Technical execution and Presentation.
2. **Record a 2-minute video** (see below). +4–5, Presentation.
3. **Cut the write-up in half**: one numbers table, one real case, one paragraph on how AI + code checks work. Move Wilson intervals and answer-key details to the method page. Explain "planner key / Codex key" in plain words or drop it. +2, Presentation.
4. **Show one action a parent can take** (e.g. a pre-filled letter to the principal citing the page and law, or a "share this finding" link) and any sign a school responded. +2, Impact.
5. **Replace the stubbed check-flow gallery image with a real run of /check** on an unseen handbook. +1, Creativity/Presentation.

## 6. What the video must show

- 0–15 s: the one Capri sentence beside § 49056, plain-English problem.
- A live run of **Check a handbook** on a handbook not already in the data, with the result appearing (proves the AI does real work live).
- Clicking the page link into the real PDF page 31 and the law link to leginfo (proves the receipts).
- The Archive timeline (the sentence survived the law change).
- 10 seconds on how it works: AI reads a passage, code checks quote/grade/year; say it is not legal advice.
- The final numbers, matching the site exactly.

## 7. Phone notes and code notes

Phone (375 px, https://getbythebook.vercel.app):
- /story: no horizontal scroll (scrollWidth 375). Big serif quote card looks good; the bottom pill nav ("Back to the site · 1 of 11 ↓") works. In my screenshot the yellow highlight only covered the first letter of each line (likely a highlight animation mid-way), which looked like a glitch.
- /check: no horizontal scroll; clear copy ("You can check 3 handbooks a day", "we don't keep it"), three sample handbooks to try. Did not submit a real handbook (would trigger a paid AI call).
- Story page uses the right careful wording: "appears to conflict", "This is not legal advice".

Code:
- `engine/validate/index.ts`: quote must be 6–60 words, a normalized substring of the page text, contain the card's required terms; regex blocks emails/phone numbers; grade scope, year, override words and exclusion sections checked. This matches the write-up's claims well.
- `engine/decide/index.ts`: AI verdict "no_conflict" drops a passage; "unclear", override hits, unknown scope/year, or notes downgrade to "possible". So AI can veto but cannot alone publish "clear" — consistent with the write-up.
- Commit history: 658 commits, Nov 25–29, so the "built during the hackathon" claim holds up.
- 9 test files in `tests/` plus a reproduce script; reasonable for a hackathon.
