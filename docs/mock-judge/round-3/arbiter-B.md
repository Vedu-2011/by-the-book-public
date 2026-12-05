# Arbiter Hacks V1 — Judge B (engineer) — By the Book

## 1. Scores

| Rubric line | Points | Why |
|---|---:|---|
| Technical Execution (35) | 30 | A real pipeline: directory → handbook → page text → search → Haiku reads one passage into fields → TypeScript checks quote, grades, year, override and contact data → clear/possible. Z3 cross-check, SSRF-hardened fetch with DNS pinning, rate limit, budget guard, ~1,000 test cases, CI. Lost points: the "ground truth" is mostly AI answer keys (one not blind), and the sets are small (20–22 clear calls). |
| Innovation & Originality (25) | 20 | Checking public handbooks against state law at scale, with the quote, page picture, law and Internet Archive timeline side by side, is fresh. The repealed-law finder (old § 44807.5 still printed in 14 handbooks) is a smart extra. AI-with-guardrails itself is a known pattern. |
| Completeness & Polish (25) | 20 | Very complete: 4 states, school pages, map, Spanish, method, self-check page, live checker. At 375 px and 1440 px every page I loaded was 200, fast (65–380 ms), no sideways scroll, no console errors. Lost points for numbers that disagree between pages (see section 3). |
| Presentation & Demo Clarity (15) | 10 | The site itself presents well (/judges is a great 60-second page). The write-up is a wall of numbers and hedges; the gallery shows old numbers (106 / 1,682) next to a write-up saying 120 / 2,085. No video yet. |
| **Total** | **80 / 100** | |

## 2. What I remembered after one minute

"A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess" — printed on page 31 of a California handbook, next to a law that says schools may not deny recess. 120 handbooks like that. Every finding has the sentence, page and law.

## 3. What confused me

- **Gallery vs. write-up vs. live site.** Gallery picture 1 says "106 school handbooks" and "We read 1,682 handbooks from California and Illinois". The write-up and live home say "120" and "2,085 … four states". The gallery README explains it was taken Nov 30, but a judge sees two different headlines.
- **382 vs 402.** Write-up: "382 clear finding rows (CA 293, IL 89)". Gallery picture 5 (how-we-check): "382 today". Live /how-we-check now: "both AI readers confirmed … 402 today."
- **Minnesota "clear" vs "maybe".** /mn says "Our accuracy test hasn't passed yet, so treat these as maybes" and then "9 handbooks with a clear match" on the same page. /ok does the same.
- **Dates.** Write-up: "The data snapshots are dated Nov 26, 2026." The MN and OK index files say `dataDate: 2026-11-28` (and /mn says "checked on Nov 28").
- **API deployed or not.** README: "These endpoints are not yet deployed on the current production site." But `https://getbythebook.vercel.app/api/v1/stats` returns JSON on production — and it lists only CA and IL, not MN and OK, so it also disagrees with the 120 headline.
- Write-up: "The seven pictures in `docs/gallery/devpost/`" — a repo path in a Devpost write-up; a judge can't click it.
- /school/43693936046536 calls Capri Elementary a "charter school" in its header. I could not confirm this; if wrong it's a small trust hit on the showcase school.

## 4. What I did not believe, or could not check

- **Capri page 31 quote — checked, true.** I downloaded `campbellusd.org/docs/parent-handbook/pdf`: 85 pages; page 31 reads "Use of Recess or Break Time: A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student's physical needs are met." Matches word for word.
- **Headline sums — checked, true.** From the four index files in the code: 1,294 + 388 + 296 + 107 = 2,085 read; 76 + 30 + 9 + 5 = 120. bench.json: planner 20/21, Codex 18/20 — matches.
- **"95.2% precision"** — true on 21 clear calls, but the answer keys are AI-written, and "42 revised labels" on the planner key means it was tuned after seeing results. Honest, but I can't treat it as a real accuracy number.
- **"npm run reproduce" / "~1,000 tests pass"** — could not run: the judge copy has no node_modules and I was not to install. I counted ~1,077 `it(`/`test(` calls in 132 test files.
- **"Lighthouse 100" and "1,248 pages crawled"** — not checked; the write-up itself says local, not production. My own 20-page pass (10 routes × 2 widths) found no overflow or errors.
- **Advocate quote** — can't verify; I took it as given.
- Did not run the live checker (paid call; brief says not to). /judges says demo 3 "starts by itself when the page opens" — a judge clicking it triggers a paid call each time; make sure that's cached.

## 5. Changes that would raise my score most

1. **Make every number agree everywhere** (gallery, write-up, /how-we-check, /mn, /ok, /api/v1/stats, dates). +3 Completeness, +1 Presentation. ~2 h (retake 2 gallery shots, fix MN/OK "clear match" label, add MN/OK to stats, fix README API line, one date sentence).
2. **Record a 2-minute video** following /judges: headline → Capri quote → open the PDF at page 31 → law side by side → archive timeline → repealed-law list → a live check. +3 Presentation. ~3 h.
3. **Cut the write-up in half.** Lead with one sentence, one picture, one number; move Wilson intervals, key revisions and census rows to a "Method" link. +2 Presentation. ~1 h.
4. **One human-labeled accuracy set**, even 30 passages read by you against the law, reported next to the AI keys. +2 Technical. ~3 h.
5. **Show the architecture in one picture on the project page** (the README mermaid diagram, plus "AI fills fields, code decides"). +1 Technical (judges who don't open code), +1 Presentation. ~30 min.

## 6. What the video must show

- The page 31 sentence and § 49056 side by side within the first 15 seconds.
- Clicking "Open the school's PDF at page 31" and the real PDF page appearing — proof it isn't made up.
- The "How this was checked" panel: AI only fills fields, code decides, Z3 agrees; rerun with no AI.
- The archive timeline (sentence present before and after the law took effect).
- The repealed-law list (14 handbooks, 34 schools).
- One live check streaming to a result (real, not the stub), with the time it took.
- Say the limits once, plainly: "appears to conflict", not legal advice, AI answer keys.

## 7. Engineer notes (phone + code)

**Phone (375 px):** all 10 routes I loaded (/, /judges, school, /story, /method, /mn, /check, /es, /il, /repealed) fit with no sideways scroll and no console errors. Home and school pages read well; the /story slideshow is lovely on a phone. The page-picture strip above the quote is too small to read at 375 px — tap-to-zoom exists, but the picture adds little at that size.

**Desktop (1440 px):** clean, calm layout; strong type; good use of tinted panels. /method's county table is long but useful.

**Code (about 10 minutes):**
- `engine/decide/index.ts`: the decision is deterministic and conservative. A finding is dropped unless the quote is in the text and has no personal data; any doubt (unknown scope/year, override found, maybe-notes like "lunch recess only") downgrades to "possible". `onePerPage` merges overlapping quotes and lets a "possible" copy win over "clear". Thoughtful.
- `engine/validate/index.ts`: grade-band inference from nearby headings ("Middle School", "grades 6-8", high-school-only words like "credits") — clever, regex-heavy, will have edge cases but is tested.
- `engine/reader/index.ts`: one model (Haiku), pinned pricing, token count before calling, ledger + budget lock, one retry on invalid output, passages with contact details never sent. Good cost and privacy discipline.
- `engine/check/network.ts`: real SSRF defence — rejects localhost/.local, checks every resolved IP is public (incl. IPv6 ranges), pins the lookup to the checked IP to stop DNS rebinding, limits redirects, size and time, per-host pacing. Better than most production apps.
- `app/api/check/route.ts`: daily per-visitor slot via Upstash before the stream starts.
- About 51k lines of TS/TSX in total, 132 test files, CI + nightly recheck + law-watch workflows. No git history in the judge copy, so I can't judge how much was built during the event.
- Weak spots: many scripts (49 in `scripts/`) and half-built states (`pipeline/states/ct`, `wv`) add noise; logic is spread across "logic", "logic/v2", "compiler" — hard for a new reader to find the one true path.
