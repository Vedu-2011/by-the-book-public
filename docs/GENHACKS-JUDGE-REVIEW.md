# GenHacks — skeptical judge review of By the Book

Written Dec 22, 2026, ~1:15 AM PT, by lane btbx1 (job 072). Review only: no code changed.
Freeze: **Sat Dec 26, 1:00 PM PT** (deadline 2:00 PM PT). Every fix below lands before then.

## What I read

- **GenHacks criteria:** the live page shows a Cloudflare check to the headless browser (403, tried twice). So I quoted them
  from the saved copy of the overview page (`_coord/winner-study/cache/genhacks_open_devpost_com___593bf36524088f53.html`,
  saved Nov 28). **CHECK:** the planner should re-open the live page in the signed-in browser and confirm nothing changed.
- **Dec 21 organizer email:** I could not open Gmail from this lane. The job file says the track is picked in the
  **"Sponsor / Special Prizes" dropdown under "Additional info"**. I used that and did not check the email itself.
- Past winners: `_coord/winner-study/future-events/genhacks.md` (no earlier GenHacks edition exists),
  `past-events/ai-for-medicine.md`, WINNER-PLAYBOOK rows 1.13 and 3.17, `gates/GenHacks.md`.
- Our entry: live site (home, /judges, /data, /how-we-check, /check, /repealed: all 200 today), `docs/DEVPOST-genhacks.md`
  (26.9k characters), `docs/BASELINE.md`, `docs/EXTENSION.md`, the video
  `GenHacks/_video/out/by-the-book-genhacks-FINAL.mp4` (178.6 s, from job 021) and its handoff.

## The rubric, word for word (saved copy, Nov 28)

| Criterion | Text on the page |
|---|---|
| Impact (25%) | "How well does the project solve a real problem for the people or area its track covers?" |
| Technical execution (25%) | "Does the project work, and how much did the team build during the hackathon?" |
| Creativity (25%) | "How original is the idea or the approach?" |
| Presentation (25%) | "How clearly do the demo video and project page show what the project does and how it works? Is it easily understood?" |

Track text: "AI, Agentic Systems, Cybersecurity, and Dev Tools. Does your project integrate AI, or make software more secure?"
Judges score inside the track first, then compare the top projects for the overall top 3.

## "Will we get the same thing as AI for Medicine?"

**Mostly no, but one part of that risk is real.**

- AI for Medicine's rubric asked for technical depth ("a prompt and a UI with no evaluation do not" count) and a held-out
  test with seeds. GenHacks asks none of that. Its technical line is "does it work, and how much did you build in the
  window". By the Book works live, started Nov 25 and has a dated build log. That line is safe.
- **The real risk:** the AI track's judges are mostly software and AI engineers. In 3 minutes on the site they see a search
  box and a table, and **no page a judge opens first says what the AI does.** The home page says "AI reads" only far below
  the first screen. /judges and /check never mention AI, Claude or the extension. To a judge it looks like a search engine.
- **The second risk:** an engineer who opens `docs/BASELINE.md` will see that the "12 of 12 vs 34 of 36" line is not a
  real gap. The 95% Wilson ranges overlap (75.8–100% vs 81.9–98.5%), and By the Book's 10 of 10 and 0 of 10 are
  "by construction". The honest result in BASELINE 4a is better to lead with: on the same frozen test passages, plain AI
  given the law was about as accurate (24 of 25 clear calls right vs By the Book's 20 of 21), but By the Book costs less
  than a ninth as much per handbook ($0.0017 vs $0.0156), checks every quote against its page, and its whole California and Illinois run (1,682 handbooks, every law, test
  runs included) cost $2.86 in AI calls (BASELINE 4c; plain AI's $0.0156 covers one law only).

> Update, Dec 23: the cost lines in this review are out of date. On 100 whole handbooks plain AI cost $0.0066 each, so By the Book costs about a quarter as much ($0.0017), not under a ninth.

## Scores (3-minute skeptical judge)

| Criterion | Score | Why |
|---|---:|---|
| Impact | **8 / 10** | Real sentences from real handbooks beside the law, 120 of 2,085 handbooks, named researchers who asked to work with him (London, Thompson, Black) and an Illinois advocate. Minus: no family or school has used it yet ("0 marked fixed"), and the note is copy-only. |
| Technical execution | **7 / 10** | Works live on every page I opened. Big for a solo build in the window: 4 states, PDF pipeline, AI reader plus code checks, answer-key tests with Wilson ranges, API, 4 read-only MCP tools, a Chrome extension, a research dataset (/data, release 1.1.0). Minus: the AI is invisible on the site, the extension only installs from a repo zip in developer mode and the site never links to it, and the baseline headline does not hold up (see above). |
| Creativity | **6 / 10** | The idea (read every handbook, check it against state law, show the quote) is original. But the write-up's Creativity section is two generic paragraphs. It does not sell the parts nobody else has: the repealed-law finder (14 handbooks still print a rule the state repealed), saved copies back to 2021, "Written vs. real" (handbook rule beside the school's own suspension numbers), the drafted note. |
| Presentation | **5 / 10** | Video is strong (quote in the first second, captions, his voice, 2:58.6) **but not uploaded**: the write-up still says "_add the YouTube link here_". Write-up is 26.9k characters with too many numbers (120, 106, 89, 402, 382, 481, 159, 391, 1,308, 1,294...). Stale lines: "seven production gallery screenshots" (the gallery is 13 designed cards), "Reading the gallery" says no image shows things the cards do show, "link to /data once it is live" (it is live), "Five things" then lists six. The "AT A GLANCE" block is one 200-word paragraph. |
| **Total** | **26 / 40** | Track fit itself is fine: the track asks "Does your project integrate AI", and it does. The problem is that the AI is hard to *see*. |

Checks from the job: the track is named on line 1 (yes). The AI part is visible enough? **No** (fix 2 and 3).
An agentic or action piece? **Yes, but hidden**: the extension drafts the note, yet it is not linked on the site and the
video shows it with no voice. A held-out test with ranges shown up front? **No**: the Wilson ranges are only in the
write-up's Technical section; /judges shows "18 of 20" with no range.

## Top 5 fixes, ranked by score gain per hour

All five fit before **Sat Dec 26, 1:00 PM PT**.

| # | Fix | Type | Time | Gain | Files |
|---|---|---|---|---|---|
| 1 | **Upload the GenHacks video to YouTube** (embedding ON) and paste the link in the write-up's "Video" line and the README. A missing video empties the Presentation score. | video / docs (needs Vedhanth's YouTube login) | 15 min | +2 Presentation | `GenHacks/_video/out/by-the-book-genhacks-FINAL.mp4` → YouTube; `docs/DEVPOST-genhacks.md` ("_add the YouTube link here_"); public repo README |
| 2 | **Add a "How the AI works" box right under the Try-it box and replace the baseline line.** Four steps: search shortlists passages → Claude Haiku 5.5 fills fixed fields → TypeScript checks the quote is on the page, grades and year, nearby words → only then is a finding published. Add what the AI may NOT decide. Replace "Tested against plain AI… 12 of 12" with the honest line: about as accurate as plain AI given the law, less than a ninth the cost, every quote checked against its page, the whole CA + IL run for $2.86 (BASELINE 4c wording: per-handbook cost covers every law vs one law for plain AI). Answer-key results with 95% ranges: CA 20 of 21 (77–99%), IL 22 of 22 (85–100%). Name the agentic parts here: the Chrome extension that checks your open tab and drafts the note, the API and the 4 MCP tools. | docs only | 45 min | +1 Technical, +1 Presentation, removes the main credibility risk | `docs/DEVPOST-genhacks.md` (top block, "Tested against plain AI" line, AT A GLANCE "Simple-method comparison" sentence, Presentation section's baseline sentences). Numbers from `docs/BASELINE.md` 4a and 4c; ranges from `public-data/live/bench.json` and `states/il/bench.json` |
| 3 | **Cut the write-up to about 12k characters and fix the stale lines.** Keep: title, track, earlier projects, why, headline, quote + law, Try-it, How the AI works (fix 2), judge's map, experts, one Results table, Limits, Tools. Merge "AT A GLANCE", the Impact number paragraph, "One real case" and "Check it yourself" into the one table plus one short trace. Fix: gallery = 13 designed cards (rewrite "Reading the gallery" or drop it), /data is live (link it), "Five things" → "Six things". | docs only | 1.5 h | +1 Presentation | `docs/DEVPOST-genhacks.md`; gallery captions in `GenHacks/_video/gallery-v2/CAPTIONS.md` |
| 4 | **Rewrite Creativity around the three things nobody else does**, one line each with its proof link: the repealed-law finder (/repealed; **pick one count first**: the home page says "14 handbooks, used by 34 schools", the write-up says 8 files print the old rule, covering 30 schools, plus 6 that cite only the section number), saved copies of one handbook page back to 2021, "Written vs. real". End with "AI reads, code decides" in one sentence. | docs only | 30 min | +1 Creativity | `docs/DEVPOST-genhacks.md` (## Creativity). Numbers from the live home page and `docs/DEADLAW.md` |
| 5 | **Make the AI and the extension visible on the site.** On /judges add a short "How the AI works" block (same 4 steps as fix 2) and show the 95% range under "18 of 20". On /judges and /check add "Get the Chrome extension": serve the existing zip from `public/` and link the 4 install steps. Spanish pages get the same. | code (~2 h, own branch + gate) | 2 h | +1 Technical, +0.5 Presentation | `app/(en)/judges/page.tsx`, `app/es/judges/page.tsx`, `app/(en)/check/page.tsx`, `app/es/check/page.tsx`, copy `extension/by-the-book-extension.zip` → `public/`; tests next to those pages |

Expected after all five: about 31–32 / 40 (Impact 8, Technical 8–9, Creativity 7, Presentation 8).

**Next, if time is left (not ranked):** one voice line over the silent 14 s extension clip in the video ("Or click the
extension on any handbook: it checks it and drafts the note"), cut from somewhere else to stay under 3:00
(`GenHacks/_video/build-genhacks-cut.py`, needs his voice). Video only, about 1 h.

## Questions for the planner (also in NEEDS-VEDHANTH.md)

1. Upload the video (fix 1) needs Vedhanth's YouTube account.
2. Re-read the live rules page and the Dec 21 email in the signed-in browser; this lane saw only the Nov 28 copy.
3. Track choice: we stay in **AI, Agentic Systems, Cybersecurity, and Dev Tools** as locked. Judges rank inside the track
   first, and the AI track will be the most crowded. The Healthcare & Environmental track ("affect people's health and
   wellbeing") also fits recess (the AAP policy calls it part of child health) and may be smaller. I did not change
   anything. It is the planner's call.
