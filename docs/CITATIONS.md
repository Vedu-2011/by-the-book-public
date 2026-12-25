# Handbook statute citations

Checked 2026-11-29 from saved handbook text for 1,679 counted document groups (most of them handbooks) across 1,719 files. The scan found 103,456 statute mentions across 4,518 distinct references.

The compact public index is `public-data/live/citations.json` (about 1.5 MB). It contains one summary row per reference, with its status, available history line and date, and official link. Handbook details are stored by cited section under `public-data/live/citations/` only when needed by the change alarm or the repealed/renumbered list; the remaining handbook text stays in `$DATA_DIR`.

The current table has 1 confirmed repealed or renumbered reference, 1,075 references with no exact California status row, and 913 unverified references (429 Title 5 regulation references and 484 Illinois references). The unmatched references are not confirmed nonexistent: they may be scanner errors or a section not covered by this source. They are never findings. Illinois and Title 5 status rows remain unchecked in this pass.

## Audit limits

California statuses come from the Legislature's official `pubinfo_2025.zip` bulk table. On the 2026-11-29 follow-up, LegInfo section pages returned 403 or could not be fetched for the 15 seeded alarm rows and the top 30 unmatched California references. All remain unverified; none were classified as nonexistent, and none are findings.

The Illinois General Assembly has official statute pages but no single bulk archive was found in the earlier source check. In the top-15 follow-up, the official full-text page for 105 ILCS 5/10-20.14 opened and its school discipline policy text was read. Official ILGA page excerpts for 105 ILCS 5/27-23.7 show it was renumbered to 105 ILCS 5/22-110 by P.A. 104-391; excerpts for 720 ILCS 5/24-1 show the weapons statute text. Direct page loads for these and the remaining entries timed out or failed, so they stay `not_checked` until a direct page review confirms status.

Official California Code of Regulations publisher results surfaced the title, current section text and history for the top 10 Title 5 references; direct page opens returned 403. No citation statuses were changed from those excerpts. The remaining Illinois and Title 5 rows, and all unmatched California references not directly opened, remain unverified and are never findings.

The scanner can cut off malformed section numbers. For example, a printed section ending in `.55` can be extracted as `.5`; a missing exact table row therefore needs manual review before classification. References marked `not_found` remain unconfirmed and do not count as findings. The `old_rule_current_candidate` label is only a review cue, not a conclusion.

## Most cited sections

| Section | Status | Mentions | Handbooks | Schools | Official source |
|---|---:|---:|---:|---:|---|
| EDC 48900 | in_force | 1812 | 506 | 741 | [official page](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48900) |
| EDC 48980 | in_force | 990 | 192 | 418 | [official page](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48980) |
| EDC 48205 | in_force | 967 | 347 | 573 | [official page](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48205) |
| EDC 220 | in_force | 842 | 332 | 608 | [official page](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=220) |
| EDC 48915 | in_force | 651 | 232 | 427 | [official page](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48915) |

## Row details

`public-data/live/citations.json` is the compact section index. Files in `public-data/live/citations/<section-id>.json` contain handbook-family metadata and page numbers for alarm rows; excerpt text is retained only for confirmed repealed or renumbered references. Other handbook detail stays in `$DATA_DIR`.
