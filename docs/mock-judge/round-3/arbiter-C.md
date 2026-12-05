# Arbiter Hacks V1 — Judge C (skeptic) — By the Book

Read: DEVPOST-arbiter.md, README.md, gallery (7 PNGs + captions), and the live site on Dec 1, 2026 (/, /judges, /story,
/method, /how-we-check, /es, /il, /mn, /ok, /repealed, /check (read only, not submitted), /api/v1/stats,
/school/43693936046536, /rule/recess-punishment, two /family pages, /data/*.json). I downloaded the Campbell Union
handbook PDF and one Internet Archive copy. No code.

## 1. Scores

| Rubric line | Points | Why |
|---|---:|---|
| Technical Execution (35) | 27 | The core claim holds: the Capri quotes are word for word on PDF pages 31 and 22, the archive copy really has the sentence, and the state totals add up. Points off because every accuracy key is another AI (the one human key is hidden under the wrong name), recall is never reported, and the repo link gives a 404. |
| Innovation & Originality (25) | 19 | Checking handbook wording against state law with the quote, page and law side by side, plus an archive timeline and a repealed-law finder, is new to me. The Z3 "second checker" works from the same AI-extracted facts, so it adds less than it sounds. |
| Completeness & Polish (25) | 18 | The live site is big and works: four states, Spanish, maps, family pages, a working API. But numbers drift between pages and gallery, a panel shows up twice on the main demo page, and Minnesota says both "clear match" and "maybes". |
| Presentation & Demo Clarity (15) | 9 | The /judges page is excellent. The write-up is hard going: lots of hedging, unit changes (families, rows, findings, handbooks), and ten `docs/...` paths a judge can't open. No video. |
| **Total** | **73 / 100** | |

## 2. What I remembered after one minute

- "120 school handbooks print a rule that appears to conflict with state law", with a real quote on a real page and the law next to it.
- The Capri Elementary recess sentence, which really is on page 31 of 85 in the 2026-27 Campbell Union handbook.
- It costs almost nothing (about $3 of AI in total, per /method).

## 3. What confused me

- **The headline sentence in the write-up and README:** "None are marked fixed." I didn't know what "fixed" meant, or why it was in the headline.
- **Units keep changing.** Write-up: "106 handbook families", "382 clear finding rows", "120 findings", "2,085 handbooks read". Home: "120 school handbooks". /method county table: "1,294 handbooks read … Each school is counted once." I couldn't tell whether a "finding" means a handbook, a family, a school or a row.
- **The /how-we-check page:** "The headline counts only findings both AI readers confirmed without seeing the engine's answer: **402** today." Lower on the same page: "Both AI readers agree with the engine on **382** of 481 clear findings." /method also says 402. The write-up and /api/v1/stats (293 + 89) say 382.
- **The /mn page:** "Our accuracy test hasn't passed yet, so treat these as maybes" sits right next to "9 handbooks with a clear match". Are they maybes or clear?
- **Gallery 04 (family page):** the example family is "These include, but are not limited to, the following:" in 303 handbooks in 180 districts. That's boilerplate, not a rule, so it makes the family feature look like noise. The Capri family ("18 handbooks in 6 districts", recess wording) would show it much better.
- **The write-up says "AI-reader practice set 6/6"**, but the site's own /data/bench.json labels that key `"kind": "person"`, `"labeler": "Vedhanth"`, and the gate text says "person's labels". So it's a human key, called an AI one in the write-up.
- **/school/43693936046536:** the whole "How this was checked" panel appears twice in the page text, one copy right after the other.
- **README:** "[the API endpoints] are not yet deployed on the current production site", yet https://getbythebook.vercel.app/api/v1/stats answers with live JSON.

## 4. What I did not believe, or could not check

Checked and TRUE:
- **Capri page 31 quote.** I downloaded https://www.campbellusd.org/docs/parent-handbook/pdf (85 pages, "2026-27 Parent/Guardian Handbook"). Page 31 has "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student's physical needs are met." word for word.
- **Capri page 22 defiance quote.** "B= Defiance of authority R= Conference, counseling, referral to PBIS team for tiered interventions, SST, suspension" is on page 22 word for word. (Fair caveat: §48910 still allows a teacher to suspend a student from class, and the site says so.)
- **Archive timeline.** The Jan 22, 2021 Wayback copy of campbellusd.org/docs/parent-handbook/ (titled "Parent Handbook … 2020–2021") contains the same sentence. Note that the copies are of the HTML handbook page, not the 2026-27 PDF.
- **Totals.** From /data/*.json: 1,294 + 388 + 296 + 107 = 2,085 and 76 + 30 + 9 + 5 = 120. The data dates are Nov 26 (CA, IL) and Nov 28 (MN, OK), so the write-up's single "dated Nov 26" isn't right for MN and OK.
- **Benchmarks.** bench.json matches the write-up: CA 20/21 and 18/20, IL 22/22 and 21/22. I recomputed all the Wilson intervals (77.3–99.2, 69.9–97.2, 78.2–99.2, 72.2–100) and they're correct.

Overclaims or unsupported:
- **"14 handbooks, used by 34 schools, still print a recess rule the state repealed"** (home and /judges). /repealed itself says only "8 of them state the old rule itself. 6 only list its section number." It also says "11 are handbooks for a school year that began after the repeal", so 3 are older. And the 14 count separate files of the same handbook (Compton Unified appears as 2026-27, 2024-25 English and 2024-25 Spanish; Hope Elementary twice). The README is more honest ("8 state the former rule"). The headline should say 8.
- **The "120" headline includes the 14 Minnesota and Oklahoma results that haven't passed accuracy tests**, but /how-we-check says the headline "counts only findings both AI readers confirmed."
- **"Benchmark-supported" / "accuracy gates".** Every hidden-set answer key is an AI (Claude planner and Codex). The planner key had 42 of 150 labels changed after the results were seen. The only human key (41 labels) agrees with the planner key on just 32/41 (bench.json `keyAgreement`). That human key gives clear-match recall of 6/11 (55%), so "clear" misses about half the real conflicts in that set. Recall is in bench.json but nowhere in the write-up.
- **"Two blind AI readers labeled a 550-row census set"** (write-up) doesn't match /how-we-check: 481 clear findings "with three times as many other passages", which is about 1,900 rows. I couldn't reconcile the two.
- **"A Nov 28 QA crawl checked 1,248 pages … Lighthouse 100"**: I couldn't check it. It points to `docs/SITE-QA.md` and `docs/AUDIT-1.md`, and https://github.com/Vedu-2011/by-the-book returns 404 (private or missing). The same goes for `docs/COUNTS.md`, `docs/BASELINE.md` and `npm run reproduce`, none of which a judge can reach.
- **Baseline "plain AI flagged 6/10 clean handbooks; By the Book 0/10"**: 10 handbooks, picked by the builder, recess law only. The write-up says so, but the home page presents it as a headline comparison table.
- **The Cassie Creswell quote**: I couldn't verify it, which is fine. But "looked at some Illinois findings" is vague. Say how many she looked at.
- **California § 49056 text**: leginfo and Justia both blocked my fetch (Cloudflare). The site's /rule page quotes "Commencing with the 2024–25 school year", which fits "Law took effect Jul 1, 2024". I didn't check it against the official page myself.

## 5. The changes that would raise my score most

1. **Make every number match one source (+4, Completeness and Presentation, ~2 h).** Retake gallery 01 (it shows "106" and "1,682", but the live site and write-up say 120 and 2,085). Fix 402 vs 382. Fix the 550 vs 481 census wording. Change "14 handbooks … still print a rule" to "8 handbooks state the old rule (6 more cite it)". Make Minnesota say either "maybe" or "clear", not both.
2. **Make the repo public, or replace every `docs/...` path with a live link on the site (+3, Technical and Presentation, ~1 h).** Right now a judge can't open any of the evidence the write-up cites.
3. **Report the human key and recall honestly (+3, Technical, ~1 h).** Call it a human key, not "AI-reader practice". Add one line: "clear catches about 55–80% of conflicts; possible catches more." Admitting misses earns more trust than precision alone.
4. **Cut the write-up by half (+2, Presentation, ~1.5 h).** Use one unit throughout (handbooks), one headline, and put the hedges in a single "Limits" box. Drop "None are marked fixed" from the headline.
5. **Swap gallery 04 for the Capri recess family and fix the doubled "How this was checked" panel (+1, Polish, ~1 h).**

## 6. What the video must show

- Open the home page and say "120 handbooks" once, with the unit clear.
- Click Capri Elementary, then "Open the school's PDF at page 31", and show the highlighted sentence on the real PDF next to § 49056 on leginfo. This is the money shot.
- Show the archive timeline (24 copies, the sentence in each).
- Show a live check of a handbook that isn't already on the site, end to end, with a real result (not the stub used in the gallery).
- 10 seconds on /how-we-check showing one check that does NOT pass. That buys trust.
- Say plainly that the answer keys are AI and that "clear" misses some conflicts.
- Keep it under 2 minutes, in your own voice.

## 7. Skeptic notes

- The project is mostly honest and over-hedged, not over-hyped. The few real overclaims are on the site's headlines (the repealed-rule "14", the "headline counts only confirmed findings" line), not in the write-up's body.
- The strongest thing in the entry is that its main demo claim survives a stranger downloading the real PDF.
- The weakest is that "accuracy" is graded by AIs against an AI engine, and the one human key that exists is mislabeled and disagrees with the AI key 9 times out of 41.
