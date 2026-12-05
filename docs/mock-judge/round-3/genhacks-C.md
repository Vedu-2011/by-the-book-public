# GenHacks (AI track) — Judge C (skeptic) — By the Book

Looked at: DEVPOST-genhacks.md, README.md, all 7 gallery PNGs and their captions, and the live site (/, /judges, /story, /method, /how-we-check, /es, /il, /mn, /ok, /repealed, /check, /school/43693936046536, /api/v1/stats, /api/v1/laws, /data/bench.json, /data/saved-copies.json). I also downloaded the Campbell Union handbook PDF and two Wayback copies. I did not read the code and did not submit the check form.

## 1. Scores

| Line | Points | Why |
|---|---:|---|
| Impact | 19 / 25 | It's a real problem with real public data, and an Illinois advocate gave a named quote. But the output is "appears to conflict" flags across 2,085 handbooks. 14 of the 120 are self-described maybes. Nobody has checked whether a school, family or official has acted on a finding. |
| Technical execution | 19 / 25 | Real pipeline, real PDFs, and the hero quote checks out. The evidence is unusually transparent. But the main accuracy numbers are scored against answer keys written by other AIs. The site's own census shows 99 of 481 clear findings weren't confirmed by both AI readers. On hidden passages, plain AI given the law is close behind (20/24 vs 18/20 on the Codex key). |
| Creativity | 20 / 25 | The Wayback "sentence was there before and after the law" timeline, the repealed-law finder and the Z3 cross-check are fresh ideas. Most AI-track entries are just a chatbot over documents, and this isn't. |
| Presentation | 13 / 25 | No video. The gallery doesn't match the write-up: the captions call it the "Arbiter gallery", and the images show 106 / 1,682 / two states where the write-up says 120 / 2,085 / four. The write-up describes images that aren't there (timeline, Spanish, map, Illinois). The page is a wall of hedged numbers. |
| **Total** | **71 / 100** | |

## 2. What I remembered after one minute

A California district handbook (Campbell Union, page 31) still says "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…". The state took that power away. The Internet Archive shows the sentence in all 24 saved copies, from 2021 to 2026. That story is strong. The headline number, 106 or 120, did not stick, because the write-up, gallery and site disagree on it.

## 3. What confused me

- **Headline number changes from place to place.**
  - Write-up and live home page: "120 school handbooks print a rule that appears to conflict with state law."
  - Gallery image 01: "106 school handbooks… We read 1,682 handbooks from California and Illinois."
  - /api/v1/stats: lists only CA and IL (76 + 30 = 106).
  - The live home page headline counts the 14 MN/OK "maybes" as conflicts. The rules table marks MN/OK status "On", and /mn says "9 handbooks with a **clear match**" in the same breath as "treat these as maybes."
- **"Headline… 402 today" vs "382 of 481" on the same page** (/how-we-check, live). The top says "The headline counts only findings both AI readers confirmed… 402 today." The census card below says "Both AI readers agree with the engine on 382 of 481 clear findings." Gallery image 05 says 382. The API's clearFindings also sum to 382 (293 + 89). So 402 is a stale or wrong number on a page whose whole job is self-honesty.
- **Who made the "practice" key?** The write-up and README call the 6/6 result the "AI-reader practice set". README also says "the AI practice reader labeled 41 of 50 items". The live bench.json and /method say the opposite: key id `human`, `"kind": "person"`, `"labeler": "Vedhanth"`, and "a person labelled the 41 practice passages." The README's own one-liner reads `b.scores["practice-ai"]`. Live /data/bench.json has only `human`, `planner` and `codex`, so that command would fail on the published file.
- **Defiance numbers.** README: "both blind AI keys scored 10/10 clear calls… on 94 and 96 decided passages." Live /method: "By the Book: 8 of 8 clear calls" on 94 and 96 decided. The passage counts match but the clear counts don't.
- **"Not yet deployed" is false.** The write-up says the JSON API and MCP tools "are not yet deployed on the current production site." On production, /api/v1/stats, /api/v1/laws and /api/v1/schools?q=capri all return JSON. /api/mcp answers as an MCP endpoint (406, "must accept text/event-stream"). /api/v1/school/<id> returns an error page. This is underclaiming, but it shows the write-up wasn't checked against production.
- **Handbook denominator.** "14 of 1,308 scanned handbooks" (write-up, /repealed) vs "1,294 handbooks read" (California everywhere else).
- **"Quotes found word for word 12 of 12"** (home page) vs "12 of its 12 quotes were on the page it named" (/method). Those are different claims.
- **"By the Book also found 10/10 by construction"** (write-up). This is honest, and it means the 10 known cases came from By the Book's own findings. The home-page "plain chatbot vs By the Book" table drops that caveat and shows 10 of 10 vs 10 of 10 as if it were a fair race.
- **Gallery captions.** The write-up talks about "The timeline of saved copies", "An Illinois result", "Current state coverage" (map) and "The Spanish image". None of those images are in the gallery folder.

## 4. What I did not believe, or could not check

- **"The Campbell Union 2026–27 Parent/Guardian Handbook… page 31" — VERIFIED.** I downloaded campbellusd.org/docs/parent-handbook/pdf: 85 pages, page 1 titled "2026-27 Parent/Guardian Handbook". Page 31 has the exact sentence.
- **"24 saved copies… sentence in every copy" — partly verified.** I checked the 2021-01-22 and 2025-07-10 Wayback copies, and both contain the sentence. Note the timeline tracks the HTML page /docs/parent-handbook/, not the PDF. Its finding id ends in `:p20`, while the result says page 31.
- **Law text.** leginfo returned a Cloudflare challenge / 403, so I couldn't read § 49056 directly. Secondary sources (CSBA, CDE SB 291 letter, Lozano Smith) confirm SB 291 added "shall not be denied recess" except for an immediate safety threat, from 2024–25, later limited to K–6. That matches the site. One skeptic point remains: the handbook says *restrict the time*, the law says *deny*. Whether trimming recess counts as denying it is an interpretation. The site states it as fact ("Here, 'restrict' means cutting the time a student gets for recess"). It's a fair reading, but it should be flagged as the project's reading.
- **"95.2% / 90% precision" — checked against bench.json, and the numbers match.** But both "hidden" keys were made by AI: Claude, with 42 rows relabelled after seeing results, and Codex. The only human key, Vedhanth's, agrees with the planner AI on 32 of 41 (78%). The site's own census found 99 of 481 (21%) clear findings not confirmed by both AI readers. "Benchmark-supported" therefore means "agreed with two other LLMs". It doesn't mean checked by a lawyer or a person. Recall is roughly 0.71 on the planner key and isn't in the headline. The write-up does say precision isn't recall.
- **"Two separate checkers must agree before this is shown" (/story).** The checkers are plain code and Z3, working on the same AI-extracted facts. That proves the logic is consistent. It doesn't prove the AI read the facts right. "746 of 746" agreement mostly checks that two implementations of one spec match.
- **AAP 2026 policy quote:** publications.aap.org returned 403, so I couldn't check it.
- **Cassie Creswell quote "with her permission":** I can't verify this. It's plausible, and I'd want a link or screenshot.
- **Cost "$0.0017 vs $0.016 per handbook" (home)** vs "<$0.01 vs $0.02" (/method). These are consistent but rounded differently. Total AI spend of $3.05 is believable.

## 5. Changes that would raise my score most

1. **Record the 2-minute video**, built around the Capri sentence and the Wayback timeline (+5 Presentation, about 4–6 h).
2. **One headline everywhere.** Either 106 confirmed with 14 maybes shown separately, or 120 with "incl. 14 maybes" in the headline itself. Rebuild the gallery from today's production with GenHacks captions, and add the timeline, map and Spanish images the write-up promises (+3 Presentation, +1 Technical, about 2 h).
3. **Get a small human or expert answer key on the hidden set.** For example, have Vedhanth or an advocate like IFPS label 40 hidden passages, then report precision against people, not only LLMs. Put the 382/481 census number next to the 95% claim (+3 Technical, +1 Impact, about 3–4 h).
4. **Fix the self-contradictions a skeptic finds in 10 minutes:** 402 vs 382, human vs "AI-reader practice", defiance 10/10 vs 8/8, "API not deployed", 1,308 vs 1,294, and "12 of 12 word for word" vs "on the page" (+2 Technical/Presentation, about 1 h).
5. **One real-world outcome.** Send one finding to a district, or have the advocate use it, and report what happened. Even "district replied" lifts Impact (+2 Impact, a few hours of waiting).

## 6. What the video must show

- The Capri page-31 sentence on the real PDF, next to § 49056, in under 20 seconds.
- The Wayback timeline: the sentence before and after the law took effect.
- The AI-proposes, code-decides step, including one case where code rejected the AI.
- One honest number on screen: "106 confirmed against two AI answer keys; 14 maybes in MN/OK."
- The live checker on a fresh handbook, or a clear note that it's a saved replay.
- "This is not legal advice", and what a family should actually do next.

## 7. Skeptic notes

- The project hedges more honestly than most entries; it has a "What this does not show" section. The problem isn't hidden overclaiming. It's drift between the write-up, gallery, README and live site, and a skeptical judge reads that as carelessness.
- The real weak spot in the evidence: "accuracy" is two LLMs grading a third LLM-plus-code. The one human key is small, from the dev split, and made by the builder.
- The "simple-method comparison" is close to a draw on hidden passages: plain AI with the law gets 20/24 vs By the Book 18/20 (Codex key), and 24/27 vs 21/22 in Illinois. By the Book's real edge is false positives on whole handbooks (0/10 vs 6/10), and that test's positives came "by construction" from By the Book's own findings. Lead with the false-positive edge and the verifiable quote. Don't present it as winning on finding things.
