# By the Book — build log

This log summarizes the Git history on `next` since the project began. The day totals count commits by author date on `origin/next` as of Nov 28, 2026. They include merge commits. Test count is the current full Vitest run, not a sum of runs across past commits.

- **Nov 25, 2026 — 102 commits:** started the Next.js and TypeScript app, data contracts, sample pages and tests; built the California handbook pipeline and recess checker; added rule cards, recorded benchmark keys, accuracy checks, and the first design pass.
- **Nov 26, 2026 — 74 commits:** added Illinois school and handbook data and its recess card; added Spanish navigation, archived handbook timelines, instantly available published examples, improved file titles and source labels, and updated judge-facing documentation.
- **Nov 27, 2026 — 237 commits:** published the California willful-defiance check and Illinois recess results; added state-aware story pages, targeted accuracy work, the two-state map, gallery screenshots, Connecticut and Oklahoma draft research and cards, plus current video and submission materials.
- **Nov 28, 2026 — 19 commits:** added the blind-key baseline comparison and saved plain-AI answers, published California suspension practice data, and added the repealed-law finder; the Devpost write-ups and rules refresh are being updated on a separate docs branch and are not part of `next` yet.

## Totals

- **432 commits** on `origin/next` dated Nov 25–28, 2026 (including merge commits).
- **766 tests passed** in the full Vitest suite on Nov 28, 2026; 69 test files passed. This is one run, not a count of every test invocation since the project began.
- As of this Nov 28 snapshot, Oklahoma, Connecticut, and Minnesota checks were drafts; later milestones below supersede that state. Their figures were not included in the California and Illinois snapshot above.

## Milestones after Nov 28

The daily commit totals and test total above are a historical snapshot through Nov 28, not totals for the later work below. Dates here are the Git commit dates; BOARD records when some changes reached `next` or production.

- **Nov 29–Dec 2, 2026:** added a two-reader confirmation step for eligible California and Illinois findings, then added four-state support to the read-only API and MCP tools (`7f1b72c37`, Dec 1, on `next` as `886faa3b5` Dec 2), plus Minnesota/Oklahoma logic and Spanish rule cards. This work predates FRONTIER//26.
- **Dec 3, 2026:** redesigned the site with a warm paper surface, a brick accent, stronger source clippings, responsive school pages, and direct search. The redesign reached production at `340ec9c9c` (BOARD, Dec 3). This predates FRONTIER//26.
- **Dec 4, 2026:** FRONTIER//26 began. No By the Book commits dated Dec 4 appear in `origin/next`.
- **Dec 5, 2026, production:** added Illinois legislative-district data and Minnesota/Oklahoma census summaries (`571b26577`, `9e96013cf`, `dbd72ef49`, `8281e0bef`). The morning release (`69156e161`) also included home and navigation polish (`a93764104`) and corrected submission claims and refreshed gallery images (`20ffe8b85`, merged as `5537588cf`).
- **Dec 5, 2026, public code:** published the one-commit public source copy (`5acd18b3`), based on the morning production release. The public copy script landed on `next` at `69429e96b`.
- **Dec 5, 2026, later production release:** updated the story and judge demo to use the home example (`0df275764`, `65c0ee7d0`, `f5fccadf7`, merged as `5a54d00e6`). The school-scope label fix went live at `cb90bf3f9` and kept the finding totals steady.
- **Dec 5, 2026, integration drafts:** added a research report comparing 2025–26 handbook findings with California's school-level defiance suspension data (`bd400e333`, integrated as `c6cca8197`). Added a draft restraint and seclusion rule card and review set (`474780bc4`, `790f0afea`, integrated at `af548839a`). The report is research only and the card contributes no live findings. [Suspension study](SUSPENSION-STUDY.md) · [Special education draft](SPECIAL-ED.md)

- **Dec 6–16, 2026:** no new commits on `origin/next` or `origin/main`. Production stayed at the Dec 5 release (`cb90bf3f9`). On a branch, California school suspension counts were added Dec 6 (`ceed306c7`, `feat/suspension-data`).
- **Dec 17, 2026, branches (not live yet):** the Ask your handbook page (`feat/ask-slim`; first written Dec 5 in `ecf593f1b`, `1cd56d502` and `96f182027`, rebased and finished Dec 17 through `62005c01c`) and written vs. real suspension counts on school pages (`165b72a86` through `e1378945f`, which reached `next` on Dec 17 but not production). The nightly re-check job (built before Nov 30) also refreshed its saved results on a branch (`a9efed995`); that is a data refresh, not new code. Move each one up into a dated line when it reaches `next`.
- **Dec 17, 2026, new work for FRONTIER//26:** "Did schools fix it?" — the saved-copy data (`b761c29c2` through `84a43fcf3`, docs/HISTORY-FIX.md) and its screens: an "Is the sentence still there?" block under each covered finding on California and Illinois school pages, and the `/fixed` page (EN + ES) with counts by state recomputed from the data and the list of schools whose flagged sentence is not in a later saved copy (none so far) (`13bef7c7e` onward, branch `feat/history-fix-ui`).
- **Dec 18, 2026, FRONTIER//26 new work:** the data explorer, `/explore` (EN + ES): filter every published finding by state, law, how sure, district, school level and (California defiance rows) the written-vs-real suspension band; the count and table update as you go, "Download these rows" saves exactly the filtered rows as a CSV (the findings file's columns plus the state), and one chart shows findings by state and law. Counts are recomputed from the data files by `tests/ui/explore.test.ts`; screenshots in `docs/screenshots/explore/` (branch `feat/explorer`).

## Current published snapshot

The four published state indexes report 2,082 documents I pulled the text from, 120 documents with a clear finding, and none marked fixed. California and Illinois supply 106 census-confirmed documents; Minnesota and Oklahoma separately have 9 and 5 documents with clear findings. These figures come from the checked-in live indexes dated Nov 30, 2026, and match the live `/api/v1/stats` on Dec 17, 2026; per-rule accuracy details are in the benchmark files and `docs/COUNTS.md`. The California defiance benchmark has 8 shared decided clear calls and does not pass its 10-call minimum. These counts describe the project snapshots, not legal conclusions.

The public code snapshot is [Vedu-2011/by-the-book-public](https://github.com/Vedu-2011/by-the-book-public). Its first commit captures the Dec 5 morning production release. It has been updated in snapshots since then, so it has only a few commits.
