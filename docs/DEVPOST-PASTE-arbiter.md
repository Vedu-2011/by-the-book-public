# Arbiter Hacks V1 — paste guide, field by field

Deadline: **Sun Dec 20, 2026, 9:00 PM PST** (read on the live Overview page, Dec 17). Late entries are not judged.
Do not submit until Vedhanth says so. Every number below comes from `DEVPOST-arbiter.md`, which the number checker scans.

## Before you start (all three are required — missing the repo or the video makes the entry ineligible)

- [ ] Video uploaded to YouTube (unlisted is fine) or Vimeo, **2 to 3 minutes**, showing the app working. Script: `docs/SCRIPT.md`.
- [ ] Public repo opens without logging in: https://github.com/Vedu-2011/by-the-book-public
- [ ] Track picked on Arbiter: **General Track** (not the waste theme track). One submission per team, one track only.

## Fields

**Project name**

```
By the Book
```

**Elevator pitch / tagline** (15 words; Devpost limit 200 characters)

```
Finds handbook rules that appear to conflict with state law, then drafts your note.
```

Other options (all 14–15 words, all keep "appear(s) to"):
- "Finds school handbook rules that appear to break state law and drafts your note." (14)
- "Checks school handbooks against state law and drafts a note to fix what appears wrong." (15)

**Track** — General Track

**About the project** — copy everything in `docs/DEVPOST-arbiter.md` from the line `**Earlier projects by me:**` (just under `## What it does`) down to the end of the file, exactly as written (the line starts: `**Earlier projects by me:** Owed — Best Education & Social Impact, BUILD 4 ALL · Second Look …`). Skip the title, the hidden planner note and the links line above it (those links go in the fields below). Each `<!-- IMAGE: file.png -->` marker is a spot to upload that picture in Devpost's editor (files in `docs/devpost-inline/`; delete the marker text after uploading). Do not paste the marker comments themselves.

**Built with** (type each one as a tag)

```
typescript, next.js, react, tailwindcss, shadcn-ui, zod, anthropic, claude, z3, pdf.js, vitest, playwright, vercel, upstash, redis
```

**"Try it out" links**

```
https://getbythebook.vercel.app/
https://getbythebook.vercel.app/judges
https://github.com/Vedu-2011/by-the-book-public
```

**Video demo link**

```
<paste the YouTube or Vimeo link here after upload>
```

**Image gallery** — upload all cards from `GenHacks/_video/gallery-v2/` (the designed cards, in file-name order); captions are in that folder's captions file. If gallery-v2 is not finished, say so to the planner before submitting: the old Dec 5 screenshots in `docs/gallery/devpost/` show an earlier home page and must not be used. The 5 pictures inside the write-up (`docs/devpost-inline/`, taken from the live site Dec 19) go in the text, not the gallery.

## Last checks right before submitting

- [ ] Open https://getbythebook.vercel.app/api/v1/stats. The four `handbooksRead` values should still add up to 2,082 and `handbooksWithFindings` to 120. If not, stop and ask the builder to rerun `scripts/check-doc-numbers.ts`.
- [ ] Open the video link in a private window: it plays and is 2:00–3:00 long.
- [ ] Open the repo link in a private window: it loads without logging in.
- [ ] Re-read the Arbiter Overview and Rules pages once more for last-minute changes.
