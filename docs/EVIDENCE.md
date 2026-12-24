# Handbook page pictures

The current published results contain 481 clear and 470 possible findings; the repealed handbook list adds 14 pages. **380 picture rows have a verified cut-out** (118 unique WebP files, shared when the saved page and quote are identical). **585 candidate rows have no picture:** 258 have no saved PDF, 214 quotes were not found word for word in a saved PDF, 93 could not be matched by the page renderer, 14 are HTML-only, and 6 would overlap an image. The unique pictures total **5,005,774 bytes (about 4.8 MiB)**, below the 40 MB limit. `public/evidence/skipped.json` records each skipped finding and its reason. Every `.webp` file in `public/evidence/` is referenced by at least one index row.

The builder reads current published school-result files for cards that are on, plus the current repealed-citation list. Draft and stale findings are excluded. Each highlight is a separate box around a quote-bearing text line; verification fails if any box overlaps another line or misses a quote line.

After the recount updates the current findings and `public-data/live/deadlaw.json`, rebuild the page pictures and index with:

```sh
npx tsx scripts/evidence.ts
```

Check all highlight boxes against the saved PDF text with:

```sh
npx tsx scripts/evidence.ts verify
```

For the November 29 rebuild, a fixed-seed visual sample of 20 distinct pictures (`20261129`, with Capri page 31 first) was looked at by Codex, an AI coding assistant, not by a person. All 20 showed the right passage with the highlight on its quote lines.

## For the design lane

Place the cut-out beside the law text on the finding card, with the handbook link and page number visible.
Load the picture from the row's `image` path and preserve its supplied width and height ratio.
Use each `boxes` entry as a fractional rectangle over the picture (`x`, `y`, `w`, `h`, all from 0 to 1).
When a finding has no row in the index, show its text quote and source link without a picture.
