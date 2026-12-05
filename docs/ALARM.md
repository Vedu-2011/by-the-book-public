# Law change alarm

When an official California history line shows a law section changed, the alarm lists handbooks that cite that section and groups them by the school year in their saved file. **A handbook written before a section changed is a lead to read again, never a finding.** A date alone does not show that the change affects the handbook's wording.

## Current counts

The index contains 2,088 California and Illinois section rows. Of these, **658 cited California sections have already changed after July 1, 2023**. There are **146 distinct handbook families** whose school-year metadata places them in a completed school year before at least one cited section change. These are review leads, not conflicts. Missing school years and the school year containing a change remain unknown.

The published `alarm.json` is a 1,031,867-byte summary. It contains section history, counts, status and links, but not handbook records. The 2,088 per-section files under `public-data/live/alarm/` contain the handbook detail. The directory is about 21 MB total; each file is small enough to fetch only when a person opens that section.

Sections with a future operative date are pending. Their row says `changes on <date>`, and their handbook timing stays `unknown` until that date. For a past change, handbooks labeled with the school year containing that date also stay `unknown`: the year alone cannot show whether that edition was published before or after the change. This prevents a signed or effective amendment from being treated as an operative school rule early and avoids guessing within a school year.

## Sections with the most earlier-year handbooks

| Section | History date | Earlier-year handbooks | Official history line |
|---|---:|---:|---|
| EDC 48900 | 2025-01-01 | 38 | Amended by Stats. 2024, Ch. 840, Sec. 1 (AB 2711); effective January 1, 2025. |
| EDC 49423 | 2026-01-01 | 26 | Amended by Stats. 2025, Ch. 322, Sec. 3 (SB 568); effective January 1, 2026. |
| EDC 48205 | 2025-01-01 | 25 | Amended by Stats. 2024, Ch. 967, Sec. 2.3 (AB 2499); effective January 1, 2025. |
| EDC 47607.3 | 2026-07-09 | 22 | Amended by Stats. 2026, Ch. 65, Sec. 98 (AB 126); effective July 9, 2026. |
| EDC 49507 | 2026-09-18 | 20 | Amended by Stats. 2026, Ch. 250, Sec. 20 (SB 133); effective September 18, 2026. |

## Limits and checks

- Citation extraction finds section numbers; it does not tell whether the nearby handbook text depends on the changed rule.
- School years come from saved handbook metadata and are only a proxy for the publication date. A handbook may have been written earlier or later within that school year, so a year containing the change stays unknown.
- Some history lines have no parsed date, and some Illinois or Title 5 citations have no verified status. They do not appear as dated California change rows.
- The 15 rows selected with seed 41027 were attempted in order. LegInfo returned 403 or was inaccessible for all 15 section pages, including EDC 51101. The official CDE reclassification page identifies AB 2555 as amending section 51101, but did not show the operative-date history line. That row remains pending from its stored official history line and is not counted as changed yet; the section-page check remains incomplete.
- The top 30 unmatched California references were attempted on LegInfo after the seeded set. The same 403/inaccessible response prevented reading them. All remain `not checked`; none are classified as nonexistent or as a finding.
- The official Illinois page for 105 ILCS 5/10-20.14 opened and shows the current section text. Official ILGA results for 105 ILCS 5/27-23.7 state it was renumbered as 105 ILCS 5/22-110 by P.A. 104-391; that row needs a direct page check before recording the manual status. Other top-15 Illinois references remain not checked because ILGA full-text pages timed out or returned gateway errors.
- The top 10 Title 5 references were surfaced with section text and history on the official CCR publisher's pages in search results. Direct page opens were blocked (403); their excerpts showed uniform complaint procedure provisions and last amendment/operative history dates. The entries were not marked confirmed in the citation index.
- A change may not touch the words a handbook uses. The alarm never labels a handbook as a finding.

Run `npx tsx scripts/alarm.ts` to rebuild `public-data/live/alarm.json` and the per-section detail files. The weekly `law-watch.yml` workflow compares California's official bulk history lines and opens a pull request listing changed lines and citing handbook pages for human review.
