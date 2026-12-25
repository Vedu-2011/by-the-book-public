# Try By the Book in 60 seconds

The production site currently has the story route at https://getbythebook.vercel.app/story. Use the published examples; skip live AI checks during judging.

## 1. Open a finding

Open https://getbythebook.vercel.app/story and follow the Capri Elementary example. Read the short handbook quote, the page number, the source link, and California Education Code § 49056 beside it. The wording is “appears to conflict with”; this is not a legal conclusion.

## 2. Compare two California rules

The example also shows a willful-defiance suspension sentence. Read that separately against Education Code §§ 48900(k) and 48901.1. The code checks the quote against extracted saved text and checks school grade, handbook year, and context.

## 3. See Illinois

Open the Illinois example and compare its play-time sentence with 105 ILCS 5/27-715(e). Illinois's former section number 27-6.3 was renumbered by P.A. 104-391, effective Aug 15, 2025.

## 4. Inspect the evidence

Use the source link to open the school's or district's handbook. Then open the linked law. The API is live. Its documentation is `docs/API.md`; read-only JSON routes include `/api/v1/stats`, `/api/v1/states`, `/api/v1/laws`, and `/api/v1/schools`. The read-only MCP endpoint offers four tools: school search, school findings, law text, and counts.

## 5. Ask what the counts mean

The snapshot covers the text of 1,291 California documents and 388 Illinois documents, most of them student or family handbooks. Clear matches occur in 76 California documents and 30 Illinois documents (each one confirmed by two separate AI readers). A clear match is an evidence flag to inspect, not a legal decision. The state suspension counts come from a separate CDE dataset and do not show that handbook wording caused a suspension.

## If asked about accuracy

- California recess clear calls were right 20/21 on one AI key and 18/20 on the other. The planner labels were revised after results were seen; Codex's 100 hidden labels were blind. Defiance scored 8/8 clear calls on both blind keys (95% Wilson 67.6–100%) across 94 and 96 decided passages, too few to pass my own gate (it needs 10 shared clear calls).
- Illinois recess clear calls were right 22/22 and 21/22 on its two AI keys.
- Plain AI without the law found 0/10 known whole-handbook examples in round 1. Given the exact law in round 2, it found 10/10. Plain AI quotes were on the cited page in 34/36 cases and it flagged 6/10 clean books; By the Book quotes were on-page in 12/12 cases.
- These are finite tests. They do not measure every missed match. The full test definitions and misses are in `docs/BASELINE.md` and `docs/DATASET.md`.

Numbers come from `public-data/live/`, including `baseline.json`, `deadlaw.json`, and `practice/defiance.json`. Snapshot date: Nov 26, 2026; baseline and practice updated Nov 28.
