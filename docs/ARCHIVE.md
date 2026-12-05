# Time machine — old saved copies from the Internet Archive

What it does: for every handbook link with a **clear** finding, it asks the Internet Archive's Wayback Machine which
copies of that exact link it saved over the years. It downloads each copy and checks whether the finding's exact
sentence is in it. **No AI is used.** The answer is plain text matching.

Built Nov 26, 2026 (lane claude-e, branch feat/time-machine). Code: `engine/archive/` (pure functions),
`scripts/archive/` (network + files), `tests/archive/`.

## The Archive's API (read Nov 26, 2026)
Source: the Wayback CDX Server README, https://github.com/internetarchive/wayback/tree/master/wayback-cdx-server
- Endpoint: `https://web.archive.org/cdx/search/cdx`. `url` is the only required parameter.
- `matchType` defaults to exact. We **only** use exact-link lookups. The planner found that whole-site lookups
  (`prefix`/`host`/`domain`) time out or answer "Temporarily Offline".
- `output=json` → a header row, then one row per capture. `fl=` picks fields from
  `urlkey, timestamp, original, mimetype, statuscode, digest, length`.
- `filter=statuscode:200` keeps only good captures. `collapse=digest` drops repeats, but **only adjacent ones**,
  so `parseCdx` also drops repeats of the same digest that aren't next to each other (it keeps the earliest).
- `timestamp` is `yyyyMMddhhmmss` (UTC). The README gives no rate-limit numbers. It recommends its pagination API
  for bulk work. Ours isn't bulk (78 lookups).
- Raw copy: `https://web.archive.org/web/<timestamp>id_/<original>`. The `id_` flag returns the file as the school
  served it, with no Wayback toolbar and no rewritten links. This flag is not in the CDX README. It is the Wayback
  Machine's standard URL form, and we checked it live: PDFs came back starting with `%PDF`, and web pages as the
  school's own HTML.
- People-facing link to a copy: `https://web.archive.org/web/<timestamp>/<original>` (this is the `archiveUrl` in
  each timeline).

## Terms and manners
- `https://web.archive.org/robots.txt` answered **404** on Nov 26, 2026, so there are no robots rules for it.
- Terms of use: https://archive.org/about/terms.php. The page is built by script, so we could not read it as text.
  The Archive's 2014 blog post on its terms (https://blog.archive.org/2014/12/30/update-to-terms-of-use/) says users
  agree their use is **noncommercial** and limited to **noninfringing / fair use**. By the Book is noncommercial. It
  publishes only the short flagged sentence (≤ 60 words, special rule 5) plus a link to the Archive's copy. It never
  republishes a whole handbook. Re-check the live terms page before any wider use.
- How we behave (`scripts/archive/fetch.ts`): talks to `web.archive.org` only, and refuses any other host, even on
  a redirect · one request at a time · **2 seconds** between request starts · User-Agent
  `ByTheBookBot/0.1 (+https://getbythebook.vercel.app/method)` (names the project, no email) · 90 s timeout ·
  40 MB cap · backs off 10 s → 30 s → 90 s on 429 / 5xx / network errors (a 404 is final) · caches only 200
  answers, in `$DATA_DIR/archive/cache/`, so re-runs don't hit the Archive again.
- Nov 26 run: 79 CDX requests (one 429, passed after a 10 s back-off) + 51 copy downloads. Re-runs: 0 requests.

## How a copy is judged
- Text comes from the pipeline's own code (`pipeline/text/extract.ts`: PDF, Word, web page).
- `quotePresent: true`: every word of the finding's sentence appears in the copy, in order. Case, spacing, line
  breaks, punctuation, curly vs straight quotes, HTML entities (`&rsquo;`) and a word split by a line-end hyphen
  are all ignored. A quote under 6 words is refused as too short to prove anything.
- `quotePresent: false`: the copy is readable, talks about the rule's topic (every "must" word of the rule card,
  e.g. "recess"), and does not have the sentence.
- `quotePresent: "unreadable"`: the copy couldn't be downloaded or read (cut off, scanned, not a PDF/Word/web page),
  **or it never mentions the topic at all**. Such a copy is a link list, a stub page or a different file, so it
  can't show that the sentence was removed. The reason is in `note`.
- Self-test (`npx tsx scripts/archive/run.ts selftest`): the matcher finds all **300/300** clear quotes in today's
  stored text.

## Files
- `$DATA_DIR/archive/snapshots.json`: per link, the distinct saved copies (step 2).
- `$DATA_DIR/archive/checks.json`: per link, which copies were readable; per finding, the checks (step 3).
- `$DATA_DIR/archive/run.log`: every step's log.
- `public-data/archive/<findingId with ":" → "_">.json`: one timeline per finding: `copies[]` =
  `{date, timestamp, quotePresent, archiveUrl, note}`, `lawStart` (the day the law started; from the rule card:
  `effectiveDate`, or July 1 of `appliesFrom`, which is 2024-07-01 for recess) and `summary` (counts before/after the
  law, first/last date with the sentence, days after the law it was still there, and a `story`). The schema is in
  `engine/archive/timeline.ts` (`TimelineSchema`).
- `public-data/archive/index.json`: counts plus one row per timeline (`ArchiveIndexSchema`). Find a school's
  timelines with `timelines.filter(t => t.cds === <cds>)`.
- **Joining to the live site:** the live site's finding for a school can come from a different copy of the same
  handbook than the one the Archive saved. Campbell's live finding uses `.../parent-handbook/pdf` (page 31), and the
  timeline uses the web page `.../parent-handbook`. So each timeline has `publishedFindingIds`: the findings in
  `public-data/live/results/<cds>.json` for the same school and rule whose sentence has the same `quoteKey`.
  Nov 26 build: 69 of 69 timelines join a live finding. Some Campbell schools have two timelines (the link with and
  without "/"), and both show the same thing. Show one.
- Story types: `still-there` (in a copy before the law AND in the newest readable copy) · `removed` (gone from the
  newest readable copy) · `after-only` (no readable copy from before the law has it) · `never-found` · `too-few`
  (fewer than 2 readable copies).
- Quotes are copied as-is from findings.jsonl, which still holds HTML entities such as `&rsquo;`. Decode them
  before showing them.

## Run it
```
npx tsx scripts/archive/run.ts selftest   # no network
npx tsx scripts/archive/run.ts cdx        # ~3 min the first time
npx tsx scripts/archive/run.ts check      # ~2 min the first time
npx tsx scripts/archive/run.ts build
```

## Results (Nov 26, 2026 run, 300 clear findings)
- 78 link spellings = **77 distinct files** (Campbell's link appears with and without a trailing "/").
- **30** have at least one saved copy · **5** have 2+ distinct copies · **1** has a copy from before July 1, 2024.
- 69 findings got a timeline: 13 `still-there`, 36 `after-only`, 20 `too-few`.
- It works for a few schools, not statewide, as the planner found. Schools post each year's handbook at a new link,
  so most links have 0 or 1 saved copies.

Best stories (one per file; names as in the state school file):
1. **Campbell Union** district handbook, `campbellusd.org/docs/parent-handbook`: **24 of 24** saved copies have the
   sentence *"A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…"*, from
   **Jan 22, 2021** to **Aug 13, 2026**. That's 9 copies before the law started (July 1, 2024) and 15 after. It was
   still there 773 days after the law started. 13 schools' findings share this handbook. This is the one strong story.
2. **Twin Rivers Unified** family handbook page (`trusd.net/StudentsFamilies/...`; 36 school findings share it): 18
   saved copies, but only 2 are the handbook text (Jul 22 and Aug 13, 2026, both with the sentence). The 16 earlier
   copies (Apr 2025 – May 2026) never mention recess: the page was a short link page then. So it shows the text is up
   now, **not** when it appeared. Weak.
3. No third story. Berkeley Unified and Woodville Union Elementary each have 2 copies, but one of each was saved cut
   off at exactly 5,242,880 bytes (unreadable). Hazel Strauch Elementary's page has 1 readable copy out of 4. All three
   are `too-few`.
