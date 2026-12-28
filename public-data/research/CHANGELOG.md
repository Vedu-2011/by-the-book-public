# By the Book research dataset — change log

Newest first. Generated from `research/dataset/changelog.ts` by `research/dataset/build.ts`; the /data page shows the same list.

## 1.2.5 — 2026-12-28

- In recess-withholding-states.csv, North Carolina changed from UNCLEAR to BAN. AI read State Board of Education Policy SHLT-000 in a browser, and the row now has its exact text. It is a Board policy, not a statute, and how it is enforced on districts is a question for an expert. No handbooks are checked in North Carolina.
- California's quote was matched word for word with the official page, opened in a browser. Its checked date is now December 28, 2026, and its grades are more exact. No other state's row changed, and no finding, handbook or panel number changed.

## 1.2.4 — 2026-12-28

- In recess-withholding-states.csv, AI went through all 51 rows again; the official text could not be opened for California and North Carolina, so their checked dates did not move. Alabama changed from NONE to UNCLEAR: the State Board's 2019 physical education course of study calls withholding recess for behavior an inappropriate practice, and it is not settled whether that binds schools. No other state's type changed.
- North Carolina has a new official link, because the old one opened an error page. Notes now say what was searched for each NONE state.
- The codebook now says an AI sorted the state-law list, and says more exactly what LIMIT and POLICY_ONLY mean. No finding, handbook or panel number changed.

## 1.2.3 — 2026-12-25

- Removed 11 rows from findings.csv. They were one possible finding, shown at 11 schools in one California district. The sentence is in the booklet for the district's child-care program, not in a school handbook. Findings went from 872 to 861. The finding counts in handbooks.csv, and the finding count, level and handbook_state columns in the California panel, changed to match. No clear finding changed.

## 1.2.2 — 2026-12-25

- Words only: the codebook and methods now call the counts documents, not handbooks, because some of the files are not a general student or family handbook. No row, column or number changed.

## 1.2.1 — 2026-12-25

- Removed 3 rows from handbooks.csv, all for one school: they were spam ads, not handbooks. Handbook files went from 2,065 to 2,062, and the school's 2 rows left the California panel because no handbook was found for it. No finding changed.

## 1.2.0 — 2026-12-24

- Added recess-withholding-states.csv: one row for each of the 50 states and DC, with the rule type (BAN, LIMIT, UNCLEAR, POLICY_ONLY or NONE), citation, official link, exact text where there is one, and the day it was checked. The codebook explains every column. It is also in the zip.
- Findings: 139 rows were removed because a hand read found the quoted sentence does not say what the finding claims (for example a table-of-contents line, or text that says the opposite), and 1 row at a middle school changed from clear to possible because the handbook it came from is for younger grades. Findings went from 1,011 to 872. Handbook rows list the same handbooks as in 1.1.0, but their finding-count columns changed to match. In laws.csv, the Minnesota and Oklahoma rows now fill the accuracy-test columns from their Dec 23 hidden test (Minnesota passed, Oklahoma did not). No columns were added or removed.
- Still four states checked against handbooks: California, Illinois, Minnesota and Oklahoma.

## 1.1.0 — 2026-12-21

- Added three tables covering every state: handbooks.csv (the denominator), findings.csv and laws.csv, each with a Parquet copy, plus one zip.
- Added NCES school and district ids and Internet Archive links where we had them.
- The data is now licensed CC BY 4.0 (the build code stays MIT).

## 1.0.0 — 2026-12-17

- First release: per-state findings and school × law panel files for California, Illinois, Minnesota and Oklahoma (CSV and JSON), with a codebook, a citation file, the validation numbers and the methods PDF.
