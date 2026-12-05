# The state’s suspension counts beside handbook text

This page puts California’s own defiance-only suspension counts beside handbook sentences that the public results mark as clear findings for the defiance-suspension rule. The two sources describe different things. A count does not establish a relationship to a handbook sentence.

## Source and definition

The [CDE downloadable-data index](https://www.cde.ca.gov/ds/ad/downloadabledata.asp) links to its [suspension data page](https://www.cde.ca.gov/ds/ad/filessd.asp), which lists the files by year and describes the statewide, county, district, and school records. Local education agencies and charter schools submit these records through CALPADS. The [file structure page](https://www.cde.ca.gov/ds/ad/fssd.asp) defines the category this way:

> Any suspension associated with a student in which the only offense committed by a student is Disruption is considered a “Defiance-Only” incident.

I used the newest file available when I read the page on **November 28, 2026** (2025–26, [TXT file](https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt)) and 2021–22, before the law change ([TXT file](https://www3.cde.ca.gov/demo-downloads/discipline/suspension22-v2.txt)). The files and their SHA-256 hashes are recorded outside the repository in `DATA_DIR/practice/`:

| Year | File | SHA-256 |
| --- | --- | --- |
| 2025–26 | `suspension26.txt` | `d367d6b67502d5c630bff3595d6db6ef306ef1747502979052d1481f86652ee4` |
| 2021–22 | `suspension22-v2.txt` | `f9e09a41e0b07a4013606633acad94d8536a01778f6cc721bae36a5a3c957a51` |

## How I picked the rows

- The target list is every school or district with a published `clear` finding for `defiance-suspension` in `public-data/live/results/`.
- For each academic year, I use the school row when CDE has one. If that school row is absent, I use its district row and label it as a district result. Duplicate fallbacks to the same district appear once.
- I use `ReportingCategory=TA` for the all-students total. For state and district rows I also use `CharterYN=All`. For school rows I keep the school’s own `Yes` or `No` charter value. I do not add subgroup rows or mix state, district, and school totals.
- The file’s `Suspension Count Defiance-Only` is the number of incidents/suspensions; `Unduplicated Count of Students Suspended (Defiance-Only)` counts each student once. Cumulative enrollment and total suspensions come from the same row.
- A `*` in one of the published count fields is represented as `null` and the row is marked `suppressed`. CDE says an asterisk protects student privacy.

In 2025–26, the published clear findings match **120 reporting entities**: **118 school rows** and **2 district rows** used when a school row is unavailable. **24** of those rows report one or more defiance-only suspensions. The statewide total is **8,574** defiance-only suspensions in 2025–26 and **21,465** in 2021–22. Those are CDE’s statewide all-students totals, not sums of the selected schools and districts.

For 2021–22, the 120 rows include **117 schools** and **3 district fallbacks**; **32** report one or more incidents. The two yearly lists overlap by 119 entities. One school has a school-level count in 2025–26, while its 2021–22 data is available only through a district row, so the district row appears only in the older list.

## Five examples

Each handbook link opens the source file used for the finding. Counts are from the CDE row for the same school where available, or its district when the school row is missing.

1. **Ararat Charter — school row.** Its [2026–27 handbook](https://araratcharterschool.com/wp-content/uploads/2026/09/2026-2027-Parent-Student-Handbook.pdf) says: “Any student who engages in misconduct disrupts school bus travel, disrespects the school bus driver, or jeopardizes the safety of school bus rides is subject to disciplinary action, including suspension.” CDE reports **1 defiance-only suspension** and **1 student** among **344 enrolled** in 2025–26.

2. **Sherman Oaks Elementary — school row.** The [district parent handbook](https://www.campbellusd.org/docs/parent-handbook/pdf) lists “Defiance of authority” and possible responses including “suspension.” CDE reports **1 defiance-only suspension** and **1 student** among **537 enrolled** in 2025–26.

3. **Midway Elementary — district row.** The [2026–27 handbook](https://midwayschooldistrict.org/wp-content/uploads/2026/07/26-27-Handbook-Updated-1.pdf) says: “Suspension for willful defiance of authority and regulations.” CDE’s district row reports **1 defiance-only suspension** and **1 student** among **64 enrolled** in 2025–26.

4. **West Contra Costa Unified — district row.** A [handbook source](https://docs.google.com/document/d/1X2RaI7sNQMqkfqqFK63Qc61lSd4nnkxESFgLGVgwQso/edit) says suspension may be given when a student’s action “threatens to disrupt the educational process.” CDE’s district row reports **104 defiance-only suspensions** and **98 students** among **29,737 enrolled** in 2025–26. This is a district count beside a handbook finding for a school in that district.

5. **San Diego Unified — district row.** A [2026–27 handbook](https://docs.google.com/document/d/1c7YBL4zd3O7okG1Pz4F8TCA6LWI1BPDb099oUkCNo2s/edit) says: “A third violation will result in suspension for one day for defiance.” CDE’s district row reports **22 defiance-only suspensions** and **21 students** among **117,602 enrolled** in 2025–26. This is a district count beside a handbook finding for a school in that district.

## Limits

- CDE’s category counts out-of-school suspensions where disruption/defiance was the only offense. It does not count every school response to defiance.
- [Education Code section 48910](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=48910.&lawCode=EDC) still allows a teacher to suspend a pupil from class for the remainder of the day and the following day, subject to the statute’s requirements.
- Schools and districts may code conduct differently. A handbook phrase and a CDE offense category are not a one-to-one match.
- Small values can be hidden by CDE with `*`; those values stay unknown here.
- The count does not show that a handbook sentence led to any suspension, and the handbook finding does not show what happened in practice.
- CDE notes that discipline data are submitted and certified by local agencies. It recommends caution when comparing years; the 2021–22 and 2025–26 totals are not a controlled comparison.
- The source TSV has trailing spaces in some categorical fields (for example, `CharterYN=No `); the parser trims those values before selecting all-student rows. No selected entity/year row in these files had a suppressed count.

The derived, validated records are in [`public-data/live/practice/defiance.json`](../public-data/live/practice/defiance.json). Rebuild them with `npx tsx pipeline/practice/build.ts` after downloading the two files into `DATA_DIR/practice/`.
