# GenHacks (AI track) — Judge A (3-minute skim: write-up + gallery only)

## 1. Scores

| Line | Points | Why |
|---|---:|---|
| Impact | 19 / 25 | Real problem, real families: a handbook sentence that withholds recess next to the law that bans it is easy to grasp. The Illinois advocate quote helps a lot. Loses points because the write-up never says what happens next (did any school or parent act?) and "120 findings in 2,085 handbooks" feels small without a "so what" line. |
| Technical execution | 18 / 25 | Sounds like a lot of real work in one week (pipeline, AI reader + TypeScript checks, benchmark with Wilson intervals, Internet Archive timeline, 4 states). But I could not confirm it from what I saw: no video, the API is "not yet deployed", and the gallery shows only CA/IL with 1,682 handbooks while the write-up says 4 states / 2,085. The only screenshot of the AI actually running is "synthetic progress". |
| Creativity | 19 / 25 | Putting the exact quote, page picture, and law side by side, plus the "saved over the years" Archive timeline, is a fresh idea. "AI proposes, plain code checks" is a good design but is becoming a common pitch. |
| Presentation | 12 / 25 | Screenshots are clean and the home page is the best thing in the entry. The write-up is far too long and number-heavy for a skim, has no video, has caption lists that do not match the gallery, and repeats the same numbers 3–4 times. |
| **Total** | **68 / 100** | |

## 2. What I remembered after one minute

- A school handbook says "a teacher may restrict ... recess" and California law says you can't deny recess. The app shows both side by side with the page picture.
- "106 handbooks appear to conflict" (from the home screenshot). I had to work to find a single headline number in the write-up: 106? 120? 76? 59?
- An Illinois advocate said it would help.
- That is all. I did not remember the AI part.

## 3. What confused me

- Two different headline numbers. Write-up: "2,085 handbooks read across four states; 120 findings appear to conflict." Gallery image 1 (home page): "We read 1,682 handbooks from California and Illinois" and "106 ... appear to conflict." Which one is the product?
- Gallery captions vs write-up. The write-up's image captions list "The timeline of saved copies", "An Illinois result", "Current state coverage", "The Spanish image", "The finite benchmark view" — none of those are in the 7 gallery files. The gallery README is titled "# Arbiter gallery", not GenHacks.
- "Read on Nov 25, 2026" (image 1/2) but the write-up says "I started this project on Nov 25, 2026." Was the main data read on day 1? Fine, but it reads oddly.
- "By the Book also found 10/10 by construction" (At a glance). "By construction" sounds like the test was built so it couldn't fail. I don't know what it means and it hurts trust.
- "The planner key includes 42 labels revised after seeing results and is not fully blind" (Technical execution). I don't know what a "planner key" or "blind Codex key" is. Too much inside language.
- "California's 76 unique families combine 59 recess and 19 defiance families, with two in both" — what is a "family"? Never defined in the write-up (the gallery caption 4 hints: "a sentence family page groups similar wording").
- "Two separate checkers must agree before this is shown" (image 3) — the write-up describes one AI reader plus TypeScript checks. Are those the two checkers?
- "Try it in 60 seconds: the live story" and later "Try the judge page" — same link, two names.
- Several blank lines and a lone "*Image: Headline numbers from the site*" under the Results table — looks unfinished.
- "Claude Haiku 5.5" in Tools used vs "Claude Haiku" elsewhere — minor.

## 4. What I did not believe, or could not check

- "20/21 (95.2%) ... on the planner key" — I can't check (role A, no site). The author admits 42 labels were revised after seeing results, so I mostly discount this and trust the 18/20 blind number more.
- "plain AI with the law found 10/10" — so plain AI found every known case too. The pitch is that By the Book is better, but the write-up admits "the comparison does not show that the simple method is uniformly worse." The real win claimed is fewer false flags (plain AI flagged 6/10 clean handbooks) and correct page quotes (12/12 vs 34/36). That is a weak, small test.
- "The `next` branch includes a read-only JSON API ... plus four read-only MCP tools. These endpoints are not yet deployed" — a judge gives no credit for undeployed features; mentioning it makes the entry look unfinished.
- "Handbooks marked fixed: 0" across every state — a row of zeros in the results table looks like nothing happened.
- Image 6 (check streaming) is "synthetic progress only; no model call was made." So no picture in the gallery shows the AI actually doing work.

## 5. Changes that would raise my score most

1. **Record a 2-minute video** showing a live handbook check from paste to result, then the Capri quote, then the PDF page 31 open. +6 (Presentation +4, Technical +2). ~4 hours.
2. **Cut the write-up to one page and one headline number** (e.g. "120 handbooks in 4 states tell teachers they can take away recess or suspend for 'defiance' — the law says no"). Move benchmark detail, "families", keys, Wilson intervals into one short "How I know it's right" box. +4 (Presentation). ~1.5 hours.
3. **Make the gallery match the write-up**: retake image 1 with the 4-state numbers, add the Archive timeline, Illinois, map, Spanish images the captions promise, retitle the gallery README for GenHacks. +3 (Presentation +2, Technical +1). ~1 hour.
4. **Show one real outcome**: a parent or advocate used it, a district was emailed, or one school changed its wording. Even one. +3 (Impact). Hours vary.
5. **Replace the synthetic check screenshot with a real one**, and drop or deploy the "not yet deployed" API line. +2 (Technical). ~0.5 hour.

## 6. What the video must show

- First 10 seconds: the Capri sentence ("A teacher may restrict ... recess") next to Ed Code § 49056 — the hook.
- A real live check: paste a handbook link, watch the steps, get a quote with page number. Not a stub.
- Click through to the actual PDF page 31 and the law page, proving the quote is real.
- One short slide of the safety design: AI reads, code checks the quote exists, label only if checks pass.
- The map / 4-state scope and the Spanish toggle, 5 seconds each.
- The Illinois advocate quote on screen.
- Say the one headline number once, clearly.

## 7. Other notes (skim role)

- The home page screenshot is genuinely strong: big number, real quote with the highlighted page image, the law right beside it, "This is what the posted handbook says, not what the school does." If the write-up looked like that page, the presentation score would be much higher.
- The honesty ("not legal advice", "what this does not show") is good, but there is so much of it that it buries the result. Keep one short limits section.
