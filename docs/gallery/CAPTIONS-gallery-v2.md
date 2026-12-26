# Devpost gallery v2 — 14 designed cards (1500x1000), thumbnail 1280x720
Card 1 is the Devpost cover. Every screenshot is the live site (getbythebook.vercel.app). Numbers checked Dec 19, 2026 against /api/v1/stats and /method.
1. 120 school documents print a rule that appears to conflict with state law. (Charles F. Brown quote next to Education Code § 49056; text pulled from 2,082 documents in CA, IL, MN, OK.)
2. Every finding shows the exact sentence, its page and the law. A link to the school's own file, the day I read it.
3. A note you can send. It writes a short note to the school: the quote, the page, the law and a link. I don't send anything.
4. Type your school. See its handbook. Search about 2,000 school documents by school, district or city.
5. Paste any handbook link. Checked live. About a minute.
6. Ask in plain words. Get the sentence. The answer only quotes handbook text that was actually read.
7. AI reads. Code decides. Search picks passages, Claude Haiku fills a form, code checks every answer. Can't tell is never a clear finding.
8. Tested on hidden answer keys: 20 of 21, 18 of 20 (California recess), 22 of 22, 21 of 22 (Illinois play time).
9. Written vs. real: of 45 California schools whose handbook lists willful-defiance suspension, 9 reported one. That doesn't prove the handbook caused it.
10. Explore every finding. Download the rows (861 findings at 561 schools, CSV).
11. Text pulled from 2,082 documents in four states (CA 1,291 / 76, IL 388 / 30, MN 296 / 9, OK 107 / 5). Map shown: California.
12. Cassie Creswell, Illinois Families for Public Schools, quoted with her written permission (Nov 30, 2026). Prof. Derek Black suggested Written vs. real.
13. The companion: a Chrome extension checks the handbook open in your tab, shows the passage, page and law, and drafts the note.
14. How the AI works: every passage it decided is counted. CA and IL shown. Defiance 8 of 8 is below its 10-call minimum; see /judges.

Re-rendered Dec 22, 2026 (job btbx1 078): footers now "n / 14"; card 7 no longer says Z3 must agree (the live /judges steps
don't use Z3 as a gate); card 14 is new, from the live /judges coverage table. Numbers re-checked against /api/v1/stats and /judges.
Old PNGs kept in _before-078/.

## Upload order (FRONTIER and GenHacks)
1 (cover) · 2 · 13 (extension) · 3 · 5 · 7 · 14 · 8 · 4 · 6 · 9 · 10 · 11 · 12

## Paste-ready captions (all ≤140 characters; use these on Devpost)
- card-01.png — 120 school documents print a rule that appears to conflict with state law. Found in the text of 2,082 documents from CA, IL, MN and OK.
- card-02.png — Every finding shows the exact sentence, its page and the law. A link to the school's own file, the day I read it.
- card-13.png — The companion: a Chrome extension checks the handbook open in your tab, shows the passage, page and law, and drafts the note.
- card-03.png — A note you can send. It writes a short note to the school: the quote, the page, the law and a link. I don't send anything.
- card-05.png — Paste any handbook link. Checked live. About a minute.
- card-07.png — AI reads. Code decides. Search picks passages, Claude Haiku fills a form, code checks every answer. Can't tell is never a clear finding.
- card-14.png — How the AI works: every passage it decided is counted. CA and IL shown. Defiance 8 of 8 is below its 10-call minimum; see /judges.
- card-08.png — Tested on hidden answer keys: 20 of 21, 18 of 20 (California recess), 22 of 22, 21 of 22 (Illinois play time).
- card-04.png — Type your school. See its handbook. Search about 2,000 school documents by school, district or city.
- card-06.png — Ask in plain words. Get the sentence. The answer only quotes handbook text that was actually read.
- card-09.png — Written vs. real: of 45 CA schools whose handbook lists defiance suspension, 9 reported one. That doesn't prove the handbook caused it.
- card-10.png — Explore every finding. Download the rows (861 findings at 561 schools, CSV).
- card-11.png — Text pulled from 2,082 documents in four states (CA 1,291 / 76, IL 388 / 30, MN 296 / 9, OK 107 / 5). Map shown: California.
- card-12.png — Cassie Creswell, Illinois Families for Public Schools, quoted with her written permission (Nov 30, 2026).

## GenHacks only: number cover first (job btbx1 083, Dec 22)
GenHacks gets 15 images: `card-00-genhacks-cover.png` first (one huge real number on brick red, all text inside the middle 75%,
playbook P11), then the FRONTIER order above. Source: `docs/gallery/genhacks-cover/` (cover.html + make.mjs). Captions and
order: `docs/genhacks-paste.txt`. The other 14 cards are re-rendered for GenHacks with "n / 15" footers in that order (`public/devpost-gallery/genhacks/`,
`make-renumbered.mjs`); FRONTIER uses these same 15 images (job btbx2 089).
- card-00-genhacks-cover.png — I pulled the text from 2,082 school documents, most of them handbooks. 120 print a rule that appears to conflict with state law.

## Result card in, card 08 out (job btbx1 091, Dec 23). This order wins over the lists above, for both events
Cover · 1 · **15-result** · 2 · 13 · 3 · 5 · 7 · 14 · 4 · 6 · 9 · 10 · 11 · 12. Captions: `docs/frontier-paste.txt`, `docs/genhacks-paste.txt`.
- genhacks/card-15-result.png — Plain AI found 40 of 44 conflicts, By the Book 28. Flags right: 45 of 74 vs. 28 of 28, but By the Book's had already passed two AI readers.
- Source: `genhacks-cover/result.html` + `make-result.mjs` (numbers from `public-data/live/whole-v2.json`); also `public/devpost-gallery/result-1280x720.png`.
- card-08 moved to `genhacks-cover/retired/`: Devpost sets stay at 15, and card 14 already shows the same four test scores.
- Cards 02, 13, 03, 05, 07, 14 had only their "n / 15" number repainted (`renumber-pixels.mjs`).

## Card 01 quotes the law word for word (job btbx1 640, Dec 23)
- Both copies of card-01.png now show the full sentence of § 49056(a)(4)(A) from `engine/laws/edc-49056.md`. The old text was shortened without saying so. Same size, nothing else changed.
- GenHacks and FRONTIER caption: Charles F. Brown Elementary, page 19, read from the school's own file, beside the exact words of California Education Code § 49056.
- Source: `genhacks-cover/repaint-card-01-law.mjs`. The card's own HTML (MacBook only) still has the old text, so run this script after any re-render.
