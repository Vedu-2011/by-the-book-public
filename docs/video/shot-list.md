# Video shot list: v4 (record-ready)

Record at **1920 × 1080**. Total runtime: **2:50**.

Each numbered shot matches one line in `voiceover.txt` and one block of `captions.srt`. The full script, with each number's source file, is in `docs/VIDEO-SCRIPT.md`. The v3 shot list is in git: `git show a62f5d62:docs/video/shot-list.md`.

**Site:** production, **https://getbythebook.vercel.app**. It was live on Nov 27, 2026 with 1,795 handbooks read and 156 with a clear match.

**Story deck:** `https://getbythebook.vercel.app/story` has **9 steps**:
1. sentence
2. law
3. saved copies
4. California numbers
5. defiance
6. Illinois
7. how it works
8. accuracy
9. laws

How to use it:
- Press **H** to hide the controls.
- **Arrow Down** goes forward one step. **Home** jumps back to step 1.
- Keep the same window size and zoom the whole time.
- Before recording, click through all 9 steps. The deck leaves out a step whose data is missing. If any step is missing, stop and fix the script.

**Numbers:** read every number from its file on record day, using the table in `docs/VIDEO-SCRIPT.md`. Never leave a stale number on screen or in the narration.

**Wording:** say "appears to conflict with". Never say "broke the law", "illegal" or "violates".

## 1. A sentence in a handbook: 0:00–0:07 (7 s)
- **Page:** `https://getbythebook.vercel.app/story`, step 1: the Campbell Union sentence, Capri Elementary (`43693936046536`).
- **Action:** Open the page. Wait for the sentence and its source line. Keep the cursor off the text.
- **Hold:** 7 s.

## 2. The law: 0:07–0:21 (14 s)
- **Page:** `/story` step 2: EC § 49056.
- **Action:** Press **Arrow Down** once. The start date and the safety exception must be readable.
- **Hold:** 14 s.

## 3. Saved copies: 0:21–0:32 (11 s)
- **Page:** `/story` step 3: the saved-copies timeline.
- **Action:** Press **Arrow Down** once.
- **Hold:** 11 s.
- **Record-day check:** 24 copies, 2021-01-22 → 2026-08-13. Read these from `public-data/archive/43693936046536_efa01c0388b56fba_recess-punishment_p20.json` (`summary`).

## 4. California numbers + map: 0:32–0:46 (14 s)
- **Page:** `/story` step 4.
- **Action:** Press **Arrow Down** once. Frame the totals, the map and the per-law lines (recess 76, defiance 45).
- **Hold:** 14 s.
- **Record-day check:** **1,381** read and **114** appearing to conflict. Read these from `public-data/live/index.json` (`counts`).

## 5. Montage, three kinds of recess punishment: 0:46–1:00 (14 s)
Show three school pages, about 4–5 s each. Keep the quote, the page number and the "appears to conflict with" line big and readable.
1. `https://getbythebook.vercel.app/school/24657556025530`, Charleston Elementary (Los Banos Unified, K–6): "Students marked tardy will sit on the bench for a portion of their morning recess." (p8, 2026-27)
2. `https://getbythebook.vercel.app/school/04614996003198`, Manzanita Elementary (K–8): "Students in grades 1st – 5th may serve detention instead of playing during recess time." (p30, 2026-27)
3. `https://getbythebook.vercel.app/school/31669106111959`, Vencil Brown Elementary (Roseville City, K–5): "Students may be assigned to the bench to finish incomplete homework at recess time." (p13, 2024-25)
- **Record-day check:** each quote must still be on that page. I checked all three on production on Nov 27. If one is gone, cut it and hold the others longer. Never type a quote onto the screen yourself.

## 6. The defiance law: 1:00–1:20 (20 s)
- **Page:** `/story` step 5: the willful-defiance law, "45 handbooks with a clear match", and the Dixon Montessori Charter quote (`48705320122267`, p16) with the EC §§ 48900(k), 48901.1 slip.
- **Action:** Go back to `https://getbythebook.vercel.app/story`, then press **Arrow Down** 4 times.
- **Hold:** 20 s.
- **Record-day check:**
  - The count on screen matches the narration (45).
  - The quote is "Refusal to relinquish the device to a staff member may result in home suspension for defiance of authority." If it's a different quote, change "like home suspension for not handing over a phone".
- **Backup:** `https://getbythebook.vercel.app/school/48705320122267`

## 7. Illinois: 1:20–1:40 (20 s)
- **Page:** `/story` step 6: the Illinois counts, the Liberty Elementary School quote (`010010020262002`, p11 of 40) and the 105 ILCS 5/27-715 slip.
- **Action:** Press **Arrow Down** once.
- **Hold:** 20 s.
- **Record-day check:** **414** read and **42** appearing to conflict. Read these from `public-data/live/states/il/index.json`.
- **Backup:** `https://getbythebook.vercel.app/il/school/010010020262002`. Optional B-roll: `https://getbythebook.vercel.app/il`.

## 8. How it works: 1:40–1:55 (15 s)
- **Page:** `/story` step 7: the steps with "AI" and "code" tags.
- **Action:** Press **Arrow Down** once.
- **Hold:** 15 s.

## 9. Accuracy, both states: 1:55–2:15 (20 s)
- **Page A (about 8 s):** `/story` step 8. Press **Arrow Down** once. This shows the California recess test cards (19 of 20, 18 of 20).
- **Page B (about 12 s):** `https://getbythebook.vercel.app/method#test`. Show the California test, then scroll to the Illinois heading (105 ILCS 5/27-715(e)) and its cards (22 of 22, 21 of 22).
- **Record-day check:**
  - `public-data/live/bench.json` and `public-data/live/states/il/bench.json` must both have `gate.passed: true`.
  - `public-data/live/bench-defiance-suspension.json`: if its `gate.passed` is now `true`, swap the last sentence for its real numbers.
  - Don't call the test a guarantee.

## 10. Anyone can check their own school: 2:15–2:28 (13 s)
- **Page:** `https://getbythebook.vercel.app/`, the search box "School, district or city".
- **Action:** Type `Capri` slowly. Pick **Capri Elementary** (Campbell Union). Its page `/school/43693936046536` opens. Hold on a finding card that shows the quote, the page, the law line and the link to the school's file.
- **Hold:** 13 s.
- **Rehearse once:** I didn't test the search's dropdown in a browser. If typing "Capri" doesn't list the school, open `/school/43693936046536` directly and cut the typing.
- **Optional B-roll** (only if there's time; it uses one real AI call): `/check`, paste a handbook link. Do it once and never in a loop.

## 11. Spanish: 2:28–2:36 (8 s)
- **Page:** `https://getbythebook.vercel.app/school/43693936046536`
- **Action:** Click **ES** in the header. The page becomes `/es/school/43693936046536`, with the same quote and evidence. Hold on the Spanish page.
- **Note:** the handbook quote stays in English, because it is the school's own text.
- **Hold:** 8 s.

## 12. Laws + ending: 2:36–2:50 (14 s)
- **Page:** `/story` step 9: "Checked now" (California recess, California willful defiance, Illinois recess) and the "next" strip.
- **Action:** Go back to `/story` and press **End**. Then cut to the By the Book wordmark for the last 3 s.
- **Hold:** 14 s total.
- **Record-day check:** exactly three laws under "Checked now", which is what "Three laws in two states" means. If there are more or fewer, change the line.
