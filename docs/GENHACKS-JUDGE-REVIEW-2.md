# GenHacks — judge review, round 2 (By the Book)

Written Dec 22, 2026, ~11:30 PM PT, by lane btbx1 (job 083). Round 1 is `docs/GENHACKS-JUDGE-REVIEW.md` (26/40, job 072).
Freeze: **Sat Dec 26, 1:00 PM PT** (deadline 2:00 PM PT).

## What I looked at

- `next` was behind `main` (jobs 073, 078, 079 landed on main only). I scored **main + next merged** (branch `feat/083-review-2`),
  which is also what production shows today (prod = main 1817de148).
- Live site: /, /judges, /check, /repealed, /data, the extension zip and card-01: all 200 (curl, Dec 22 11:29 PM PT).
  /judges now names Claude Haiku 5.5 and has the 4 "How the AI works" steps.
- `docs/DEVPOST-genhacks.md` (14.9k characters after job 073).
- Video reviewed here: the v2 build (164.3 s, job 080). **The upload is now `GenHacks/_video/out/by-the-book-FINAL-v2b.mp4` (2:41, job 097c), the same picture minus one sentence.** Its stills at 0, 2.6, 5, 9 and 10 s show the
  extension on the Charles F. Brown handbook, then the "120 of 2,085" number from 8 s. **Not uploaded yet.**
- Gallery: `public/devpost-gallery/card-01.png` … `card-14.png` and `docs/gallery/CAPTIONS-gallery-v2.md`.
- WINNER-PLAYBOOK rows P11–P14. Rubric text: same as round 1 (saved Nov 28 copy; the live page still blocks scripts).

## Scores now (3-minute skeptical judge)

| Criterion | Round 1 | Now | Why it moved / what still costs points |
|---|---:|---:|---|
| Impact | 8 | **8** | Same story, plus Dr. Ramstetter (AAP recess policy co-author) quoted with permission. Still no family or school has used it. |
| Technical execution | 7 | **8** | The AI is now visible on /judges (4 steps, model named, what it may not decide), 95% ranges under every score, a coverage table for every passage, the extension downloadable from the site. Still minus: the paired test is small (ranges overlap). Job 081 (100 whole handbooks) is running and could add +1 if it lands. |
| Creativity | 6 | **7** | Creativity section now sells the repealed-law finder, saved copies and Written vs. real, with links. |
| Presentation | 5 | **6** | Write-up cut to ~12k readable characters with one results table. Still: **no video link** (biggest single gap; needs Vedhanth's YouTube login), no GenHacks tagline written, card 1 is not a number card, and two stale lines ("13 designed cards", video description of the old cut). |
| **Total** | 26 | **29 / 40** | With the video uploaded: about 31. |

## P11–P14 (playbook ★ rows)

| Row | Score (0–2) | What I saw |
|---|---:|---|
| P11 number-first gallery + tagline, new per event | **1** | (a) Card 1 leads with "120" but on the cream page color, not a bold color, and text runs into the corners (brand + "1 / 14" top right) and the bottom strip (y≈880 of 1000) where Devpost puts the title. (b) No GenHacks tagline exists at all: only Arbiter's and FRONTIER's. (c) So no new tagline for this event either. |
| P12 tagline = one real user + one real problem | **0** | No GenHacks tagline to score. FRONTIER's names no user. |
| P13 one named prize in line 1 | **1** | Line 1 is the track (the CAD 50 track prize), but it also says "(also entered in Open)": two targets in the line that should name one. |
| P14 action in the first 10 s of the video | **1** | The v2 cut does it (extension checks a real handbook and drafts the note at 0–9 s). But it is not uploaded, the write-up describes the old opening ("opens on one real handbook sentence beside the law"), and it says "13 designed cards" (there are 14). |

## Top 3 fixes I am doing now (docs/site only, no new features)

| # | Fix | Rows | Files |
|---|---|---|---|
| 1 | **GenHacks paste file**: a new number-first tagline that names the user (a parent) and the problem; track prize as the one named target; every field in order; gallery upload order with the cover first; video field instructions for v2. | P11b/c, P12, P13 | `docs/genhacks-paste.txt` (new), `public/devpost-gallery/genhacks-paste.txt` |
| 2 | **GenHacks cover card**: one huge real number (120 of 2,085) on the project's brick red, all text inside the middle 75%, nothing in the corners or bottom strip. Same numbers as /api/v1/stats. | P11a | `public/devpost-gallery/card-00-genhacks-cover.png`, `docs/gallery/genhacks-cover/` (source), captions file |
| 3 | **Write-up stale lines**: line 1 names one prize; Presentation describes the v2 video (extension in the first 10 s, 2:44) and the 15-image gallery; 081 results added only if its output file exists before I finish. | P13, P14, Presentation | `docs/DEVPOST-genhacks.md` |

## Left for the planner / Vedhanth

1. **Upload the video** (now v2b, `by-the-book-FINAL-v2b.mp4`: action in the first 10 s, 2:41) with `captions-v2b.srt` and the v2b thumbnail, embedding ON,
   and paste the link. Still the largest Presentation gap. (NEEDS-VEDHANTH.)
2. Tick **Open** in "Sponsor / Special Prizes" on the form too, if the planner still wants it: the form choice is unchanged,
   only the write-up's line 1 now names one target.
3. Job 081's 100-handbook numbers: add to /judges, both write-ups and a gallery card once its output file is merged (see the
   handoff for what I found when I finished).
