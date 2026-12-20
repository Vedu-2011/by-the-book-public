# Lighthouse on production, Dec 17, 2026 (mobile)

Lighthouse 12.8.2, default mobile settings (simulated slow 4G and 4x CPU slowdown), headless Chrome for Testing, one run per page. The laptop was very busy (load average about 90), which mostly affects Performance.

| Page | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT | Run at (UTC) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| https://getbythebook.vercel.app/ | 96 | 100 | 100 | 100 | 2.7 s | 0 | 30 ms | 2026-12-18T03:18:06.759Z |
| https://getbythebook.vercel.app/school/09619296005599 | 96 | 100 | 100 | 100 | 2.7 s | 0 | 40 ms | 2026-12-18T03:19:41.133Z |

The README line that said "100 in all four categories" now gives these numbers. The Teens in AI write-up (`docs/DEVPOST-teens-in-ai.md`, owned by the write-up lane) still has the old local-run line; a note is on BOARD.
