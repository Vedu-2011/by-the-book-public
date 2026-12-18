# "Written vs. real" beyond California — Illinois, Minnesota, Oklahoma

Checked Dec 17, 2026 (job 220). Official state sources only.

## The answer in one paragraph
**No state other than California gives me a clean, official, school-level number that matches what I found.** I did not
publish `public-data/live/suspension/<state>.json` for any of them, and I added no note to any Illinois, Minnesota or
Oklahoma school page. Illinois comes closest: it has a real school-level discipline file and our school ids match it
97.8% of the time. But it counts suspensions by *offense* (tobacco, drugs, violence…), and there is no recess or
play-time category. Minnesota publishes only statewide totals I could read. Oklahoma's school-level numbers are federal
and the state says it does not check them.

## Why California worked and these do not
California's finding is "willful defiance" suspension. California's own file has a *Defiance-Only* column for every
school, so the handbook words and the real count are about the same thing.

Every Illinois, Minnesota and Oklahoma finding I have is a **recess-withholding** finding (cards `il-recess`,
`mn-recess`, `ok-recess`). In the sources I checked, none of the three states reports how often recess was taken away. Putting a suspension count
under a recess finding would suggest a link the data cannot show, so I left it out.

| State | Findings in our data | What they are about |
|---|---|---|
| Illinois | 78 schools with findings; 43 with a clear finding; 153 open findings | recess / play time (105 ILCS 5/27-715) |
| Minnesota | 41 schools with findings; 45 open findings | recess (Minn. Stat. 121A.611) |
| Oklahoma | 11 schools with findings; 15 open findings | recess (70 O.S. 11-103.9) |

Our school counts: Illinois 2,537 · Minnesota 595 · Oklahoma 1,020.

## Illinois — data exists, wrong question
- **Dataset:** Illinois State Board of Education (ISBE) Report Card, *2026 Report Card Public Data Set*, sheet
  **Discipline**. School year **2025–26**. Page: https://www.isbe.net/Pages/Illinois-State-Report-Card-Data.aspx.
  File: https://www.isbe.net/_layouts/Download.aspx?SourceUrl=/Documents/2026-RC-Public-Data-Set.xlsx
  (read Dec 17, 2026; the file's own Revision History sheet shows version 4 dated Nov 17, 2026; SHA-256
  `fd61f0cb0478e140d76f5f8c532d2f7ce328e48693a71964be98f566eced5f25`).
- **Rows:** 3,828 school rows (plus 864 district rows and one statewide row). 201 columns.
- **Columns that matter:** `RCDTS` (15-digit id, written with dashes), `Level`, `School Name`, `Grades Served`,
  `# Students with Discipline Incidents`, `# Discipline Incidents`, counts by action (Expulsion, In-school Suspension,
  Out-of-School Suspension, Removal), and splits by student group, grade and duration.
- **Offense categories, exactly as ISBE names them:** Tobacco · Alcohol · Drug Offenses · Violence with Physical
  Injury · Violence without Physical Injury · Dangerous Weapon: Firearm · Dangerous Weapon: Other · Reason: Other.
  The Report Card glossary says discipline is split by incident type and duration.
- **No recess, play-time or defiance category exists.** "Reason: Other" is a catch-all, so I cannot say what is in it.
- **Id match to our results (rule: strip the dashes from `RCDTS`):** 2,481 of our 2,537 schools (97.8%) are in the file.
  - Schools with findings: 76 of 78. Schools with a clear open finding: 43 of 43.
  - none_found 629 of 642 · no_handbook 1,772 of 1,813 · unreadable 4 of 4.
  - But 26 of the 43 clear-finding schools have no usable "# Discipline Incidents" number: 9 are blank and 17 show "*"
    (hidden by the state). Only 17 have a number.
- **Also checked:** ISBE's district-level "Exclusionary Discipline" files (suspensions, expulsions, master file; page
  https://www.isbe.net/discipline). District level only, no offense category, so they are less useful than the Report Card.
- **Verdict: no usable data for recess.** If the planner later wants a different Illinois finding (for example a rule
  about suspending young children), the Report Card sheet is the file to join, and the id join already works.

## Minnesota — statewide only
- **Closest official source I could read:** Minnesota Department of Education (MDE), *Report to the Legislature on
  Disciplinary Incidents and Resulting Actions* (DIRS; Minn. Stat. 121A.06, subd. 3).
  2026 report (covers 2021–22 to 2023–24): https://www.lrl.mn.gov/docs/2026/mandated/261038.pdf
  (SHA-256 `ac180d22d2d5fd38a6af5f929ed7751dcaebc4dd4b8efc29092cfe87ebd28c36`).
  2023 report: https://www.lrl.mn.gov/docs/2023/mandated/230739.pdf
  (SHA-256 `4174b736f789ce89ebf227fa9e43be2727d1edad2e7a16eb8a1cc2c6479de9c9`).
- These are **statewide totals in a PDF**, not school rows. The word "recess" appears 0 times in either report.
- **Offense types, as MDE names them (Appendix B):** includes "Disruptive/disorderly conduct/insubordination", which is
  the largest type (20,586 incidents in 2023–24, 26.6% of actions). MDE notes that districts decide for themselves
  what goes in that type. Actions (Appendix C): administrative transfer, exclusion, expulsion, in-school suspension,
  out-of-school suspension, removal by hearing officer, other.
- **Couldn't read:** MDE's discipline page (`education.mn.gov/MDE/dse/disc/`) answers automated visits with a captcha,
  so I did not use it. The MDE Data Center (`pub.education.mn.gov/MDEAnalytics`) is an interactive app and I found no
  file link behind it.
- **ID match rate:** not computed, because no school-level file was readable.
- **Verdict: no usable data.** Even if a school-level file turns up, the category closest to our findings is
  "Disruptive/disorderly conduct/insubordination", which is not recess.

## Oklahoma — only federal numbers, and the state doesn't check them
- **OSDE's own discipline report is firearms only** (Annual Incident and Firearms Report; business rules
  `Student-Discipline-Firearms-Report.pdf`).
- **School report card (oklaschools.com), read in a browser on Dec 17, 2026 (the page is built by JavaScript):** each school's *School climate and safety* page shows suspension and
  expulsion counts, but they come from the federal Civil Rights Data Collection (CRDC), and the page says: "2025 CRDC
  data isn't available for this report card. Showing 2021, the most recent CRDC year." It also says: "The Oklahoma
  Department of Education (OSDE) does not collect or validate these data."
- Its categories are harassment/bullying allegations, in-school suspensions, out-of-school suspensions and expulsions.
  No offense reason, no recess.
- **Why I did not use it:** the job says official state sources only; these are federal numbers from 2021 that the state
  does not validate, and they say nothing about recess.
- **ID match rate:** not computed, because there is no usable dataset.
- **Verdict: no usable data.**

## What I did not do (on purpose)
- No `public-data/live/suspension/il.json`, `mn.json` or `ok.json`. No hash check, schema or tests for them, since there
  is no file to check.
- No new note on Illinois, Minnesota or Oklahoma school pages (EN or ES).
- No new line on /method. The /method line stays California-only.
- Raw downloads are kept outside git in `~/Hackathons/GenHacks/data/written-vs-real-states/`.

## If a state ever does publish something usable
A school-level file qualifies only if (1) it counts the same thing the handbook words are about, (2) its ids join to
ours at a high rate, and (3) it is official state data with a year on it. Then copy the California pattern in
`research/suspension/` (`build-site-data.ts`, `site-schema.ts`), name the state's offense categories exactly as the state
does, and add a test that the page text never says a school "broke" a law.
