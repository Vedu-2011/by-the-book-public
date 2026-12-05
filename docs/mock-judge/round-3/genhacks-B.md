# GenHacks (AI track): Judge B (engineer) verdict on By the Book

Mock judge, Dec 1, 2026. What I used: DEVPOST-genhacks.md, README.md, the 7 gallery PNGs and their captions, the live site (curl plus Chrome emulated at 375x812 mobile and at 1440 desktop), the Campbell Union handbook PDF, and about 10 minutes reading the code read-only. I did not submit the /check form.

## 1. Scores

| Rubric line | Points | Reason |
|---|---:|---|
| Impact | 18 / 25 | A real, narrow problem: schools that print discipline rules state law forbids. It shows real results and has a real advocate quote (Illinois). But it covers 120 handbooks, no family or school has used it yet, and "appears to conflict" stays an advocacy lead, not a fix. |
| Technical execution | 22 / 25 | Very large for 6 days: about 51k lines of TS in 548 files, 132 test files, pipelines for 4 states, an AI reader with saved answers and a cost ledger, a code decision layer, a Z3 cross-check, an SSRF guard on fetched URLs, and per-visitor daily limits on the live checker. The one real finding I checked holds up exactly. Points off because every "accuracy" key is another AI, not a person, and the numbers across pages don't line up. |
| Creativity | 20 / 25 | "Show the sentence, the page, the law, and every Internet Archive copy" is a fresh angle. So are the repealed-law finder and "same words in N handbooks" families. Checking school rules against state law is not a new idea in itself. |
| Presentation | 14 / 25 | No video. The write-up is a wall of numbers and Wilson intervals with leftover `*Image: …*` placeholders and blank gaps. The gallery is stale (it says "Arbiter gallery", and its home shot shows 106 / 1,682, not 120 / 2,085). The site itself is clean and easy to use. |
| **Total** | **74 / 100** | |

## 2. What I remembered after one minute

"A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…" sits on page 31 of a 2026-27 California district handbook, while state law says elementary students shall not be denied recess. The site finds sentences like that (120 handbooks so far) and shows the quote beside the law. That one example works very well. The headline number is less memorable because it keeps changing (106, 120, 382, 402).

## 3. What confused me

- **Write-up, AT A GLANCE:** "plain AI without the law found 0/10 … with the exact law text in round 2 it found 10/10. By the Book also found 10/10 by construction." After reading it I still didn't know whether By the Book beats plain AI or not. "By construction" sounds like the test was built so it can't lose.
- **Write-up, technical section:** "planner key" and "blind Codex key". A judge won't know these are AI-made answer keys. The README says so ("Planner AI key"); the GenHacks write-up barely does.
- **/how-we-check (live):** "The headline counts only findings both AI readers confirmed … **402** today." Lower on the same page: "Both AI readers agree with the engine on **382** of 481 clear findings." The home page headline is **120**. That's three different "headline" numbers, and two of them disagree on the same page.
- **/mn and /ok (live):** "9 handbooks with a clear match" right under "Our accuracy test hasn't passed yet, so treat these as maybes." Is it clear or maybe? Also "Counted from data checked on Nov 28" vs. the write-up's "data snapshots dated Nov 26".
- **Gallery README:** titled "# Arbiter gallery" with 7 images. The write-up's captions talk about images that aren't there: "The timeline of saved copies", "An Illinois result", "Current state coverage", the Spanish image, "The finite benchmark view".
- **Gallery 01 (home):** shows "106 school handbooks" and "We read 1,682 handbooks from California and Illinois". The write-up and live site say 120 / 2,085 / four states.
- **Gallery 04 (family page):** "The same words in 303 handbooks in 180 districts". The "most common wording" is "These include, but are not limited to, the following:". That is a boilerplate phrase, not a rule, so as a showcase image it looks like a bug.

## 4. What I did not believe, or could not check

- **"These endpoints are not yet deployed on the current production site"** (write-up and README, about the JSON API). Checked: `https://getbythebook.vercel.app/api/v1/stats` returns 200 on production. It only lists CA and IL (76 + 30), so it is live but stale next to the 4-state headline.
- **"An AI reader returns structured observations … it does not give a verdict"** (README, How it works, step 4). Checked in code: `engine/reader/index.ts` asks Haiku for `verdict (conflict|no_conflict|unclear)`. In `engine/decide/index.ts`, `no_conflict` drops the passage, `unclear` makes it "possible", and `conflict` plus the passed checks becomes "clear". So the AI does give a verdict, and code filters it. The DEVPOST wording ("AI can rule a passage out; TypeScript applies the documented checks") is accurate; the README's is not.
- **Defiance "both blind AI keys scored 10/10 clear calls"** (README). docs/BASELINE.md says that after the Nov 29 law fix, "2 of its 10 clear calls are now possible / none". The README number looks stale.
- **Precision claims (95.2%, 90%, etc.).** I can't check these without a human-labeled set. Every key is an AI (Claude planner, Codex). One is admittedly not blind (42 of 150 relabeled after seeing results). As an engineer I'd call these "agreement with other LLMs", not "accuracy".
- **The Capri / Campbell Union finding: CHECKED, TRUE.** The site links `campbellusd.org/docs/parent-handbook/pdf`. I downloaded it and extracted the text: 85 pages, page 1 header "2026-27 Parent/Guardian Handbook". Page 31 contains exactly "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student's physical needs are met." Quote, page number, page count and year all match the site.
- **24 Internet Archive copies.** The Capri page links 24 web.archive.org captures from 2021 to 2026. I did not open each one to confirm the sentence is in all of them.
- **"766 tests passed" and "432 commits Nov 25–28".** I couldn't verify them: the code copy has no git history and no node_modules. The 132 test files I found are consistent with the claim.

## 5. The changes that would raise my score most

1. **Record the ~2-minute video, and replace the gallery with fresh shots that match the write-up's captions** (current 120 / 2,085 numbers, timeline, Illinois, map, Spanish). +5 Presentation, ~4–5 h.
2. **Pick one headline number and make every page agree.** Fix /how-we-check's 402 vs 382, the MN/OK "clear match" vs "maybes" label, /api/v1/stats missing MN/OK, and the "not yet deployed" sentence. +2 Technical, +1 Presentation, ~2 h.
3. **Cut the write-up's top in half.** Lead with the Capri sentence, the law, and "120 handbooks in 4 states". Move the Wilson intervals and baseline rounds lower, delete the `*Image:*` placeholders and blank gaps, and say plainly that the answer keys are AI models. +2 Presentation, ~1.5 h.
4. **Tell judges about the Z3 "two checkers must agree" layer and the no-AI `logic.ts verify` replay.** It's the most impressive engineering and the write-up doesn't mention it. Add a small human-labeled spot check, even 30 passages labeled by a person, to back the precision claim. +2 Technical / +1 Creativity, ~3 h (most of it the human labels).
5. **Show impact past one advocate quote.** One parent or teacher who used it, or one school that answered the copy-paste note. +2 Impact, time depends on outreach.

## 6. What the video must show

- Open on the page 31 sentence in the real PDF, then the law beside it on the site (10 s). That's the hook.
- The live checker: paste a handbook link, watch the 4 steps stream, get a quote plus law. Make it clear this is Claude Haiku doing real work, then code checking it.
- "How this was checked": the test case, pages searched, and the no-AI replay command run in a terminal.
- The Internet Archive timeline: "this sentence was there before the law took effect, and it's still there".
- The repealed-rule finder and the 4-state map in 10 s.
- One honest line on limits: AI answer keys, "appears to conflict", not legal advice.
- Keep it under 2:00, use your own voice, and say "I".

## 7. Engineer notes

**Phone (375px, Chrome mobile emulation).**
- Home, story, Capri school page, /method, /il, /repealed, /how-we-check, /es, /judges, /check and /map all have no sideways scroll (scrollWidth = 375 on every one).
- The home hero, finding card and nav read well. Nav shortens to "Schools / Check / Map / Method / Data".
- /story is a full-screen 11-step deck with a sticky "1 of 11" control. It works well on a phone.
- The handbook title gets cut to "2026-27 Parent/Guardian Han…", which is fine.
- Desktop (1440) is clean, calm and readable. The /mn page has a lot of empty right-side space and doesn't list the 9 Minnesota findings themselves; you have to click through by law.

**Code.**
- Clear split: `pipeline/` (directory, find, fetch, text), `engine/` (retrieve, reader, validate, decide, logic/Z3, archive, deadlaw), `app/` (Next 16 / React 19), `scripts/` (bench, baseline, reproduce).
- The reader uses a Zod JSON schema, structured output, saved answers keyed by prompt and passage hashes, a cost ledger with a lock, and a budget cap. Good discipline for paid calls.
- `decide()` is readable and conservative: it requires the quote to be found in the text and no personal data, and it handles scope and year.
- Live check route: body-size cap, page cap, Upstash per-visitor daily slot. The fetcher (`pipeline/lib/http.ts`) blocks private IPs, resolves DNS first and doesn't follow redirects automatically. That is good SSRF hygiene for a "paste any URL" feature.
- Smells:
  - `docs/` has ~55 markdown files, including 4 DEVPOST variants and CLAIMS/COUNTS/REVIEW docs. A lot of effort is going into wording instead of product.
  - The README contains a one-line 600-character `node -e` script.
  - `@anthropic-ai/sdk` is imported only for a helper. The client is injected, which helps testing.
- Things I would ask the builder:
  - Has a human, not an LLM, labeled any passages?
  - Why does the AI still return `verdict` if the claim is that it doesn't decide?
