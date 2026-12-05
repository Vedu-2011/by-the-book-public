# Arbiter Hacks V1 (General) — Judge C, the skeptic

## 1. Scores

| Rubric line | Points | Reason |
|---|---:|---|
| Technical Execution (35) | 27 | The pipeline is real and the core claim holds: I found the Capri quote word for word on page 31 of 85 of the district PDF, and the Compton repealed-law quote on PDF page 57. All six Wilson intervals are correct. Points off because the headline counts in the write-up disagree with the data files the write-up cites, and the "plain AI" comparison is small and partly set up to lose. |
| Innovation & Originality (25) | 18 | Showing the sentence, page and law side by side, a 24-copy Internet Archive timeline, and a "repealed law still printed" finder are fresh ideas. The core (find text, ask an LLM, check the quote) is a known pattern. |
| Completeness & Polish (25) | 17 | Many working pages (home, story, judges, method, repealed, IL, data, check, API), Spanish, downloads. But the numbers do not agree across the write-up, README and site, and the write-up says the API is not on production when it is. |
| Presentation & Demo Clarity (15) | 8 | No video. The write-up is long and repeats the same caveats 3 or 4 times. It calls `/story` "the judge page" while a separate `/judges` page exists. Its headline number (154) is not the number a judge sees on the site (145). |
| **Total** | **70 / 100** | |

## 2. What I remembered after one minute

A California handbook says teachers may take away recess as discipline. State law says they can't. The site shows the sentence, the page and the law, and lets me open the PDF. About 150 handbooks out of about 1,700 have a sentence like that. I was not sure if it was 154 or 145.

## 3. What confused me

- **The headline number.** Write-up and README: "154 with a clear match (California 112, Illinois 42)" and "75 California recess handbooks, 44 California defiance handbooks". Home page, /judges, /story, /data and `/api/v1/stats` all say **145** (California **101**, Illinois **44**), with recess **74** and defiance **35**. The write-up cites `public-data/live/index.json`; the site's `/data/index.json` (same date, Nov 26) says `handbooksWithConflict: 101`, and `/data/il-index.json` says `44`. I counted the clear rows in `/data/findings.csv` myself: 74 distinct handbook links for recess, 35 for defiance. So the write-up's "44 defiance" and "112" do not match the published data, and its Illinois number is 2 *lower* than the site's.
- **"1,308 California handbooks"** (write-up repealed section, and the /repealed page: "Out of 1,308 California handbooks we read") vs **1,294** read everywhere else. Likewise "0 of 376 Illinois handbooks" vs 388 read.
- **"164 of 642 clear findings"** (home page, "About 1 in 4 of these sentences appears ... in more than one district"). The API reports 344 + 137 = **481** clear findings. Where does 642 come from?
- **"8 state the former rule, covering 34 schools"** (write-up) vs /repealed and /judges: "14 handbooks, used by 34 schools". The 34 is for all 14, not for the 8. Also Compton's three files (2026-27, 2024-25 English, 2024-25 Spanish) are each "used by 28 schools", so 14 "handbooks" is really fewer districts.
- **"These endpoints are not yet deployed on the current production site"** (write-up and README). `https://getbythebook.vercel.app/api/v1/stats` returns 200 with real JSON. The write-up is out of date.
- **"The [judge page](…/story)"** (write-up Presentation) while `/judges` is titled "By the Book in 60 seconds". Which one should a judge open?
- **"One finding, checked by hand"** (home page) vs the findings CSV column `checked_by_a_person`, which is `false` on all 798 rows.

## 4. What I did not believe, or could not check

- **Capri quote (checked, true).** I downloaded `campbellusd.org/docs/parent-handbook/pdf`. It is titled "2026-27 Parent/Guardian Handbook", 85 pages. Page 31 has the sentence word for word. The next sentence ("Discipline is related to behavior that is disruptive...") does not excuse it. Note: the PDF's creation date is Nov 27, 2026 (built on request by dompdf), so the "fingerprint" of this file will change each time.
- **Compton repealed-law quote (checked, true).** The 2024-25 English handbook, PDF page 57 (printed "~ 56 ~"): "Recess Restrictions [EC § 44807.5] A teacher may restrict for disciplinary purposes..." Word for word.
- **Wilson intervals (checked, all correct):** 20/21 → 77.3–99.2, 18/20 → 69.9–97.2, 6/6 → 61.0–100, 22/22 → 85.1–100, 21/22 → 78.2–99.2, 10/10 → 72.2–100.
- **"75 + 44 = 112 unique, not 121, because 7 overlap"**: the arithmetic is right (75+44−7 = 112), but the inputs do not match the data, so the sum is wrong as a fact.
- **Accuracy claims are weaker than they look.** Both "independent answer keys" are AI (Claude and Codex), and 42 of 150 planner labels were changed after seeing results. The only person key is the builder himself, with 6 clear calls. Person and planner keys agree only 32 of 41 times (78%). bench.json also shows clear-match **recall** of only about 55–75% (e.g. 20 of 28 conflicts found as clear on the planner frozen set), which the write-up never states as a number.
- **"Plain AI found 0/10 in round 1"**: this is plain AI with no law text, a strawman. With the law it found 10/10 too. The "known sentences" are described only as "a sentence I already know about"; if they came from By the Book's own findings, its 10/10 is close to guaranteed. I could not check how they were picked.
- **"1,248 pages... zero broken pages"** and **Lighthouse 100s**: cite `docs/SITE-QA.md` and `docs/AUDIT-1.md`, which a judge cannot see. Not checked.
- **AAP 2026 policy statement link**: returned 403 to my fetch. Not checked.
- **California § 49056 text on leginfo**: the official page would not load for me. The site quotes "(4)(A)..." and the README itself warns "Some saved law text may be outdated, including the California recess text." That is honest, but it worries me for a product whose whole point is matching law text.

## 5. The changes that would raise my score most

1. **Make every number match the live data** (145 / 101 / 74 / 35 / 44; 1,294 not 1,308; explain or fix 642). Regenerate the write-up and README from the same file the site reads. +5 (Completeness & Polish +3, Technical +2).
2. **Record a 2-minute video** that follows one finding from the school list to the PDF page. +4 (Presentation).
3. **Cut the write-up in half.** One headline number, one example, one accuracy line, one limits paragraph. Point to one judge page. +2 (Presentation).
4. **Get a real outside person key** (even 30 passages by a teacher or lawyer) and state recall as a number next to precision. +3 (Technical).
5. **Fix the stale API sentence** and the "checked by hand" wording, or set that CSV flag for the Capri row. +1 (Completeness & Polish).

## 6. What the video must show

- The home number, then the Capri card, then clicking "Open the school's PDF at page 31" and the real PDF page appearing. Show the sentence on the real page.
- The law text beside it, and the "not legal advice" line.
- The Internet Archive timeline: the sentence was there before and after Jul 1, 2024.
- The live checker running on a pasted link, with the real result (say it if the reply is a stub).
- The accuracy table with the small sample sizes said out loud, and one miss.
- The numbers on screen must match the numbers said.

## 7. Skeptic notes

- The strongest part is that the main quotes are real and on the cited page. I checked two myself and both were exact.
- The weakest part is number hygiene. A project that sells "every number links to the file it comes from" (/judges) should not have its own write-up disagree with that file by 9 handbooks.
- Possible-match rows are large: 387 of 454 CA "possible" rows are defiance. The site counts only clear matches, which is the right choice, but the write-up should say how many possibles exist.
- I did not read any code.
