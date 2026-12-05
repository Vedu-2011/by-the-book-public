# Live production QA — November 27, 2026 (Claude Code, lane claude-b)

Target: https://getbythebook.vercel.app (main at 82f1e049). Checked at phone size (375×812) and projector size
(1920×1080) with headless Chromium. Fixes are on `next` only. Main changes only when Vedhanth says "merge".

## What I checked

- **19 routes × 2 sizes**: home, a CA school, a CA school with both laws, an IL school, a district, the /rule pages, /map,
  /il, /check, /method, /data, /story, /es, /es schools, and a made-up path.
  - Every page returned 200; the made-up path gave a proper 404 page.
  - Every load took under 0.9 s.
  - axe: 0 violations. No sideways scrolling. Every focused control showed a focus ring.
- **Search** (home): "Parkside" lists California schools first, then Illinois ones. Clicking a result opens the school.
- **One real check** on /check with the Capri example (PAID-API LOCK taken and released):
  - The answer came in 2.1 s with one API call (200). It is the published example, so the cost is about $0.
  - Result: 2 clear passages, page 22 (defiance) and page 31 (recess).
- **Downloads** on /data: all return 200.
- **Share images**: the hashed image links in the pages' meta tags return 200. The bare /opengraph-image path is 404,
  which is expected.
- **Other**: favicon 200. /story is marked noindex on purpose.

## Found and fixed (merged into next)

| # | Where | What was wrong | Fix |
|---|---|---|---|
| 1 | `/` at 1920 | Typing in the search box pushed the "1,795 handbooks read" headline about 500 px down. | On wide screens the results open as a dropdown over the page. The headline moves 0 px, checked at 1920 and 375. Phone behaviour is unchanged. |
| 2 | Capri share image | The link preview showed the defiance code line "B= Defiance of authority R= Conference, …" rather than the recess sentence. | A school's share image picks a clear finding, recess first (`shareFinding` in lib/ui/laws.ts). Illinois share images use the same picker. |
| 3 | `/check` result (Capri) | The defiance code line was listed before the recess sentence (the list was in page order). | Results list recess first, then other laws, each in page order (`leadLawFirst`), the same order as a school page. |
| 4 | `/check` result | "We read 80 pages. Only the first 80 pages were read." said the same thing twice. | A long file now shows only "Only the first 80 pages were read." |
| 5 | `/rule/*` pages | Links say "Recess can't be taken away as punishment", but the page they opened was titled "Recess cannot be denied except for immediate safety threats". | The law page heading and tab title use the same plain name as the links. |
| 6 | `/il`, `/map` county tables (phone) | Rows for counties with no handbook read were twice as tall, because "Not read yet" wrapped in the last column. On a phone that column is scrolled out of view, so the rows just looked broken. | That cell no longer wraps. |
| 7 | `/story` last step (on next, not on production) | The new Oklahoma draft card made "What I check next" one row longer. The step no longer fit the 1080 frame (1134 px), so the e2e test failed. | The strip's intro is one line and the list is a little tighter. The step is 1080 again. |
| 8 | tests | Two fixture e2e specs still expected the formal card title as the heading. | Updated to the plain names. |

## Left for other lanes

| Where | What | Who |
|---|---|---|
| `/story`, `/method` "What I check next" | Draft cards from new states (Oklahoma) show their full card title, with no short name and no state name. They need `laws.short.<id>` and the state name in en + es. | lead (en) + Codex (es) |
| `/check` result | The file title reads "student handbook" in lowercase (it comes from the PDF itself). Cosmetic. | lead (api/check) |
| `/data` | The intro says "Everything the site shows about California schools". Illinois has no download yet. | planner decides |
| `/` "How it works", school "Laws we check", `/check` intro | Copy says "We…", but the house rule is "I". These are en + es copy changes. | planner decides, then Codex (es) |
| `/robots.txt`, `/sitemap.xml`, `/icon.svg` | 404. Not needed for judging; robots and a sitemap help search engines find school pages. | lead (shared app files) |
| Illinois share image | A long handbook file title fills the card. Cosmetic. | later |
| production | Items 1–7 reach judges only after the next → main merge. | Vedhanth says "merge" |

## Not checked

- Real phones and Safari (headless Chromium only).
- A real check on a handbook that isn't a published example (that would spend credit).
- Lighthouse on production.
