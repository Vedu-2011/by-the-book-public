# GenHacks (AI track) — Judge C (the skeptic) — By the Book

## 1. Scores

| Rubric line | Points | Reason |
|---|---:|---|
| Impact | 18 / 25 | A real, checkable problem: I opened two handbooks myself and both sentences were there, word for word. But it covers two narrow rules in two states, and the write-up never shows a family or school acting on a result. |
| Technical execution | 19 / 25 | A big pipeline (1,682 handbooks, page-level quotes, benchmarks with Wilson intervals I recomputed and got the same numbers). The project's own numbers disagree between the write-up, the README and the live site. The check-flow image is stubbed, and the API is "not yet deployed on the current production site". |
| Creativity | 18 / 25 | "AI proposes, code decides", the Internet Archive timeline and the repealed-law finder are good, original touches. The core idea is still search plus an LLM classifier. |
| Presentation | 12 / 25 | No video. The write-up is long and heavily hedged, and its headline number (154) is not the number the site shows (145). |
| **Total** | **67 / 100** | |

## 2. What I remembered after one minute

One Campbell Union handbook sentence ("A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess...") sits next to Ed Code § 49056, and you can click through to page 31 of the real PDF. There are a lot of handbooks and a lot of hedging. I did not remember a single headline number, because the write-up says 154 and the site says 145.

## 3. What confused me

- Write-up, AT A GLANCE: "Plain AI with the law flagged 6/10 clean handbooks, so the comparison does not show that the simple method is uniformly worse." The evidence (6/10 false flags against 0/10) argues the opposite of the sentence's conclusion. I read it three times.
- Write-up, AT A GLANCE: "By the Book also found 10/10 by construction". "By construction" sounds like the test set was built from the engine's own finds, which would make the 10/10 meaningless. This is not explained.
- Write-up, Presentation: "Try the [judge page](.../story)". The link text says judge page, but the URL is /story. The site's real judge page is /judges.
- The CA defiance count appears as **44** (write-up, README), **35** (home page rule table, /data page) and **37** (/method word-search table). The CA recess count appears as **75** (write-up, /method) and **74** (home, /data). The IL count appears as **42** (write-up, README, /method word-search) and **44** (home, /il, /judges, /api/v1/stats, /data/il-index.json).
- Home page: "164 of 642 clear findings". But /api/v1/stats gives clearFindings 344 (CA) + 137 (IL) = 481. I could not find where 642 comes from.
- /method: "Tested on 100 hidden passages". bench.json shows 89 of the 100 were scored (11 were skipped).

## 4. What I did not believe, or could not check

- **"154 with a clear match (California 112, Illinois 42). Counts: `public-data/live/index.json` and `public-data/live/states/il/index.json`"** (write-up and README). I fetched the site's own copies, /data/index.json and /data/il-index.json, both dated 2026-11-26. They say `handbooksWithConflict: 101` (CA) and `44` (IL), so **145**. /api/v1/stats, /judges ("California 101 · Illinois 44 From index.json"), /data and the home page all say 145. The write-up cites the exact files that contradict it. The arithmetic inside the write-up is right (75 + 44 − 7 = 112; 112 + 42 = 154), but the inputs do not match the live data. This is the biggest problem in the entry.
- **"flags the old ... §44807.5 citation in 14 of 1,308 scanned handbooks"** (write-up). Elsewhere California has 1,294 handbooks read. /repealed says "Out of 1,308 California handbooks we read", which still does not match 1,294. The write-up's IL figure is "0 of 376", but Illinois has 388 read.
- **"8 state the former rule, covering 34 schools"** (write-up) against **"14 California handbooks, used by 34 schools"** (/repealed). The write-up gives the 34 schools to the 8; the site gives them to all 14. The site's headline "still print a recess rule the state repealed" also includes two Woodville **2019-20** handbooks and one Sequoia **2022-23** handbook. Those are school years before the Jan 1, 2024 repeal, so they are not "still printing" anything. The page does disclose that only "11 are handbooks for a school year that began after the repeal", but the headline is stronger than the evidence. "14 handbooks" also counts language and year editions of the same district separately (3 Compton files, 2 Hope files).
- **Capri quote, checked myself.** I downloaded https://www.campbellusd.org/docs/parent-handbook/pdf. It is titled "2026-27 Parent/Guardian Handbook" and has 85 pages. Page 31 contains, word for word: "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student's physical needs are met." **Confirmed.** Note that the PDF is generated on request (dompdf, creation date Nov 27, 2026), so the "page 31" may move.
- **Compton quote, checked myself.** I downloaded the 2024-25 English handbook (122 pages). Page 57 reads "Recess Restrictions [EC § 44807.5] A teacher may restrict for disciplinary purposes the time a student under his or her supervision is allowed for recess." **Confirmed** word for word.
- **Wilson intervals.** I recomputed 20/21, 18/20, 6/6, 22/22, 21/22 and 10/10. All match the stated intervals to one decimal. **Confirmed.**
- **Precision framing.** In bench.json, clear calls whose key label is "unclear" are left out of precision. For the Codex key on the frozen set there were 23 clear calls: 18 conflict, 2 not, 3 unclear. 18/20 = 90% is reported, but only 18 of 23 clear calls were confirmed conflicts (78%). The person's set has the same pattern: 7 clear calls, 6 confirmed, 1 "unclear". So the "100%" is really 6 of 7 confirmed. The gate passes at exactly 90.0% on one key, a knife edge.
- **"Plain AI ... flagged 6/10 clean handbooks" vs "0 of 10"** (home page). On the /method passage-level test, plain AI got 14/18 and 16/20 against By the Book's 18/20 and 20/21. That is a much smaller gap than the handbook-level headline suggests.
- **AAP 2026 policy quote.** The publications.aap.org link returned 403 to me, so I could not check it.
- **Ed Code § 49056 text.** leginfo returned a bot challenge, so I could not compare the site's quoted law text against the official page.
- **"Two separate checkers must agree before this is shown"** (/story). There is nothing on the site I could use to verify this, and I was not allowed to read code.
- **The live checker** (/check). I did not run it. The write-up itself says the gallery image is "a stubbed local reply and illustrative passage counts", which makes me less sure the live path works.
- **"These endpoints are not yet deployed on the current production site"**. A judge using the production link cannot try the API or the MCP tools.

## 5. The changes that would raise my score most

1. **Make every number agree with the live data** (145 / 101 / 44, or regenerate the data so it really is 154). Fix the per-law counts (74/75, 35/37/44, 42/44), the 1,308 vs 1,294 mismatch, the 376 vs 388 mismatch and the 642 figure. Add one line saying which date and file wins. **+5** (Technical execution +3, Presentation +2).
2. **Record a 2–3 minute video** that follows the Capri case end to end, including opening the real PDF to page 31. **+5** (Presentation).
3. **Cut the hedging and lead with one clean claim and one clean comparison.** Example: "0 of 10 clean handbooks wrongly flagged vs 6 of 10 for a plain chatbot." Delete "does not show that the simple method is uniformly worse" and explain "by construction". **+3** (Presentation).
4. **Report precision with unclear labels counted** (for example 18/23) next to the current figure, and show at least one human-labeled hidden set larger than 6 clear calls. **+3** (Technical execution).
5. **Show impact evidence**: one parent, teacher or district that read a result and responded, or a sent notice. Also drop the pre-2024 handbooks from the "still printing" headline. **+3** (Impact).

## 6. What the video must show

- The home page number, matching the write-up number exactly.
- Capri Elementary: the quote, then a click to the real Campbell Union PDF scrolled to page 31, then the § 49056 law page side by side.
- A live run of /check on a handbook the site has not seen before, with no stubs and real timing, including a clean result.
- The plain-chatbot comparison: one clean handbook the chatbot wrongly flags and By the Book does not.
- One repealed-law example from a current (2026-27) handbook, such as the Compton 2026-27 file.
- 10 seconds on the limits: "a flag, not a legal finding".

## 7. Skeptic notes

- I read no code, only the write-up, the README, the live preview pages and JSON, and two downloaded handbooks.
- The quotes are real. The two I checked were exact, and that is the project's strongest asset. The weakness is bookkeeping: at least three different sets of counts are in circulation, and the write-up's headline cites files that disagree with it.
- The disclosure is unusually honest (not blind keys, small samples, stubbed images). But so much hedging makes the write-up hard to read, and some hedges contradict their own data.
- The defiance example (Dixon Montessori, page 16, "home suspension for defiance of authority") looks like a fair match for a K–8 school. The plain summary "may not suspend a student in kindergarten through grade 12" leaves out the July 1, 2029 end date for grades 6–12 that the README gets right, though the full law text is shown below it on the page.
