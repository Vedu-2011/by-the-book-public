# Current findings snapshot — for the video and Devpost

Updated by Codex on November 27, 2026 for `prompts/docs-156-codex.md`. Counts below are from the checked-in data on `next` at `7e7cd33d`; the index snapshot data date is November 26, 2026. No AI was run for this report.

## Headline

The app read **1,795 handbooks**. Across California and Illinois, **156 unique handbooks** have at least one clear finding that appears to conflict with a live state law. A clear finding is an evidence-backed flag for a person to review, not a legal conclusion.

| State | Schools listed | Documents read as text | California recess law | California defiance law | Illinois recess law | Unique handbooks with any clear match in this state |
|---|---:|---:|---:|---:|---:|---:|
| California | 7,680 | 1,381 | 76 · Education Code § 49056 | 45 · §§ 48900(k), 48901.1 | — | **114** |
| Illinois | 2,537 | 414 | — | — | 42 · 105 ILCS 5/27-715(e) | **42** |
| **Both states** | — | **1,795** | — | — | — | **156** |

California has seven handbook files with a clear finding under both laws. Therefore, the two California law counts add to 121, while their union is 114. State totals come from [`public-data/live/index.json`](../public-data/live/index.json) and [`public-data/live/states/il/index.json`](../public-data/live/states/il/index.json). The per-law count uses the distinct `docId` values in each result file's `findings[]` entries where `level` is `clear` and `ruleId` matches the law; the overlap is the intersection of those two California `docId` sets. Run this from the repository root to reproduce the per-law totals and overlap:

```sh
node - <<'JS'
const fs = require("node:fs");
function ids(folder, ruleId) {
  const found = new Set();
  for (const file of fs.readdirSync(folder).filter((name) => name.endsWith(".json"))) {
    const result = JSON.parse(fs.readFileSync(`${folder}/${file}`, "utf8"));
    for (const finding of result.findings ?? []) {
      if (finding.level === "clear" && finding.ruleId === ruleId) found.add(finding.docId);
    }
  }
  return found;
}
const caRecess = ids("public-data/live/results", "recess-punishment");
const caDefiance = ids("public-data/live/results", "defiance-suspension");
const ilRecess = ids("public-data/live/states/il/results", "il-recess");
const overlap = [...caRecess].filter((docId) => caDefiance.has(docId)).length;
console.log({ caRecess: caRecess.size, caDefiance: caDefiance.size, caOverlap: overlap,
  caUnique: caRecess.size + caDefiance.size - overlap, ilRecess: ilRecess.size });
JS
```

A handbook can cover several schools, so these file counts are not school counts.

## Other checked evidence on `next`

- The repealed-law finder matched California Education Code §44807.5 in 14 of 1,305 handbooks; 8 state the former rule and the citations are associated with 34 schools. There were 0 of 376 Illinois handbooks citing former section 105 ILCS 5/27-6.3. See `public-data/live/deadlaw.json` and `docs/DEADLAW.md`.
- California's statewide defiance-only suspension totals are 8,574 for 2025–26 and 21,465 for 2021–22. They are separate-year statewide totals and do not establish a link to any handbook passage. See `public-data/live/practice/defiance.json` and `docs/PRACTICE.md`.
- Illinois recess precision is 22/22 and 21/22 on its two AI keys. The California defiance card remains draft; its answer-key list is empty and its precision gate is false. See `public-data/live/states/il/bench.json` and `public-data/live/bench-defiance-suspension.json`.
- `next` contains a read-only JSON API and four read-only MCP tools. They expose the published school, finding, law, and count data without AI calls or write operations; they are not deployed on the current production site. See `docs/API.md`.

## What the California defiance check covers

SB 274 amended California Education Code §§ 48900(k) and 48901.1. In plain language, a school may not suspend a student for disrupting school activities or willful defiance in grades K–5, permanently. For grades 6–12, that suspension rule runs until July 1, 2029. Education Code § 48910 still allows a teacher to remove a student from that teacher's class for the day and the next day. The checker considers this teacher class removal separately; it is not the same as a school suspension. See the [saved § 48900 text](../engine/laws/edc-48900.md), [saved § 48901.1 text](../engine/laws/edc-48901-1.md), and [California SB 274](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240SB274).

The figures count handbooks with passages the checker marked clear after its quote, source, grade, school-year, and context checks. Possible findings are not included. The California defiance card remains draft and its benchmark has no labeled answer keys, so it has no published precision score. The California and Illinois recess gates pass their own frozen-set tests. A person should read the linked handbook and law in context. **This is not legal advice.** Do not say a school broke the law or violated it; say the handbook text appears to conflict with the law.

## Data files used

| File | Values used |
|---|---|
| [`public-data/live/index.json`](../public-data/live/index.json) | California schools, handbooks read, and unique handbooks with findings under either California law |
| [`public-data/live/states/il/index.json`](../public-data/live/states/il/index.json) | Illinois schools, handbooks read, and handbooks with findings |
| [`public-data/live/results/*.json`](../public-data/live/results/) | Distinct California handbook IDs by law and the seven-handbook overlap |
| [`public-data/live/states/il/results/*.json`](../public-data/live/states/il/results/) | Distinct Illinois handbook IDs with a clear `il-recess` finding |
| [`engine/cards/recess-punishment.json`](../engine/cards/recess-punishment.json) | California recess check scope and wording |
| [`engine/cards/defiance-suspension.json`](../engine/cards/defiance-suspension.json) | California defiance check scope and wording |
| [`engine/cards/il-recess.json`](../engine/cards/il-recess.json) | Illinois recess check scope and wording |

Older versions of this report contain detailed recess-only categories and school/county totals from an earlier data build. They are not current findings and have been removed from this snapshot; use the result files above for current counts.
