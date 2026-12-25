# By the Book — shot list for the demo video

> This is the record of the published video, so it keeps the number the video says. Since Dec 25, 2026 the right line is: the text of
> 2,082 school documents, most of them handbooks (3 spam pages were taken out). The 120 did not change.

Goes with `docs/SCRIPT.md`. Clips were recorded from **production** (https://getbythebook.vercel.app) on **Dec 17, 2026**
with Playwright at **1440×900**, 30 fps, light mode, no mouse pointer. Files (outside git, hidden from `git status`):
`~/Hackathons/GenHacks/_video/clips/<name>.mp4`, plus `<name>.png` = the clip's last frame.

Re-record one clip: `node ~/Hackathons/GenHacks/_video/record-clips.mjs <name>` (no name = all clips; it uses the
Playwright install in `_worktrees/genhacks--claude-e`). No clip makes an AI call: the /check sample answers from saved results.

| # | Clip | Length | What it shows | Script line | Re-record after |
|---|---|---|---|---|---|
| 1 | `c03-page-picture` | 15 s | Home → the real page 19 picture with the sentence boxed in red (zoom/crop to the box in the edit) | Opening quote, and the closing line | — |
| 2 | `c02-home-example` | 19 s | Home example card: handbook quote, then § 49056 law text and “appears to conflict” | The law line | — |
| 3 | `c01-home-open` | 11 s | Home first screen: “120 school handbooks…”, 2,085 / 120 | “I built By the Book…” | tab3 (/ask) if it adds a nav item or home block |
| 4 | `c04-school-page` | 19 s | Charles F. Brown Elementary school page: rule, “appears to conflict”, page picture, law | “Every finding shows…” | **tab4 (written vs real)** — the school page gets a suspension note; **tab3** if school pages get an Ask box |
| 5 | `c06-check-sample` | 32 s | /check → click the Charles F. Brown sample → saved answer → logic panel (“4 made-up students”, TypeScript + Z3 agree) | “AI reads, and code decides…” (use 0:08–0:32) | — |
| 6 | `c08-method-accuracy` | 18 s | /method scrolled to the accuracy section | Accuracy numbers | **tab4** — it adds a /method line |
| 7 | `c05-search` | 13 s | Typing “Mother Lode” into Find a school → school page | “Type your school…” | tab3 if search results change |
| 8 | `c09-spanish` | 22 s | /es home, then the same school page in Spanish | “The site works in Spanish” | **tab4** (Spanish school page gets the note too); tab3 if Ask is added in Spanish |
| 9 | `c10-illinois` | 13 s | /il state page | Expert quotes (put the quote text on screen over it) | — |
| 10 | `c12-repealed` | 10 s | /repealed: handbooks still citing the repealed recess law | “Next…” line (or use c11) | — |
| 11 | `c11-map` | 11 s | /map California county coverage | Spare / “Next…” line | — |
| 12 | `c07-how-we-check` | 29 s | /how-we-check, scrolled in 4 stops | Spare for the “code decides” section | — |
| 13 | `c13-judges` | 10 s | /judges 60-second guide | Spare | — |
| 14 | `c14-api` | 5 s | /api/v1/stats raw JSON (four states) | Spare for “built with” | — |

## New clips to add once other lanes land

- **`c15-ask`** — after tab3 merges `/ask` to production: type a plain question (“Can they take away recess?”) on the
  Charles F. Brown handbook and show the exact sentence that comes back. Then the script's “Next” line can say Ask is live.
  Add it to `record-clips.mjs` (the page selectors aren't known yet) and **check it makes no paid AI call first**, or take the
  PAID-API LOCK and note the cost.
- **`c16-written-vs-real`** — after tab4 merges to production: the school page's suspension note for a school with a
  defiance finding. Then the “Next” line becomes a “Now” line: “Each school page now shows its real suspension numbers.”
- If either lands after Arbiter's Dec 20 upload, keep the Arbiter video as is and cut a v2 for FRONTIER//26 and
  GenHacks.

## Edit notes

- On-screen text for the two expert quotes (exact words from `docs/SOURCES.md`, with name and title).
- End card: `getbythebook.vercel.app` and `github.com/Vedu-2011/by-the-book-public`.
- Captions: burn in or upload an .srt; the old `docs/video/captions.srt` is out of date (old numbers), don't reuse it.
- Final length 2:05–2:55 (Arbiter needs 2–3 min; GenHacks max 3:00).
