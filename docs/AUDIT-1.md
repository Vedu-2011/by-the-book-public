# Speed and accessibility audit

**Scope:** report only; no application code changed. Production build served locally from `docs/audit-1` (`next build`, then `next start` on port 3011). Lighthouse 13.6.0 mobile profile, 390 × 844 viewport, fresh navigations. A real handbook school page was used: Capri Elementary (`/school/43693936046536`). Transfer totals are Lighthouse request transfer sizes; response times below are browser-observed request durations, not production network timings.

## Mobile measurements

| Route | Lighthouse performance | Transferred | Requests | LCP | CLS | Slowest response observed |
|---|---:|---:|---:|---:|---:|---|
| `/` | 100 | 848,004 B (828.1 KiB) | 28 | 756 ms | 0 | `/search-index.json`, 44.5 ms; document, 40.5 ms |
| `/school/43693936046536` (Capri Elementary) | 81 on first run; 100 on repeat | 498,999 B (487.3 KiB) first run; 525,233 B (512.9 KiB) repeat | 31; 32 repeat | 885 ms; 224 ms repeat | 0.415 first run; 0 repeat | shared JS chunk, 8.1 ms first run |
| `/check` | 100 | 476,806 B (465.6 KiB) | 27 | 753 ms | 0 | shared JS chunk, 8.7 ms |
| `/story` | 100 | 514,707 B (502.6 KiB) | 29 | 904 ms | 0 | document, 15.5 ms |

The school-page layout shift was not reproducible: a second Lighthouse run had CLS 0 and a 100 performance score. Treat it as an intermittent lab signal to investigate, not a confirmed persistent defect. Lighthouse's mobile-simulated navigation TTFB values were 453, 122, 451, and 452 ms respectively; the local response durations in the last column are from the same run's individual requests.

Largest transferred resources across the routes were the home search index (371,409 B), three WOFF2 fonts (90,397 B, 53,996 B, and 53,020 B; 197,413 B combined), and a shared JavaScript chunk (72,232 B transferred; 229,318 B resource size). No image resources were present in these route loads. `/map` RSC prefetches transferred about 48,978 B and `/method` prefetches about 15,378 B on the sampled routes.

## Ranked findings

1. **P1 — The home route downloads the full search index before the visitor searches.** `/search-index.json` is 371,409 B transferred (about 44% of the home route's total). `components/school-search.tsx` fetches and parses it on mount. Consider fetching on input focus/first keystroke and showing the existing loading state until it arrives; also consider a smaller or compressed index.

2. **P2 — A school-page layout shift appeared in one of two mobile lab runs.** Capri Elementary recorded CLS 0.415 and a performance score of 81 once; the repeat was CLS 0 and score 100. The source attribution did not reproduce. Inspect layout-shift sources on a throttled run around the suspense/data-rendered regions in `app/(en)/school/[cds]/page.tsx`; reserve space for any content whose dimensions arrive after first paint if that is confirmed.

3. **P2 — `/story` programmatically focuses a region with no visible focus indicator.** `components/story-deck.tsx` focuses its `tabIndex={0}` region on mount and sets `outline-none`. Add a visible `:focus-visible` outline or equivalent so keyboard users can see the story deck's current focus target.

4. **P2 — Three site fonts cost about 197 KB on every sampled route.** `components/site-shell.tsx` loads Archivo and Literata across the shared shell; all three WOFF2 files were requested on all four routes. Review the loaded weights/styles and glyph coverage, subset further where practical, and avoid preloading faces that are not needed for first paint.

5. **P2 — Shared navigation prefetches an unused map payload.** The `/map?_rsc=…` request was about 48,978 B on each sampled route, including `/check` and `/story`. Review the links in `components/nav-links.tsx` and opt out of eager prefetch for costly destinations if the navigation benefit does not justify that mobile transfer.

6. **P3 — Shared navigation also prefetches the method page on each route.** `/method?_rsc=…` added about 15,378 B to the sampled navigations. Consider opting this link out of prefetch or triggering prefetch only when it is likely to be used; validate the effect on client-side navigation latency.

7. **P3 — A shared JavaScript chunk is sizable for every route.** The largest JS response was 72,232 B transferred (229,318 B uncompressed); another was 46,946 B transferred. Review client boundaries and shared dependencies in the site shell and interactive components such as `components/school-search.tsx` and `components/story-deck.tsx`; defer route-specific code where possible.

8. **P3 — The home route is the heaviest sampled page.** At 848,004 B and 28 requests it was roughly 323 KB heavier than `/check`; most of the gap is the search index, with navigation prefetch and fonts adding further transfer. Track a mobile transfer budget for `/` after addressing the index and prefetches above.

9. **P3 — The story route has the slowest LCP among the stable runs.** `/story` reached LCP at 904 ms with 514,707 B across 29 requests, versus `/check` at 753 ms and 476,806 B. Review route-specific data and client code in `app/(en)/story/page.tsx` and `components/story-deck.tsx`; keep the first slide's critical content ahead of optional interactive/map work.

10. **P3 — Each route makes 27–32 requests on a cold mobile navigation.** The recurring fonts, shared chunks, and prefetched RSC payloads account for much of that count. After reducing unnecessary prefetch and shared assets, recheck cold loads and ensure small route resources remain cacheable; avoid combining files solely to reduce the count where the deployment already multiplexes requests.

## Accessibility pass

- Chromium keyboard pass: skip link was first, followed by the logo, EN/ES switch, primary navigation, search, and page links. Activating ES by keyboard moved to `/es` with `<html lang="es">`.
- Heading order was sequential on all four routes; page controls had accessible names/labels. The `/check` URL and file fields have visible labels.
- Capri's saved-copy section uses a native `<details>/<summary>` disclosure. Expanding it exposes 24 keyboard-focusable links named with their saved dates and a status for each copy. The visual timeline is removed from the accessibility tree, while the ordered list provides the same copy-by-copy content.
- Axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) reported zero violations on the four routes, including the actual school page. This is an automated tree check, not a spoken VoiceOver/NVDA session.
- Contrast spot-checks of shared design tokens passed: ink-soft `#475569` on chalk-deep `#e0e7ef` is 6.08:1; paper `#fff` on ink `#172338` is 15.74:1; ink on marker yellow `#ffdd3c` is 11.74:1. The focus-indicator issue on the story region is the keyboard exception noted above.
