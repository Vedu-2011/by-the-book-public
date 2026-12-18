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

**Elevator pitch / tagline** (Devpost limit 200 characters)

```
I read 2,085 public school handbooks. 120 print a rule that appears to conflict with state law. Every finding shows the sentence, the page and the law.
```

**Track** — General Track

**About the project** — copy everything in `docs/DEVPOST-arbiter.md` from the line `## What it does` down to the end of the file, exactly as written. Skip the title, the hidden planner note and the links line above it (those links go in the fields below).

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

**Image gallery** — upload from `docs/gallery/devpost/` (1600×900 production screenshots). Upload all seven in file-name order (`01-home-first-screen.png` to `07-method-table.png`); captions are in that folder's `README.md`. These were taken Dec 5 before the polish release, so the home picture shows the earlier example. If the new video clips are ready, a still from `GenHacks/_video/clips/` of today's home page can go first.

## Last checks right before submitting

- [ ] Open https://getbythebook.vercel.app/api/v1/stats. The four `handbooksRead` values should still add up to 2,085 and `handbooksWithFindings` to 120. If not, stop and ask the builder to rerun `scripts/check-doc-numbers.ts`.
- [ ] Open the video link in a private window: it plays and is 2:00–3:00 long.
- [ ] Open the repo link in a private window: it loads without logging in.
- [ ] Re-read the Arbiter Overview and Rules pages once more for last-minute changes.
