"""Builds docs/frontier-paste.txt (+ public copy) from docs/DEVPOST-frontier.md (job btbx2 089).
Run from the repo root after any FRONTIER write-up change: python3 docs/gallery/genhacks-cover/make-frontier-paste.py
FRONTIER uses the same 15 images as GenHacks (number cover first, cards with "n / 15" footers; none name an event)
but its own tagline (playbook P11c: a new tagline per event) and its own captions for the cover."""
import re, shutil

TAGLINE = ("Text pulled from 2,082 school documents; 120 print a rule that appears to conflict with state law. "
           "A parent would have to read every page to find one, so By the Book shows the sentence and the law.")
assert len(TAGLINE) <= 200, len(TAGLINE)

GALLERY = [
    ("card-00-genhacks-cover.png", "I pulled the text from 2,082 school documents in CA, IL, MN and OK. 120 print a rule that appears to conflict with state law."),
    ("genhacks/card-01.png", "Charles F. Brown Elementary, page 19, read from the school's own file, beside the exact words of California Education Code § 49056."),
    ("genhacks/card-15-result.png", "Plain AI found 40 of 44 conflicts, By the Book 28. Flags right: 45 of 74 vs. 28 of 28, but By the Book's had already passed two AI readers."),
    ("genhacks/card-02.png", "Every finding shows the exact sentence, its page and the law, with a link to the school's own file and the day I read it."),
    ("genhacks/card-13.png", "A Chrome extension checks the handbook open in your tab, shows the passage, page and law, and drafts the note."),
    ("genhacks/card-03.png", "By the Book fills in a short note you can send, with the quote, the page, the law and a link. I don't send anything."),
    ("genhacks/card-05.png", "Paste any handbook link and it gets checked live in about a minute."),
    ("genhacks/card-07.png", "Search picks passages, Claude Haiku fills a form, and code checks every answer. Can't tell is never a clear finding."),
    ("genhacks/card-14.png", "How the AI works: every passage it decided is counted. CA and IL shown. Defiance got 8 of 8, below its 10-call minimum. See /judges."),
    ("genhacks/card-04.png", "Search about 2,000 school documents by school, district or city."),
    ("genhacks/card-06.png", "Ask in plain words, and the answer only quotes handbook text that was actually read."),
    ("genhacks/card-09.png", "Written vs. real: of 45 CA schools whose handbook lists defiance suspension, 9 reported one. That doesn't prove the handbook caused it."),
    ("genhacks/card-10.png", "Look through every finding or download the rows (872 findings at 572 schools, CSV)."),
    ("genhacks/card-11.png", "Text pulled from 2,082 documents in four states (CA 1,291 / 76, IL 388 / 30, MN 296 / 9, OK 107 / 5). Map shown: California."),
    ("genhacks/card-12.png", "Cassie Creswell, Illinois Families for Public Schools, quoted with her written permission (Nov 30, 2026)."),
]
for _, cap in GALLERY:
    assert len(cap) <= 140, cap

src = open("docs/DEVPOST-frontier.md", encoding="utf-8").read()
story = re.sub(r"<!--.*?-->\n?", "", src, flags=re.S)
story = re.sub(r"^# By the Book — FRONTIER//26 \(SHIP\)\n+", "", story.lstrip("\n"))
story = re.sub(r"\n{3,}", "\n\n", story).strip() + "\n"

gallery = "\n".join(f"{i}. {f} — {c}" for i, (f, c) in enumerate(GALLERY, 1))
out = f"""FRONTIER//26 — By the Book — exact text to paste (made by job btbx2 089; rebuild with docs/gallery/genhacks-cover/make-frontier-paste.py)
Deadline Thu Dec 24, 2026, 8:45 PM PT. Feature freeze 7:45 PM PT. Submit only when Vedhanth says so.
Source of the story: docs/DEVPOST-frontier.md (HTML comments and the title removed).

===== PROJECT NAME =====
By the Book

===== TAGLINE / ELEVATOR PITCH ({len(TAGLINE)} of 200 characters; new for FRONTIER: number first, one user, one problem) =====
{TAGLINE}

===== TRACK =====
SHIP — Buildathon (pick only this one; the write-up names it in line 1)

===== TEAM (if the form asks) =====
Vedhanth Mellamputi (solo): research, data pipeline, code, video

===== BUILT WITH (one tag each) =====
typescript, next.js, react, tailwindcss, shadcn-ui, zod, anthropic, claude, z3, pdf.js, vitest, playwright, vercel, upstash, redis

===== TRY IT OUT LINKS =====
https://getbythebook.vercel.app/
https://getbythebook.vercel.app/judges
https://github.com/Vedu-2011/by-the-book-public

===== VIDEO (YouTube or Vimeo, embedding ON) =====
File: GenHacks/_video/out/by-the-book-FINAL-v2b.mp4 (2:41; the extension acts in the first 10 s). v2 with one line cut (job 097c).
Captions: GenHacks/_video/out/captions-v2b.srt · Thumbnail: GenHacks/_video/out/by-the-book-FINAL-v2b-thumb-1280x720.png
Link (unlisted, embedding ON, uploaded Dec 23 11:30 PM PT): https://youtu.be/6a_2_iqjd9c
The same link is already in the story below.
CHECK the FRONTIER length cap on the page (blocked to bots). The story's Presentation line describes v2.

===== GALLERY (15 images; upload in this order; caption after the dash) =====
Files: https://getbythebook.vercel.app/devpost-gallery/<file> (live after the Thu Dec 24 9 AM deploy).
Same images as GenHacks: the number cover, then the copies with "n / 15" footers. Do NOT upload the old "n / 14" cards.
{gallery}
Cover / thumbnail (if asked): card-00-genhacks-cover.png (it names no event)

===== ABOUT THE PROJECT (paste everything below this line) =====
{story}"""
open("docs/frontier-paste.txt", "w", encoding="utf-8").write(out)
shutil.copy("docs/frontier-paste.txt", "public/devpost-gallery/frontier-paste.txt")
print("tagline", len(TAGLINE), "chars · story", len(story), "chars · gallery", len(GALLERY))

# ---- docs/FRONTIER-UPLOAD-PACKET.md (job btbx1 088): the same text, in upload order, plus the checks ----
PROD = "https://getbythebook.vercel.app"
gallery_rows = "\n".join(
    f"| {i} | `public/devpost-gallery/{f}` | {c} | {len(c)} |" for i, (f, c) in enumerate(GALLERY, 1))
packet = f"""# FRONTIER//26 upload packet — By the Book (SHIP track)

Made by `docs/gallery/genhacks-cover/make-frontier-paste.py` (job btbx1 088). Do not edit by hand: change
`docs/DEVPOST-frontier.md` or the script, then rerun it. Same text as `docs/frontier-paste.txt`.
**Deadline Thu Dec 24, 2026, 8:45 PM PT. Freeze 7:45 PM PT. Submit only when Vedhanth says so.**

## Before you start (planner, Thu afternoon)

1. The Thu Dec 24 deploy of `next` to production is done (the gallery URLs and `/judges` round 3 need it; see "Links").
2. The public repo copy is refreshed from the same commit (`bash scripts/public-copy.sh <ref> <empty folder>`, scan
   passes, then publish). Today it is from Dec 22 and has no `docs/EVAL.md`, `scripts/eval.ts` or
   `data/bench/whole-handbook-v2/`, which the write-up points to.
3. Done: the video is on YouTube (unlisted, embedding ON): https://youtu.be/6a_2_iqjd9c. It is already in the story below.
4. On the form, CHECK: the video length cap (ours is 2:41), any extra questions, whether a thumbnail is asked for.

## 1. Project name

```
By the Book
```

## 2. Tagline / elevator pitch ({len(TAGLINE)} of 200 characters, number first)

```
{TAGLINE}
```

## 3. Track

SHIP — Buildathon (only this one).

## 4. About the project (paste everything inside the box)

~~~~markdown
{story}~~~~

## 5. Built with (one tag each)

```
typescript, next.js, react, tailwindcss, shadcn-ui, zod, anthropic, claude, z3, pdf.js, vitest, playwright, vercel, upstash, redis
```

## 6. Links

Try-it-out links for the form: `{PROD}/` · `{PROD}/judges` · `https://github.com/Vedu-2011/by-the-book-public`

Every link in the write-up, checked Dec 23, 2026 (~3 AM PT, logged out, `curl -L`):

| Link | Today | After the Thu deploy |
|---|---|---|
| `{PROD}/` (home), `/judges`, `/check`, `/check?example=clear`, `/data`, `/data/calls.json`, `/repealed`, `/explore` | 200 | 200. `/judges` gains the round-3 table only after the deploy |
| `{PROD}/school/09619296005599`, `/school/36750696037246`, `/school/43693936046536` | 200 | 200 |
| `{PROD}/by-the-book-extension.zip` (the extension) | 200 | 200 |
| Charles F. Brown handbook PDF (core-docs.s3…) | 200 | 200 |
| `github.com/Vedu-2011/by-the-book-public` + `docs/BASELINE.md`, `CREDITS.md`, `SOURCES.md`, `EXTENSION.md`, `public-data/live/index.json`, `bench.json`, `states/il/bench.json` | 200 | 200 |
| `github.com/Vedu-2011/by-the-book-public/blob/main/docs/EVAL.md` | **404** | 200 **only after the public copy is refreshed** (step 2 above) |
| `slate.com/technology/2026/09/recess-high-school-teenagers-learning.html` (added Dec 23, ~2:20 PM PT) | 200 | 200 |
| `aclutx.org/press-releases/aclu-texas-finds-51-…` and `brightmine.com/us/products/automated-handbook-management/` (added Dec 23, ~3:15 PM PT) | 200 | 200 |
| `leginfo.legislature.ca.gov` § 49056 | 403 | 403 to scripts = bot block, not a dead link; opens in a browser |
| `{PROD}/devpost-gallery/…` (15 images) | 404 | 200 (files are on `next`) |

## 7. Video

- File: `~/Hackathons/GenHacks/_video/out/by-the-book-FINAL-v2b.mp4` · 2:41 (161.5 s) · 1920x1080 · 27.8 MB. This is v2 with one sentence cut (job 097c, Dec 23): the line saying every law is tested before it is shown, which was not true for Minnesota and Oklahoma then. His own voice, cut at the pauses; nothing re-recorded. GenHacks uses the same v2b file.
- Captions: `~/Hackathons/GenHacks/_video/out/captions-v2b.srt`
- Thumbnail: `~/Hackathons/GenHacks/_video/out/by-the-book-FINAL-v2b-thumb-1280x720.png` (1280x720, same picture as v2)
- NO AI voice: v2b is the v2 cut with one of his sentences taken out; nothing to re-record for this upload.

## 8. Gallery (15 images, upload in this order; card-00 first)

Folder: `public/devpost-gallery/` in this repo (also `{PROD}/devpost-gallery/<file>` after the deploy). Every file is
1500x1000 (3:2, Devpost's ratio), PNG, 128–453 KB (under 5 MB), and its "n / 15" footer matches its place below
(checked by eye, Dec 23). Do NOT upload the old `card-NN.png` files in the folder root: they say "n / 14".
Changed Dec 23 (job btbx1 091): the result card `card-15-result.png` is new at 3, every card after it up to 9 moved one
place later, and card 08 is out (its numbers are on card 14). `result-1280x720.png` is a spare copy, not for this list.
Changed again Dec 23 (job btbx1 600): `card-04.png` (10 in the list) shows the search on the redesigned home page. Same
place, same caption. If the older one is already uploaded, swap it.

| # | File | Caption (paste) | Chars |
|---:|---|---|---:|
{gallery_rows}

Cover / thumbnail (if the form asks): `public/devpost-gallery/card-00-genhacks-cover.png` (names no event).
"""
open("docs/FRONTIER-UPLOAD-PACKET.md", "w", encoding="utf-8").write(packet)
print("packet", len(packet), "chars")
