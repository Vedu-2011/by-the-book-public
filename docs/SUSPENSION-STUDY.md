# California handbook and defiance suspensions (research draft)

**Question.** Among California K–5 schools with readable 2025–26 handbooks, did schools whose handbook had a clear willful-defiance finding report a different rate of defiance-only student suspensions than schools whose read handbook had no defiance finding?

**What the data show.** We joined on the 14-digit county-district-school (CDS) code. The cohort contains 130 schools with a readable 2025–26 handbook and directory grade span ending by grade 5. Three had a clear defiance-suspension finding tied to that same-year document; 121 had no defiance finding. Six schools with a non-clear finding were left out. Two otherwise eligible schools had no suspension row with that exact CDS code, leaving 122 schools with an observed outcome. All 122 had an unsuppressed defiance-only student count and matching FRPM data.

| Group | Schools with usable outcome | Mean unique students suspended for defiance only per 100 enrolled |
|---|---:|---:|
| Clear finding | 3 | 0.000 |
| No defiance finding | 119 | 0.063 |

The adjusted model uses all 122 matched schools. With log school cumulative enrollment, grade span, FRPM share, race/ethnicity shares (White is the reference group), and district fixed effects, the estimated association was **−0.080 students per 100** (conventional model-based 95% CI: **−0.535 to 0.375**). Only one district contains schools from both groups, so this model-based interval is descriptive and district-clustered inference is not supported by this sample. The coefficient is identified by that one district’s within-district contrast. These data are too thin to establish whether the rates differ.

**How to read this.** This is an association, not a causal effect. Handbook text does not tell us whether staff applied a policy or why a student was suspended. Only three clear-finding schools—and one district that supplies a within-district comparison—means the estimate can change sharply with one school. The CDE file has school-level counts, not grade-specific counts. All three clear-finding schools also enrolled Transitional Kindergarten (TK) students, so this is a whole-school comparison that includes TK; the K–5-only outcome comparison asked by the law’s grade scope cannot be isolated. Six schools with ambiguous (“possible”) findings were excluded from both groups. The CDE FRPM measure includes categorical eligibility (such as foster, migrant, or homeless status), so it is a poverty proxy, not a pure household-income measure. The model controls for each CDE race/ethnicity share, using White as the reference group. CDE says race/ethnicity counts are not suppressed; omitted groups are treated as zero only where reported race counts sum to the `TA` school enrollment. An explicit `*` remains missing. The handbook-year match is 2025–26. Regression enrollment size and the suspension-rate denominator come from the CDE school-year `CumulativeEnrollment`; race shares use the separate Census Day fall 2025 enrollment snapshot, and FRPM is measured on that Census Day. Results describe the live handbook findings used for this draft and are not a review of actual school practice.

## Sources and rerun

All sources are free and public. The CDE suspension file was retrieved **December 5, 2026** from [`suspension26.txt`](https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt); the CDE page lists it as the 2025–26 file posted October 15, 2026 ([Suspension Data Files](https://www.cde.ca.gov/ds/ad/filessd.asp)). Its exact columns used here are `AcademicYear`, `AggregateLevel`, `CountyCode`, `DistrictCode`, `SchoolCode`, `ReportingCategory`, `CumulativeEnrollment`, and `Unduplicated Count of Students Suspended (Defiance-Only)`. We selected `AggregateLevel=S` and `ReportingCategory=TA`. This is the count of unique students, not the separate `Suspension Count Defiance-Only` count of suspension actions. Suppressed `*` values are missing.

The CDE Census Day enrollment file [`cdenroll2526.txt`](https://www3.cde.ca.gov/demo-downloads/census/cdenroll2526.txt) and FRPM workbook [`frpm2526.xlsx`](https://www.cde.ca.gov/ds/ad/documents/frpm2526.xlsx) were retrieved December 5, 2026; each was posted April 16, 2026. CDE says Census Day enrollment is the first Wednesday in October and defines the `RE_*` race/ethnicity codes and `TA` total in its [file structure](https://www.cde.ca.gov/ds/ad/fsenrcensus.asp). The workbook’s exact poverty field is `Percent (%) Eligible FRPM (K-12)`; see the [FRPM file page](https://www.cde.ca.gov/DS/ad/filessp.asp) and [field definitions](https://www.cde.ca.gov/DS/ad/fsspfrpm.asp). CDE’s public [school directory](https://www.cde.ca.gov/ds/si/ds/pubschls.asp) supplies grade spans; the handbook findings and readable document years are in `public-data/live/results/` at the repository revision used to run this script.

Raw downloads are outside git in `$DATA_DIR/suspension-study/`. Rebuild the summary from the repository root with:

```sh
DATA_DIR="$HOME/Hackathons/GenHacks/data" python3 research/suspension/build_study.py
python3 -m unittest discover -s research/suspension -p 'test_*.py'
```

The script writes the aggregate-only output to `research/suspension/results.json`. The tests use made-up CDS codes and do not include real school names.

## School-level data for the site

`public-data/live/suspension/ca.json` uses the same saved 2025–26 California Department of Education (CDE) suspension download. It has one row per California school with at least one readable published handbook, from any handbook year or grade span. Each row matches only the CDE all-students school record (`AggregateLevel=S`, `ReportingCategory=TA`) with the same 14-digit CDS code. Rows with no exact match have null counts and rate. Suppressed or blank cells stay null.

The file records `source.url` and `source.downloadedOn` once. Each row has `cds`, `year` (the CDE school year), `enrollment` (`CumulativeEnrollment`), `totalSuspensions` (`Total Suspensions`), `defianceOnlySuspensions` (`Suspension Count Defiance-Only`), and `defianceOnlySuspensionsPer100` (the defiance-only count × 100 ÷ cumulative enrollment). The rate is null if either input is missing or enrollment is zero. The count and rate are for suspension events. The study above uses the separate CDE count of unique students.

From the repository root, rebuild the file using the saved December 5 download with `npx tsx research/suspension/build-site-data.ts`. The publisher uses `$DATA_DIR/suspension-study/suspension26.txt`, with `~/Hackathons/GenHacks/data` as the default data directory. Run `npx vitest run tests/pipeline/suspension` to check the join and the published format.

## Students with disabilities (suggested by Prof. Derek Black)

Prof. Black suggested that for rules students with ADHD or similar disabilities may be more likely to break (defiance, disruption), the handbook should also be set beside the state's discipline numbers for students with disabilities. CDE breaks its suspension file out by student group; `ReportingCategory=SD` is "Students with Disabilities" ([file layout](https://www.cde.ca.gov/ds/ad/fssd.asp)).

`public-data/live/suspension/ca-disability.json` has the same schools, the same saved file (SHA-256 checked) and the same columns as `ca.json`, but read from the `SD` rows, so `enrollment`, `totalSuspensions`, `defianceOnlySuspensions` and `defianceOnlySuspensionsPer100` describe students with disabilities only (the rate is per 100 students with disabilities enrolled). A `*` or a school with no `SD` row is null, never zero. Rebuild with `npx tsx research/suspension/build-disability.ts`.

`public-data/live/suspension/ca-disability-summary.json` (`npx tsx research/suspension/build-disability-summary.ts`) counts, among the schools with an open, clear defiance-suspension finding: schools whose students with disabilities had at least one defiance-only suspension, none, or no state number; and, over the schools where the state published both the all-students and the disability defiance-only counts and both enrollments, the four raw totals (students with disabilities enrolled, all students enrolled, defiance-only suspensions of students with disabilities, of all students). These are counts, not a rate comparison, and no cause is claimed. The numbers are small (5 of 15 defiance-only suspensions at the 43 schools where both were published), so a few suspensions change the picture.

Variables for a research dataset codebook: `swd_enrollment`, `swd_total_suspensions`, `swd_defiance_only_suspensions`, `swd_defiance_only_per_100` = the four `ca-disability.json` row fields above. (The research kit's `public-data/research/CODEBOOK.md` is on `next` now, but the kit carries no suspension columns and its files are checksummed, so these rows are not added there. Whoever rebuilds the kit with a suspension panel should add them.)
