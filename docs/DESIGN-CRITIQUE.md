# By the Book: design critique log (round 3, job 030 "motion")

Frames: `~/Hackathons/_coord/design/after/by-the-book-r3-<pass>/` (load-<s>.jpg = seconds after navigation, scroll-NN.jpg = every
700 px of scroll, 1440x900). Benchmarks used for calibration: `_coord/design/benchmarks/{juanmora,sotd-baseline,sotd-dwell}`
(already recorded by other lanes on Dec 19; not re-recorded).

Scorer: one fresh subagent per pass that saw ONLY the frames (target + benchmarks), no code and no brief.
"Dated" and "AI-made": 10 = very dated / very template, so LOWER is better. Goal: every other score 8+, those two 3 or lower.

## Pass 0: start of round 3 (redesign-ui @ 31e2d8836, the round 2 result)

| Criterion | Score |
|---|---|
| First 5 seconds of motion | 5 |
| Scroll motion | 4 |
| Type | 5 |
| Color / glow | 4 |
| 3D object | 3 |
| Looks dated (lower is better) | 6 |
| Looks AI-made (lower is better) | 7 |

### Scorer findings (verbatim points, frames named)
1. Load: in load-0.3 the count sits alone and blurred while the subhead, search, "0 / 0" stats and the paper are already drawn;
   the page starts mid-state. The word rise is the stock SplitText demo; "handbooks" is sliced by the mask edge. In load-1.2/1.6
   two stat counters tick at different speeds next to a headline that already says 120: three numbers move, none lands.
   The paper hard-swaps between load-1.2 (drawing) and load-1.6 (3D mesh). Everything is settled by 2 s.
2. Scroll: the pinned scene is a stepper, not choreography (the document never changes scale, depth or angle). Hero stats cut
   under the floating nav in scroll-00. scroll-04..08 have no motion: static tables and paragraphs. Big empty right half.
3. Type: the headline is the best thing. The gray-brown second line is a dead middle weight. Everything below the hero looks
   like default docs H2s. The serif is never used on purpose.
4. Color/glow: the peach vignette on every edge reads as a CSS overlay on cream. Navy footer comes out of nowhere. The same
   red short rule above every heading is template punctuation.
5. 3D: gray placeholder bars on a curled plane, reads as a skeleton loader. A red speck at ~(882,349) in load-0.3..1.2 looks
   like a render bug. The real PDF crop in scroll-01 is far more convincing and is buried below the fold.
6. Dated: pill nav with underlined active link, bordered search input, zebra tables, black button with a red bottom border.
7. AI-made: number + subhead + search + two stat counters + illustration on the right = the standard AI landing layout.
   Section rhythm repeats exactly (red rule, H2, paragraph or table, link list).

### Scorer's top changes
1. Real load choreography: hold an empty field, then the page arrives and the red box draws; then 120 lands; subhead/search/
   stats wait. 2. One number, one count. 3. Use the REAL handbook page as the hero object (scan as texture, tilt with scroll and
   cursor); delete the speck. 4. Make the pinned scene cinematic (zoom into the sentence, pull back as the law arrives, end on
   the verdict). 5. Kill the vignette, add grain and one dark full-bleed section mid-page. 6. Law/handbook quotes in the serif at
   large size. 7. Remove table and form chrome (zebra stripes, bordered input, red-bottom-border buttons). 8. Break the section
   template (vary layouts, drop the red short rules, end on one strong closing line).

### My own critique (impeccable + design-taste-frontend + review-animations lenses, same frames + the code)
- Motion has no single conductor: the hero timeline, the 3D scene's own clock, the drawing-to-canvas crossfade and the stat
  counters all start on their own, so the first 2 s feel busy instead of choreographed. No preloader, so the first frame is a
  half-built page.
- The pen stroke uses `strokeDasharray: 1` with round caps, which paints a dot before it draws: that is the "red speck".
- Paper cosplay left from round 1: the crooked `.sheet` (-0.6deg), the beige law `.slip` (+0.4deg) with a small-caps
  running head, the red rule above every heading, the "stamp" button (2 px radius + red under-shadow). That is the 2015 look.
- The scroll story stops after one scene; the 3D object scrolls away with the hero instead of carrying the story.
- Reduced motion and phones are handled well already (final state at once); keep that.

### What I will change (round 3, steps 2-4)
- Strip: no tilted sheets, no beige slip, no running head, no red rules above headings, no stamp buttons, no zebra stripes, no
  hard-bordered search. Surfaces become soft white glass on the warm page; the pen stroke under the headline is the one motif.
- One conductor: a short first-visit preloader (wordmark + pen line, then a wipe), then ONE timeline: headline, the count (the
  only number that counts), the pen stroke, the subline, then search + stats, while the 3D page eases in. Done by 2.5 s.
- The 3D page wears the REAL scanned handbook page (the same evidence picture the scene uses) and is the bridge: it travels
  down and turns with scroll and hands over to the real page in the pinned scene.
- Pinned scene: the real page scales up from the 3D hand-off, then each step moves the camera (zoom on the marked sentence,
  pull back for the law, verdict and button). A scrubbed progress line runs down the steps.
- A dark full-bleed statement section with the words filling in as you scroll; grain over the page; magnetic main button; tilt
  on the proof panel.

## Pass 1: after steps 3–4 (redesign-ui @ 2047dbfd5)

Frames: `_coord/design/after/by-the-book-r3-pass1/`. Same scorer brief, a new subagent that had not seen pass 0.

| Criterion | Pass 0 | Pass 1 |
|---|---|---|
| First 5 seconds of motion | 5 | 5 |
| Scroll motion | 4 | 4 |
| Type | 5 | 6 |
| Color / glow | 4 | 4 |
| 3D object | 3 | 3 |
| Looks dated (lower is better) | 6 | 5 |
| Looks AI-made (lower is better) | 7 | 6 |

### Scorer findings (short)
1. load-0.6: the preloader wipe uncovers the bottom first, so the search box shows before the headline. A red blob (the
   light behind the sheet, shown before the sheet) and a hard seam (the wipe edge) at y≈833.
2. load-0.9/1.2: the masked word rise clips letters mid-move. The count-up is the one real moment.
3. load-4: the WebGL sheet reads as a flat skewed card: no thickness, no shadow, too bright to shade, lower part blank.
4. Every frame: the pink edge vignette reads as a photo filter; it smears brown over the dark band.
5. "120" twice (headline and stats row). The stats row is a template trope.
6. scroll-00: the travelling sheet overlaps the finding card mid-flight, like a z-index bug.
7. scroll-01..03: the pinned scene only moves a dot and adds a card; the left column is static.
8. scroll-04: half-filled gray-to-white text fill reads as a 2022 trick and low contrast.
9. scroll-05..08: small default tables with rules between rows, lots of empty space, no motion.
10. Subhead weight too close to the headline; serif wordmark vs sans everywhere else.

### What I changed for pass 2 (commit 0c81e7570)
- Wipe now uncovers top-down, the headline starts under it, the search arrives last (after the preloader only).
- Glow behind the sheet moved onto the sheet's own layer, so it arrives with the sheet. Edge vignette cut to a thin rim.
- 3D: two plain pages under the top one, a key light from the upper left, less self-light so the curl shades, a soft
  contact shadow, a tighter page (no blank lower half), camera closer.
- Stats row is now one quiet line of text (both numbers are still there; the first-screen tests need them).
- The sheet lands at the size of the real page and crossfades into it instead of sliding over it.
- Pinned scene: the school's page zooms toward the marked sentence on the "mark" step, the law card slides in from the
  right, and a red line beside the steps fills with the scroll.
- Statement band: no text fill. The real read count in huge white type that slides in and grows, the sentence under it.
- Tables: no rule under the header, bigger rows with a tinted hover, the per-rule count big and red, rows rise once.
- Not changed: the serif wordmark (it is the logo pair from the design guide), the word mask (kept; it ends clean).

## Pass 2: after loop 2 (redesign-ui @ 0c81e7570)

Frames: `_coord/design/after/by-the-book-r3-pass2/`. Same brief, a new scorer that had not seen earlier passes.

| Criterion | Pass 1 | Pass 2 |
|---|---|---|
| First 5 seconds of motion | 5 | 5 |
| Scroll motion | 4 | 4 |
| Type | 6 | 6 |
| Color / glow | 4 | 5 |
| 3D object | 3 | 4 |
| Looks dated (lower is better) | 5 | 5 |
| Looks AI-made (lower is better) | 6 | 6 |

Main findings: nav drawn over the preloader; blur on the headline rise reads as smear; the stroke runs past the
headline into the sheet; the sheet is low contrast with a blank lower half; "120" twice; mid-crossfade double sheet;
card chrome in the pinned scene and clipped letters in the zoom; plain tables; last third has no motion; "we" copy.

### What I changed for pass 3 (commit 6eae76a92)
- Preloader sits above the nav and uses the serif wordmark (same as the nav logo).
- No blur on the headline rise or the count (clean mask rise).
- Stroke stops under the headline.
- 3D sheet prints a band of the real page cropped around the marked sentence, sharper (contrast), and a bigger quote,
  so the sheet has no blank lower half.
- Softer zoom in the pinned scene (1.2) so no letters are cut; denser glass nav.
- Home strip line in first person ("I only show…", ES "Yo solo muestro…").
- Not changed: the duplicate 120 (the first-screen tests need both numbers); table count-up (it would change the
  table's text before scroll, which the e2e tests read).

## Pass 3: after loop 3 (redesign-ui @ 6eae76a92) — FINAL (max 3 loops reached)

Frames: `_coord/design/after/by-the-book-r3-pass3/`. Same brief, a new scorer.

| Criterion | Pass 0 | Pass 1 | Pass 2 | Pass 3 (final) | Target |
|---|---|---|---|---|---|
| First 5 seconds of motion | 5 | 5 | 5 | 5 | 8+ |
| Scroll motion | 4 | 4 | 4 | 4 | 8+ |
| Type | 5 | 6 | 6 | 6 | 8+ |
| Color / glow | 4 | 4 | 5 | 5 | 8+ |
| 3D object | 3 | 3 | 4 | 4 | 8+ |
| Looks dated (lower is better) | 6 | 5 | 5 | 5 | ≤3 |
| Looks AI-made (lower is better) | 7 | 6 | 6 | 7 | ≤3 |

The target was NOT reached. Honest reading:
- The scorer only sees still frames. Scrubbed motion, pointer tilt and the sheet's float cannot show in stills, so
  "scroll motion" and "3D" are judged on poses. A video-based juror might score differently, but I did not claim that.
- Pass 3 findings still open: hero right side and bottom band feel empty; the sheet still reads as a tilted card, and
  its crop cuts words at the left edge; the hero-to-finding crossfade shows two sheets mid-flight; the pinned scene is
  still two columns of rounded cards; the dark band has a hard color edge and repeats the number; the page below the band
  is plain sections and tables with many underlined links and ends with no closing moment.
- A real red dot at the end of the stroke while it drew (round cap of the repeated dash). Fixed after pass 3 (dash
  gap 2), not re-scored.

What would move the scores (bigger than one loop): a real closing scene, one scrubbed camera move into the marked
sentence in place of the card stack, the tables rebuilt as scroll scenes (needs test changes for the count text), and
a re-shot 3D sheet (real thickness, high-DPI crop that starts on whole words).
