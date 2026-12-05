# Judge review — Codex — November 26, 2026

Reviewed `origin/next` at `4402c96a` in the claude-c lane. I built the app and inspected the home page, search, the Capri and Rosemary school pages, Campbell Union district page, `/check`, both rule pages, `/map`, `/method`, and `/data`. The production build passed. The only build warning was the missing `metadataBase` described below. I did not submit a handbook check because it calls the paid live checker and consumes the shared daily quota. I checked the internal links exposed on the home page; all returned HTTP 200. I found six issues worth fixing; I did not pad the list to ten.

Point costs below are rough judge-impact estimates on a 100-point score, not a score prediction, and overlap. Most affect completeness/polish or presentation.

## Problems, ranked by likely point cost

1. **Social cards resolve to localhost in the generated HTML** — *~2–4 points; presentation/polish.* In `app/layout.tsx`, metadata has no `metadataBase`; the build warns about it. The generated home HTML sets both `og:image` and `twitter:image` to `http://localhost:3000/opengraph-image?...`. A judge opening a shared link may see no image because that host is the developer's machine, not the deployed site. **See it:** run `npm run build`, inspect `.next/server/app/index.html` for `og:image`, or view the built page's `<head>`; the URL is `localhost:3000`.

2. **The methodology count is dated a day before the published snapshot** — *~1–3 points; completeness/polish.* `/method` says 1,381 handbooks and 74 findings were “Counted by the pipeline on Nov 25, 2026.” The home page, `/data`, README, and `public-data/live/index.json` date the same published counts to Nov 26; the JSON says `generatedAt: 2026-11-26T22:25:20.973Z`. This makes the evidence trail look stale or unsynchronized even though the values agree. **See it:** open `/method` → “How many schools we could check,” then compare the date on `/data` or the home page.

3. **Raw filenames are displayed as handbook titles** — *~1–3 points; completeness/polish.* On Rosemary (`/school/43693936046676`) → “Handbooks we read,” entries include `Microsoft Word - ParentBook_cover_2018-19_final.docx` and `parent-handbook_2023-24_with-forms-english.pdf`. These look like ingestion artifacts and undermine the otherwise careful, public-facing evidence presentation. **See it:** open the Rosemary route and scroll to “Handbooks we read.”

4. **Devpost says each result links to the school's handbook, while the evidence can be district-wide** — *~1–3 points; completeness/presentation.* `docs/DEVPOST.md` says “Each result links back to the school's handbook.” On the Campbell district page, the evidence is explicitly a district handbook and counts for all 12 schools; the school page similarly labels the source “District handbook.” The underlying evidence is traceable, but that Devpost wording implies a school-specific book for every result. Say “school or district handbook” consistently. **See it:** compare `docs/DEVPOST.md` → “What it does — Arbiter Hacks” with `/district/4369393` → “Handbooks we read” and `/school/43693936046536`.

5. **The demo's interactive check is quota-limited and costs a live model call** — *~1–3 points; technical/completeness.* The judge guide's step 3 asks the judge to select Capri and press **Check it**. The page says checks count toward a daily limit; the API allows 3 per visitor and 100 total per day, and the route calls the configured checker. So the showcase path can consume shared quota or fail after the quota is exhausted, unlike the static evidence pages. Keep a non-consuming result/demo path ready for judging, or make the live-call cost and fallback clear in the guide. **See it:** follow `docs/JUDGE-GUIDE.md` step 3 on `/check`; do not press the button if you need to preserve quota.

6. **“74 handbooks” and “367 results” use different units and need a clearer bridge** — *~1–2 points; completeness.* The home page and README headline 74 handbooks with a clear match. `/data` lists 367 finding rows; `/rule/recess-punishment` breaks that into 309 clear and 58 possible school results. The pages do explain that one district handbook may count for multiple schools, but a judge has to connect that explanation to the headline and CSV. A one-line definition on `/data` (“74 distinct source handbooks; 367 school-level finding rows”) would prevent the 74/367 figures from looking contradictory. **See it:** compare the home-page count, `/data`'s CSV description, and the recess rule's clear/possible counts.

### Claims, wording, numbers, links, and speed

- I found no material unsupported legal claim in the reviewed pages. The app repeatedly qualifies the finding as “appears to conflict,” shows the source and law, and says it is not legal advice. The “12 of 12 schools” district statement is supported on the page by its explicit note that the district handbook counts for every school there.
- The 1,381 / 74 / 7,680 counts agree between the home page, README, Devpost, and published index; the mismatch I found is the `/method` date above. The 367 total also equals 309 clear plus 58 possible; it is a different result unit from 74 distinct handbooks.
- I did not find a broken internal link in the home page navigation or the reviewed judge paths. I did not exhaustively verify every external archive/source URL.
- No slow page stood out in this local review. The route transitions and internal links responded promptly; I did not run a performance trace or test the live model call.

## Five things that impress most

1. **Evidence is inspectable.** The school result puts the exact sentence, page number, handbook year, reading date, and official law beside one another.
2. **Uncertainty is visible.** “Clear,” “Possible,” “Nothing found,” and “Still being checked” are distinct states; the defiance rule is explicitly marked as a draft rather than quietly presented as evaluated.
3. **The design has a coherent point of view.** The editorial paper-and-document visual language makes the source quote feel central and supports a strong first impression without looking like a generic dashboard.
4. **The project publishes its limits and data.** `/method` explains coverage gaps and the pipeline; `/data` offers downloadable outputs; the benchmark distinguishes AI keys from the person-labeled practice set.
5. **The timeline adds useful historical evidence.** The Campbell Union page links saved Archive captures and places them around the law's effective date, which makes the demo memorable and easy to verify.
