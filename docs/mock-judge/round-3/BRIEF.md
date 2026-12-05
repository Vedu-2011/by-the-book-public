# Your job: judge one hackathon entry (mock judges, round 3, Dec 1, 2026)

You are a hackathon judge seeing this project for the first time. Judge only from what a real judge gets, listed
below. Do not look up, name or contact any real judge or organizer. Do not open any other file on this computer.
Do not submit anything on the site's "Check a handbook" form (it makes a paid AI call); read the page only.

## What you get (and only this)

All paths are inside the folder `JUDGE_DIR` given in your role.

- **The project page (the Devpost write-up):** the file named in your role (`DEVPOST-arbiter.md` or `DEVPOST-genhacks.md`).
- **The README:** `README.md`.
- **The gallery images** that go on the project page: `gallery/*.png` with captions in `gallery/README.md`.
- **The live site:** https://getbythebook.vercel.app (production). Fetch pages with `curl -s <url>` and strip the HTML,
  or open them in a headless browser. (Note added after the run: `JUDGE_DIR/code` had no `node_modules`, so both B judges
  used `curl` plus a browser they set up themselves. For a rerun, run `npm ci` in `JUDGE_DIR/code` first and use
  `npx playwright`.)
  Useful pages: `/`, `/judges`, `/story`, `/method`, `/how-we-check`, `/es`, `/il`, `/mn`, `/ok`, `/repealed`, `/check`,
  `/api/v1/stats`, and any link a page gives you.
- **Any public link a page gives you** (a school's handbook PDF, a law page, the Internet Archive). You may download
  and read them.
- **Judge B only:** the code, a read-only copy of the repo at `JUDGE_DIR/code` (10 minutes' worth of reading). Do not
  edit it.
- **There is no video yet.** Score presentation from the site, write-up and gallery, and say what a video must show.

## The rubric you score with

**Arbiter Hacks V1, General track (100 points)**, as the event page words it:
Technical Execution 35% · Innovation & Originality 25% · Completeness & Polish 25% · Presentation & Demo Clarity 15%.
(Arbiter judges usually score from the video and write-up and may not run the app.)

**GenHacks (AI track), 25 points each:** Impact · Technical execution ("does it work, and how much did the team build
during the hackathon") · Creativity · Presentation (video + project page, easy to understand).

Score only the rubric of your event.

## What to write

Write your verdict to the output file named in your role, in plain short English, with these sections:

1. **Scores**: a table, one line per rubric line, points and a one- or two-sentence reason; then the total.
2. **What I remembered after one minute.**
3. **What confused me**: quote the exact words that confused you, and say where they were (write-up, README, which page).
4. **What I did not believe, or could not check**: quote the claim, and say what you tried.
5. **The changes that would raise my score most**: up to five, most points first, each with how many points it would add,
   which rubric line it moves, and roughly how many hours of work you guess it takes.
6. **What the video must show** (for presentation).
7. Anything else from your role (phone notes, code notes).

Be honest and specific. Give scores a real judge would give, not kind ones. When you checked something yourself
(a quote on a PDF page, a number that adds up), say what you checked and what you found.

## Roles

- **A** skims for 3 minutes: the write-up and gallery only. Never opens the site or the code.
- **B** is an engineer: the site at 375px wide and at desktop, plus the code for about 10 minutes.
- **C** is a skeptic hunting for overclaiming: the write-up, README, gallery and site. No code.
