# Mock judges, round 3 (Dec 1, 2026)

The set-up matches [round 2](MOCK-JUDGE-2.md): six fresh AI judges who had never seen the project, three per event.
- **Judge A** skims for 3 minutes and never opens the site.
- **Judge B** is an engineer: the site at 375px and at desktop, plus the code for about 10 minutes.
- **Judge C** is a skeptic hunting for overclaiming, with no code.

**What changed from round 2**
- **The site:** production https://getbythebook.vercel.app = main a4dccc43e (four states, 2,085 read · 120), not a
  preview.
- **The write-ups:** README.md and `docs/DEVPOST-{arbiter,genhacks}.md` as on next e40e5c499. That is Tab 6's
  feat/quality-3-codex, already merged.
- **The gallery:** judges also saw the 7 gallery pictures in `docs/gallery/devpost/` with their captions.
- **The code:** Judge B read a clean copy of next without the mock-judge and audit files.
- **Hours:** each judge also guessed the hours each fix takes, so the fixes below are ranked by points per hour.
- **Still no video.**
- **The brief:** [mock-judge/round-3/BRIEF.md](mock-judge/round-3/BRIEF.md). The raw verdicts are in
  `mock-judge/round-3/{arbiter,genhacks}-{A,B,C}.md`.
- **Checking the complaints:** I checked the main ones against the files myself. They are rows in
  [TRUTH-AUDIT-3.md](TRUTH-AUDIT-3.md).

## 1. Scores beside round 2

### Arbiter Hacks V1, General track

| Line (max) | A | B | C | Round 3 | Round 2 | Change |
|---|---:|---:|---:|---:|---:|---:|
| Technical execution (35) | 26 | 30 | 27 | 27.7 | 28.3 | −0.6 |
| Innovation & originality (25) | 19 | 20 | 19 | 19.3 | 18.7 | +0.6 |
| Completeness & polish (25) | 16 | 20 | 18 | 18.0 | 18.3 | −0.3 |
| Presentation & demo clarity (15) | 7 | 10 | 9 | 8.7 | 8.3 | +0.4 |
| **Total (100)** | **68** | **80** | **73** | **73.7** | **73.7** | **0** |

### GenHacks (AI track)

| Line (max) | A | B | C | Round 3 | Round 2 | Change |
|---|---:|---:|---:|---:|---:|---:|
| Impact (25) | 19 | 18 | 19 | 18.7 | 17.7 | +1.0 |
| Technical execution (25) | 18 | 22 | 19 | 19.7 | 20.3 | −0.6 |
| Creativity (25) | 19 | 20 | 20 | 19.7 | 18.0 | +1.7 |
| Presentation (25) | 12 | 14 | 13 | 13.0 | 12.0 | +1.0 |
| **Total (100)** | **68** | **74** | **71** | **71.0** | **68.0** | **+3.0** |

**What went up**
- **Advocate quote:** the Illinois advocate quote (Impact). All six judges mention it.
- **More states:** four states and the repealed-law finder.
- **The /judges page:** Arbiter B called it "a great 60-second page", and Arbiter C called it "excellent".
- **Proof held up:** Arbiter C and GenHacks C opened the Campbell Union PDF and found the Capri sentence word for word
  on page 31. GenHacks C opened 2 of the 24 archive copies the site lists (Jan 2021, Jul 2025), and both have the sentence.
- **Engineering:** both B judges again found the code matches the claims (SSRF guard, budget guard, Z3 cross-check, One exception: GenHacks B found the README's "it does not give a verdict" is false. The AI returns a first verdict, and code uses it to drop or downgrade passages, while code makes the final decision (TRUTH-AUDIT-3 W22).
  about 51k lines in 6 days).

**What held the scores down**
1. **The number changes from place to place.** All six judges raised it.
   - The gallery shows 106 / 1,682 / two states. The write-up and site say 120 / 2,085 / four.
   - /how-we-check says 402 while the write-up says 382. Both are right: the write-up labels 382 as California + Illinois,
     but /how-we-check gives 402 (four states) next to a census card that covers only California and Illinois. The
     fix belongs on /how-we-check.
   - /mn says both "maybes" and "clear match".
   - The units keep changing: "findings", "families", "rows", "handbooks".
   - Nobody remembered one headline number for sure: "106? 120? 76? 59?" (GenHacks A).
2. **The gallery doesn't match the write-up.**
   - Its README is titled "Arbiter gallery".
   - The GenHacks write-up describes timeline, Illinois, map and Spanish pictures that don't exist.
   - It leaves `*Image: …*` placeholders.
   - Picture 04 shows a filler phrase ("These include, but are not limited to, the following:") as the example finding.
3. **No video.** It is the single biggest Presentation item again.
4. **Every hidden-set accuracy key is an AI.** The only person's labels (practice set, 6/6) are mislabelled "AI-reader practice" in the write-ups. No recall is given.
5. **The repo link returns 404** (the repo is private). Arbiter C couldn't open any `docs/…` path the write-up cites.

**What all six remembered after one minute:** the Capri sentence on page 31 beside § 49056. Two also remembered the
advocate quote and one the archive timeline (all six mention the timeline somewhere). Nobody remembered a headline number with confidence.

**Corrections to the raw verdicts (checked by me and the codex review):**
- Arbiter C's "panel shows up twice" on the Capri page is two different findings (pages 22 and 31), each with one panel. Mobile and desktop markup alternate, so it is not a duplicate.
- GenHacks C's error from `/api/v1/school/<id>` used the wrong route. The documented route is `/api/v1/schools/{id}`, and it returns 200 for Capri on production.
- Arbiter B's "the /judges demo makes a paid call every time" is wrong. That link opens a published example, and `app/api/check/route.ts` returns the saved result before any engine call or rate-limit slot.

AI judges are a stand-in. Compare rounds and the gaps between judges, not the totals. Round 3 judges also saw the
gallery, which round 2 did not have. The gallery cost points this time, which is part of why Arbiter stayed flat.

## 2. Top 5 fixes per event, ranked by points gained per hour

Points are the judges' own estimates, averaged over the judges who named the fix. Hours are their guesses, checked
against what the fix really involves. The repo row includes the real history scrub (remote refs, retested branches), not just the visibility switch (TRUTH-AUDIT-3 rows in brackets).

### Arbiter Hacks

| # | Fix | Points | Hours | Points/hour | Owner |
|---|---|---:|---:|---:|---|
| 1 | **Make the repo public**, but only after the history actually on GitHub is scrubbed of the personal email and the old contact-data blobs (the no-reply rewrite in `docs/REPO-CHECK.md` was a local rehearsal) and a secrets scan. The census key is outside git. Without it, every `docs/` link 404s, and Arbiter screens out entries without a public repo. [W20] | +3, and required (Arbiter screens out entries without a public repo) | 1–3 (history scrub + check) + 0.25 (switch) | — | Vedhanth + planner |
| 2 | **Name the person's key and give recall.** "Labels by Vedhanth (a person): 6 of 6, 6 of 7 counting unclear", not "AI-reader practice". Add recall by rule and key (`bench.json`, `states/il/bench.json`, `bench-defiance-suspension.json`). Recess and defiance differ a lot: defiance clear recall is 8/19 and 8/23. [W3, #15] | +3 | 1 | 3 | Tab 6 + claude-b |
| 3 | **Cut the write-up in half, one unit (handbooks), one headline.** Hedges go in one "Limits" box; Wilson intervals and key details on /method. [W4, W8, W11] | +2.5 | 1 | 2.5 | Tab 6 |
| 4 | **Make every number agree:** retake gallery 01 (120 / 2,085); /how-we-check: label the 402 (four states) apart from the CA/IL census card; "6 post-repeal handbook files print the old rule (2 older copies too; 6 more only cite it)", or deduplicate first; MN/OK clear-or-maybe (ui-5); MN/OK in /api/v1/stats; "API not deployed" removed. [W21, #16, #1, #9, #11, W7] | +4 | 2 | 2 | Tab 6 + claude-b + lead |
| 5 | **Replace gallery 04** with a family built on a real rule sentence, and filter boilerplate families. [W19] | +2 | 1.5 | 1.3 | Tab 6 + lead |
| — | The video. Lower points per hour (+3.5 for 3–6 hours), but Arbiter judges usually score from it and organizers screen out entries without one, so it is required, not optional. | +3.5 | 4 | 0.9 | Vedhanth + planner |

### GenHacks

| # | Fix | Points | Hours | Points/hour | Owner |
|---|---|---:|---:|---:|---|
| 1 | **Make the repo public** (same history scrub first), then put the repo URL on the Devpost entry and check it while signed out. GenHacks requires a link to the code. [W20] | required | 1–3 (history scrub + check) + 0.25 (switch) | — | Vedhanth + planner |
| 2 | **Gallery = write-up:** retake from today's production, title it for GenHacks, add the archive-timeline picture the write-up describes, delete the `*Image:*` placeholders and the captions for pictures that don't exist, and use a real /check run instead of the synthetic stream. [W13, W14, W21] | +3.5 | 1.5 | 2.3 | Tab 6 (+ claude-b for the real check shot) |
| 3 | **One headline, write-up cut to a page:** "120 handbooks in four states", the Capri sentence and the law first. Benchmark detail in one "How I know it's right" box. Replace "by construction" with the plain reason: the 10 handbooks with a known sentence were picked because By the Book had already found it, so its 10/10 is not a recall test. Drop "not uniformly worse". [W4, W11] | +3.5 | 1.5 | 2.3 | Tab 6 |
| 4 | **Fix what a skeptic finds in 10 minutes:** 402 vs 382, person vs "AI-reader practice", defiance 10/10 vs 8/8 (gate not passed), "API not deployed", 1,308 next to 1,294 with no line explaining it, "8 … covering 34 schools" (30). [W1, W3, W6, W7, W10, #16] | +2 | 1 | 2 | Tab 6 |
| 1b | **Record the video.** Also required: GenHacks needs a YouTube or Vimeo video of 3 minutes or less with embedding on. It is worth about +5.5 for 4.5 hours. | required | 4.5 | — | Vedhanth + planner |
| 5 | **Small person-labelled spot check + say what the logic layer does.** 30–40 hidden passages labelled by Vedhanth or an advocate, reported beside the AI keys. Name the Z3 check and the no-AI `logic.ts verify` replay in the write-up. | +3 | 3 | 1 | lead + Vedhanth |
| — | One real-world outcome (a district reply or an advocate using it): +2 to +3, but the hours depend on waiting, so it is not ranked. | +2.5 | ? | — | Vedhanth |

For GenHacks rows 2–4, some judges bundled their estimate (Judge C's +4 included the headline change; Judge B's +5 included the video). I split those into planning estimates per fix, so read rows 2–4 as about +7 to +9 together, not three exact numbers.

Fixes 2–4 for both events are mostly the same text and picture edits. Done once by Tab 6 after "ui-5 live", they
move both events.

## 3. What the video must show (round 3, the same core as round 2)

1. In the first 10 seconds: the live site and the headline (120 handbooks, four states).
2. The Capri sentence → open the Campbell Union PDF at page 31 → § 49056 beside it.
3. The archive timeline: 24 copies, before and after July 1, 2024.
4. A **live** /check run on a handbook the site has not seen, start to finish, with no stub. This makes a paid call: take
   the PAID-API LOCK and set a budget first (`docs/SETUP.md`).
5. Ten seconds on how it decides: "AI fills a form, code decides". Then, as a separate thing: "a separate logic check (TypeScript and Z3) can be replayed with no AI from saved facts". Don't imply it replays the verdict just shown (`docs/LOGIC.md`).
6. One plain comparison: a handbook the plain chatbot (given the law) flags and By the Book does not. Say how the 10 were picked: handbooks where By the Book had no recess finding, so its 0 of 10 was expected. The point is that the chatbot flags 6 of them, and some of its flags were outside the rule or inconclusive (`docs/BASELINE.md` §4b, the with-law round; §3 is the round without the law). Pick an example inside the punishment rule's scope, and add the statistic to `docs/SOURCES.md` before recording. Don't present it as an independent false-positive rate.
7. A few seconds each of Illinois, Minnesota or Oklahoma, and Spanish. End with the note a parent can send. **2:00 to 2:30** (Arbiter requires 2–3 minutes,
   GenHacks at most 3), in his own voice. The numbers said must match the screen and the write-up.
8. Before recording, put every on-screen claim in `docs/SOURCES.md`: the 120 headline and its index files, the Capri
   quote and PDF link, the archive copies, and the chatbot comparison.

## 4. What I did not do

- I changed no site, data or write-up file. I wrote only this file, TRUTH-AUDIT-3.md and `docs/mock-judge/round-3/**`.
- No judge submitted /check (no paid call).
- I did not contact or look up any real judge.
- I did not make the repo public. That is Vedhanth's call.
