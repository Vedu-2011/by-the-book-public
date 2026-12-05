# Mock judges, round 1 (Nov 28, 2026)

Six fresh AI judges, three per event. Each was given only what a real judge gets: the event's Devpost write-up
(`docs/DEVPOST-arbiter.md` and `docs/DEVPOST-genhacks.md` from branch `docs/devpost-v2-codex` at 38efaea2), the 10 gallery
images, `docs/VIDEO-SCRIPT.md` (no video exists yet), the README, and the live site https://getbythebook.vercel.app.
- **Judge A** skims for 3 minutes and never opens the app.
- **Judge B** is an engineer: the site at 375px in a browser, and the repo for 10 minutes. The repo is private, so B read the
  local copy of `next` (f0c85df7).
- **Judge C** is a skeptic hunting for overclaiming. C was not allowed to read the code.

Raw verdicts: `docs/mock-judge/{arbiter,genhacks}-{A,B,C}.md`. Rubrics: `docs/mock-judge/RUBRICS.md`.
I checked every complaint against the repo, the live site and the handoffs (section 3).

## 1. Scores: Arbiter Hacks V1, General track

| Line (max) | A (skim) | B (engineer) | C (skeptic) | Average |
|---|---:|---:|---:|---:|
| Technical execution (35) | 27 | 26 | 26 | 26.3 |
| Innovation & originality (25) | 19 | 18 | 19 | 18.7 |
| Completeness & polish (25) | 16 | 15 | 15 | 15.3 |
| Presentation & demo clarity (15) | 8 | 7 | 6 | 7.0 |
| **Total (100)** | **70** | **66** | **66** | **67.3** |

## 2. Scores: GenHacks (AI track)

| Line (max) | A (skim) | B (engineer) | C (skeptic) | Average |
|---|---:|---:|---:|---:|
| Impact (25) | 18 | 18 | 17 | 17.7 |
| Technical execution (25) | 19 | 19 | 17 | 18.3 |
| Creativity (25) | 18 | 18 | 19 | 18.3 |
| Presentation (25) | 13 | 13 | 10 | 12.0 |
| **Total (100)** | **68** | **68** | **63** | **66.3** |

**What all six remembered after one minute:** "1,795 handbooks read, 156 appear to conflict", the Capri (Campbell Union)
recess sentence on page 31 next to Ed Code § 49056, and the 24 Internet Archive copies from before and after the law.
**What all six marked down:** "TO ADD" in the top block, no video, and the jargon ("planner key", "blind Codex key").
B and C also hit the dead /judges link and the 404 repo.
**What held up:** both B judges and both C judges downloaded the Campbell Union PDF themselves. The quote is word for word
on page 31 of 85. All headline numbers agree across the write-up, images, video script, README and live site
(1,381 + 414 = 1,795; 76 + 45 − 7 = 114; 114 + 42 = 156). Judge B (GenHacks) ran the tests: 798 pass.

## 3. Every complaint, checked

| Complaint | Judges | Verdict | Evidence |
|---|---|---|---|
| /judges ("Try it in 60 seconds") is a 404 | B, C ×2 | **Real** | `curl` gives 404 on prod. The route exists only on `feat/judge-60s` (ae913ace) and `feat/es-judge-merge`, and was never merged into `next` or `main`. |
| GitHub repo is 404 for the public | B, C ×2 | **Real** | `gh repo view` says visibility PRIVATE. Both events require a public repo. |
| Defiance (45 CA handbooks, 38 only from it) has no accuracy test | C ×2, B | **Judge missed it, but the public evidence is wrong** | It passed on Nov 27: bench/defiance2, 11/12 clear right on both blind AI keys (handoff 2026-11-27-1555). But `public-data/live/bench-defiance-suspension.json` still says `passed:false, "0 of 2 AI answer keys labelled"`, /method shows no defiance test, and the README says "no published precision benchmark". It should be in that file, on /method and in the write-up. |
| "two independent answer keys" | C ×2, A | **Real** | Both keys are AI. The planner key has 42 labels "relabelled … not blind" (`bench.json` keys). The wording is on /method, gallery 08 and /story. |
| "Spent so far: $2.77" for "the whole project" | C (GenHacks) | **Real, and it's an understatement** | /method uses the California `index.json` `aiSpendUsd` (2.766) only. It leaves out Illinois (0.097) and the benchmark/baseline runs on the BOARD ledger (e.g. baseline $0.54). |
| "13 changed pages … both languages at phone and projector widths … 26/26 loads" | C (Arbiter) | **Real (wording)** | 13 × 2 × 2 = 52. The sentence needs to say what the 26 are. In the Arbiter write-up and the README. |
| Write-up says `baseline.json` "is not yet present" | B (GenHacks) | **Real (stale)** | It's on `next` (generated Nov 28, 08:31 UTC). |
| Relative links (`../public-data/...`, `BUILD-LOG.md`, `AUDIT-1.md`, `DEVPOST-*.md`) break on Devpost | all B, C | **Real** | These are repo-relative paths. Devpost has no repo context. |
| Notes-to-self left in ("Recheck the live event page…", "I will not fill either slot…", "the project is not about waste", rubric recital) | A, B, C | **Real** | Arbiter + GenHacks write-ups. |
| "Open the accuracy page": /accuracy is 404 | B ×2 | **Real** | The accuracy test is a section of /method. |
| Illinois accuracy (22/22, 21/22) missing from write-up | C ×2 | **Real** | The write-up gives only the file path. The numbers are on /method and in gallery 08. |
| 42 relabelled "of 150" vs 100 hidden + 41 practice = 141 | C ×2 | **Judge missed it, but unexplained** | 150 = 100 hidden + 50 practice. A person labelled 41 of the 50 practice passages, and 28 of those were decided (`bench.json` split/keys). Say this in one line. |
| Parkside Middle (grades 5–8) shown as "Clear match" under a K–5 law | C ×2 | **Partly real** | The card scope is K–5 (`engine/cards/il-recess.json`), and grade 5 overlaps, so the code is right. The school page never says "this law covers grade 5 here", so it looks unfair to the school. |
| "proves every quote is in the school's own file" | C ×2 | **Real (overclaim)** | Code checks the quote against the extracted text of the saved copy. That's "checks", not "proves", and it's not the live file. Gallery 10, video shot 8. |
| "Read on Nov 28" next to "Checked again on Nov 27" | B (GenHacks) | **Real (small bug)** | `components/finding-card.tsx:157` falls back to `readAt` (today) when `doc` is missing on /check examples. |
| Searching "Capri" shows Encinitas first | B ×2 | **Real** | `schools.json` has two Capri Elementary schools. The write-up steps don't name the district. |
| Capri (Campbell) labelled "charter school" | B (GenHacks) | **Judge missed it** | It comes from the CDE directory (`charter: true` in `schools.json`). Not hand-checked beyond that. |
| "0 marked fixed" unexplained | A, C | **Real** | It's in the top block with no meaning given. |
| "I started on Nov 25" seems fast | A, C | **Judge couldn't check** | The first commit is f972175f, 2026-11-25, with 444 commits on `next`. That's provable once the repo is public. BUILD-LOG link is broken (relative). |
| AAP link gives 403 | B, C | **Not a fault** | Cloudflare bot block. Fine for people. Still worth moving it below the hook. |
| 24 saved copies are really 22 distinct dates | C (Arbiter) | **Judge is right, not an error** | 24 copies is true. Two pairs are same-day captures. |
| /data is California only | B (Arbiter) | **Real** | Illinois downloads aren't listed there. |
| "Only code can publish a clear match" sounds stronger than it is | A, B (Arbiter) | **Partly real** | Code sets the level, but AI `no_conflict` drops a passage (`engine/decide`). Say "AI can only rule a passage out; only code can mark it a match." |

## 4. The 12 fixes, ranked by points gained per hour

Anything a skeptic could call false or inflated is at the top. Points are the judges' own estimates, averaged and rounded.

| # | Fix | Lane | Hours | Points (avg) | Pts/hr |
|---|---|---|---:|---:|---:|
| **Could be called false or inflated** |||||
| 1 | **Make the repo public** (Vedhanth's OK first; secret scan before). Both events require it, so a private repo could get the entry disqualified. | lead (`gh repo edit --visibility public`) | 0.25 | +4 (+DQ risk) | 16 |
| 2 | **Fix the /judges 404:** the route reached `next` at 262de50f while this report was being written. It is still 404 on the live site until next → main ("merge" from Vedhanth). Until then, point write-up links to /story. | lead (merge to main) | 0.25 | +4 | 16 |
| 3 | **Publish the defiance test:** write the bench/defiance2 result (11/12 on both blind AI keys) into `public-data/live/bench-defiance-suspension.json`, show it on /method, and add one line to the README and write-ups. Today the public file says "not passed". | lead (bench file) + claude-b (/method) + codex (text) | 1 | +3 | 3 |
| 4 | **Exact wording fixes:** "two independent answer keys" → "two AI answer keys (one fully blind) plus a person's labels". "Proves every quote" → "checks every quote against the saved copy's text". "26/26 loads" → say what the 26 are. "Only code can publish" → "AI can only rule a passage out; only code marks a match". Places: /method, /story, gallery 08 + 10 captions, video script, both write-ups, README. | claude-b (site + gallery) + codex (write-ups, README) | 0.75 | +2 | 2.7 |
| 5 | **True AI cost:** /method's "whole project $2.77" covers only the California read. Show the full ledger total (CA + IL + benchmarks + baseline), or label it "California read". | lead (number) + claude-b (label) | 0.5 | +1 | 2 |
| 6 | **Grade note on school pages:** when a school's grades only partly overlap a law (Parkside 5–8 vs K–5), show "This law covers grades K–5; this school has grade 5." | claude-b | 0.75 | +1 | 1.3 |
| **Presentation and completeness** |||||
| 7 | **Clean both write-ups:** remove every "TO ADD", note-to-self and rubric recital; turn repo-relative links into full GitHub links (after #1) or live /data URLs; add the baseline result (it exists now) and the Illinois 22/22, 21/22. | codex | 1 | +5 | 5 |
| 8 | **Record and embed the video.** The first 60 seconds of the script was the part every judge said they'd retell. | Vedhanth + planner | 3 | +7 | 2.3 |
| 9 | **Reorder the top of the write-ups:** Capri sentence + archive timeline first, AAP one line below. Explain "0 marked fixed" or drop it. Add one line on "what a parent does next". Explain 150 = 100 hidden + 50 practice (41 labelled by a person). Cut repeated disclaimers to one "What this can't do" block. | codex | 1 | +3 | 3 |
| 10 | **Name the district in the walkthrough** ("Capri Elementary, Campbell Union") and show the district in search results, so Encinitas isn't the first hit. | codex (text) + claude-b (search) | 0.5 | +1 | 2 |
| 11 | **/accuracy redirect** to /method#accuracy, plus Illinois downloads on /data. | claude-b | 0.5 | +0.5 | 1 |
| 12 | **"Read on" date bug** on /check examples (`components/finding-card.tsx:157`: use the stored read date, not today). | claude-b | 0.25 | +0.25 | 1 |

By pure points per hour the order is 1, 2, 7, 3, 9, 4, 8, 5, 10, 6, 11, 12. The table keeps 3–6 above 7 because a
skeptic can call them untrue, and that hurts more than polish.

## 5. What I did not do
- I did not open the AAP page (403 to scripts), re-run any benchmark, or re-check the Capri "charter" flag beyond the
  state directory.
- I changed nothing outside `docs/MOCK-JUDGE-1.md` and `docs/mock-judge/**`.
- AI judges are a stand-in. Real scores could be higher or lower. Use the gaps between the judges, not the totals.
