# Illinois — play time (recess) as discipline

Lane claude-d · branch feat/illinois · first written Nov 26, 2026.
Data lives in `$DATA_DIR/states/il/` (gitignored). Code: `pipeline/states/il/`. Nothing here has been read by the AI yet.

## 1. The law — read from the official site, not from memory

**Heads-up: the section number changed.** `105 ILCS 5/27-6.3` (the number in BIG-PLAN) is now only a stub:
"Sec. 27-6.3. (Renumbered). (Source: Renumbered as 105 ILCS 5/27-715 by P.A. 104-391.)"
The text now lives in **105 ILCS 5/27-715**. Cite that number.

- Official page: https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm
- Old-number stub: https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-6.3.htm
- Read: Nov 26, 2026, 11:00 AM PT (Illinois General Assembly website). Source line on the page: "(Source: P.A. 104-391, eff. 8-15-25.)"
- (The old link pattern `ilga.gov/legislation/ilcs/fulltext.asp?DocName=…` now returns 404 because the site was rebuilt.)

### Subsection (e), exact text
> (e) All public schools shall prohibit the withholding of play time as a disciplinary or punitive action, except when a student's participation in play time poses an immediate threat to the safety of the student or others. School officials shall make all reasonable efforts to resolve such threats and minimize the use of exclusion from play to the greatest extent practicable and in accordance with subsection (d).

### The rest of the section, exact text (it gives (e) its meaning)
> Sec. 27-715. Play time required in elementary school.
> (a) All public schools shall provide daily time for supervised, unstructured, child-directed play for all students in kindergarten through grade 5. Play time must allow unstructured play, and may include organized games, but shall not include the use of computers, tablets, phones, or videos. Schools are encouraged to provide play time outdoors, but it may be held indoors. If play time is held indoors, schools are encouraged to provide it in a space that promotes physical activity. Time spent dressing or undressing for outdoor play time shall not count towards the daily time for play.
> (b) Play time shall not count as a course of physical education that fulfills the requirements of Section 27-710 of this Code, nor shall time spent in a course of physical education count towards the daily time for play.
> (c) Play time shall be considered clock hours for the purposes of Section 10-19.05. For any school day 5 clock hours or longer in length, the total time allotted for play for students in kindergarten through grade 5 must be at least 30 minutes. For any school day less than 5 clock hours in length, the total time allotted for play each school day must be at least one-tenth of a day of attendance for the student pursuant to Section 10-19.05. Play time may be divided into play periods of at least 15 consecutive minutes in length.
> (d) For students with disabilities, play time shall comply with a student's applicable individualized education program (IEP) or federal Section 504 plan.

### What it covers
- **Who:** "All public schools" (district-run and charter; the section draws no line).
- **Grades:** the play-time duty in (a) and (c) is for **kindergarten through grade 5**. (e) itself says "all public schools"
  and doesn't repeat the grades, but "play time" is the K–5 play time set up in (a). So the card should cover K–5 only.
- **Exception in (e):** withholding is allowed only when the student's taking part "poses an immediate threat to the
  safety of the student or others". Even then staff must try to resolve the threat and keep exclusion as small as
  practicable, in line with (d).
- **(d):** for students with disabilities, play time follows the IEP or 504 plan.
- **Also useful for the card (not part of (e)):** at least 30 minutes on a day of 5+ clock hours, in blocks of at least
  15 minutes (c), and PE doesn't count as play time (b). Those could be a second Illinois card later.
- **Not covered:** private schools (they are on a different sheet of the ISBE file, which we don't import).

For the reader prompt: the California card asks about "recess withheld as punishment". Illinois says "play time",
and handbooks may say recess, play time, free time or "loss of recess". The safety exception is narrower than
California's, which also has its own exception list. So this needs its own card. It isn't a copy of the California one.

## 2. The school list

**File:** ISBE "Directory of Educational Entities", `dir_ed_entities.xls` (the current-year file).
- Page: https://www.isbe.net/Pages/Data-Analysis-Directories.aspx
- Download: https://www.isbe.net/_layouts/Download.aspx?SourceUrl=/Documents/dir_ed_entities.xls
- Downloaded: Nov 26, 2026. The file's own `LastUpdated` column says `20261125` (Nov 25, 2026), so ISBE refreshes it daily.
- Saved as: `$DATA_DIR/states/il/raw/directory/isbe-dir_ed_entities-2026-11-26.xls` (3,010,560 bytes).
- Sheet used: "1 Public Dist & Sch" (4,862 rows: 3,867 schools, 851 districts, 109 district-authorized charters,
  10 state-authorized charters, 9 state-authorized charter "districts", 16 "Other" cooperative high schools).
  Other sheets (special-ed, ROE programs, career centers, private schools, detention centers) are not imported.

**Does it really have website URLs? Yes, but most point to the district.** There's a `Website` column.
- 2,332 of the 2,537 kept schools have a website.
- 1,275 of those 2,332 are the same address as their district's website (e.g. the whole district lists one site),
  so only **1,057 schools have a school-specific website**.
- 205 schools have no website. 162 of those can still be covered through their district's website, which leaves
  **43 schools with no website at all**, in the file or through their district.
- 793 of the 860 districts have a website.
- No latitude/longitude in this file, so `lat`/`lng` are null. The NCES CCD has them and joins on the `ncesId` we keep.
  Not needed for this step.

We didn't use NCES CCD for the list: ISBE is the state's own list, it's refreshed daily, and it already has websites.

**Conversion.** The file is old-format Excel (.xls). `pipeline/states/il/xls_to_tsv.py` turns the sheet into a TSV and
keeps only these columns: county, record type, RCD, type, school code, name, city, grades, NCES ID, website, last
updated. **Administrator names, phone numbers and street addresses are never copied.**
```
python3 -m venv /tmp/xlsenv && /tmp/xlsenv/bin/pip install xlrd==2.0.1
/tmp/xlsenv/bin/python -I pipeline/states/il/xls_to_tsv.py "$DATA_DIR/states/il/raw/directory/isbe-dir_ed_entities-YYYY-MM-DD.xls" "$DATA_DIR/states/il/raw/directory/isbe-public-YYYY-MM-DD.tsv"
```
(xlrd is used only for this one-time step on the builder's machine. It isn't a project dependency.)

## 3. Import → `$DATA_DIR/states/il/schools.jsonl`

`npx tsx pipeline/states/il/import.ts` → **2,537 schools** (60 charters) in 102 counties, and `districts.jsonl` (860).
- Kept: record types `Sch`, `Dist Auth Chtr` and `State Auth Chtr`, where any grade in `GradeServed` is K–5.
  ISBE grade codes: `P` = pre-K (shown as "PK"; Illinois has no TK), `U` = ungraded (ignored), and lists like `P-3,7-8`.
- Skipped: 1,438 with no K–5 grade (high schools, middle schools, pre-K only) · 11 with no grade span · 16 "Other".
- Fields: the same as `SchoolSchema` (`cds`, `name`, `district`, `districtCds`, `county`, `city`, `gradeLow`, `gradeHigh`,
  `charter`, `website`, `lat`, `lng`), plus `ncesId` and `state: "IL"`. Checked with `IlSchoolSchema` in `parse.ts`.
- **IDs differ from California:** `cds` holds ISBE's 15-character RCDTS code (Region 2 + County 3 + District 4 + Type 2
  + School 4). District numbers can carry a letter (`113A`) and charters end in `C` (`201C`). `districtCds` = the
  11-character RCDT. They don't pass California's 14-digit `SchoolSchema` on purpose. The lead decides how the site
  shows non-California IDs (see the open question in the handoff).
- Charters: `charter: true`. The crawler doesn't give charters their district's file (same rule as California).
  Whether an Illinois charter really follows its authorizer's handbook hasn't been checked.

## 4. Crawl → `$DATA_DIR/states/il/`

`npx tsx pipeline/states/il/run.ts` runs the shared polite crawler (`pipeline/find`, `pipeline/fetch`) unchanged.
It obeys robots.txt, sends at most 1 request per second per site, caches everything and can resume. It sets `DATA_DIR`
to `$DATA_DIR/states/il`, so candidates, documents, raw files, text, the HTTP cache and `run.log` all land there.
Running in tmux session `genhacks-il` under `caffeinate -dimsu`. Log: `$DATA_DIR/states/il/run.log`.
Rerun the same command to resume. `--report-only` just rebuilds `report.json`.

## 5. Results — run finished Nov 26, 2026, 2:54 PM PT (`$DATA_DIR/states/il/report.json`)

Raw counts from the files in `$DATA_DIR/states/il/`. Crawl time: 65 min after the resume (it was paused once at ~620 sites).

**Sites:** 1,141 websites (school sites + district sites, each once), all crawled.
ok 918 · unreachable 198 (404s, DNS failures, robots.txt that wouldn't load) · robots.txt said no 15 · blocked (401/403/429 or bot check) 10.

**Schools (every school lands in exactly one bucket, same rules as California's coverage):**
| Bucket | Schools |
|---|---:|
| Tried | 2,537 |
| With any handbook-looking link (own site or district's) | 1,399 |
| Readable: school's own file | 143 |
| Readable: district's file only | 653 |
| Scanned only (image PDF) | 0 |
| Blocked (every place we could look said no) | 140 |
| None (no site, no candidate, or candidates that failed) | 1,601 |

So **796 schools (31%) have a readable handbook-looking file** (own or district).

**Files (the pick list, max 3 per site, `raw/doc-links.jsonl`):** 493 picked · **484 readable text** · 9 scanned · 0 failed.
- Kinds: PDF 311 · Google Doc 101 · web page 75 · Word 6. Readable pages in total: 23,385.
- School year read from the file: 2026-27 273 · 2025-26 46 · 2024-25 15 · older 24 · unknown 135.
  (The 24 older ones include 2015-16 books still linked from school sites. The engine's "newer-unread" flag handles that.)
- "Readable" means we have the text of a handbook-looking file. A person hasn't checked that each one is the handbook.

**Estimated cost to read them with the current engine:** 484 readable files × $0.0011 = **$0.5324**. Not started.

**Disk:** the HTTP cache (`raw/cache`) is 18 GB (the California cache is 19 GB too). The MacBook had ~28 GB free after the run.

## 6. Example handbook passages for human review

Searched the Illinois crawl text cache on Nov 26, 2026 (read-only). These are source passages to hand-check, not findings
that a school conflicts with the law. Pages refer to the crawled text files.

| School or district handbook | School year | Page | Passage | Source |
|---|---|---:|---|---|
| Sandridge Elem School | 2026-27 | 67 | “Students who receive lunch detention may not have recess.” | [2026-2027 Student Handbook](https://resources.finalsite.net/images/v1788280540/sandridgesd172org/imcbcuhdwbrnwtodz3nl/2026-2027StudentHandbook.pdf) |
| St Jacob Elem School | 2026-27 | 23 | “The student may serve a lunch and/or recess detention as a consequence for being sent to the office.” | [FINAL 26-27 St. Jacob Student Handbook](https://docs.google.com/document/d/1BdpA6ewgp59-OqxtxH8CuDNOlCYKeVQRAfv5EcXBYAo/edit) |
| Lisbon CCSD 90 (district handbook) | 2025-26 | 18 | “Students may be required to stay in at noon or other recess time to complete these assignments.” | [Parent-Student Handbook 2025-2026](https://lisbon.k12.il.us/wp-content/uploads/2025/09/student-parent-handbook-2025-2026.pdf) |
| South Fork SD 14 (district handbook) | 2026-27 | 25 | “If a student is too ill to participate in P.E. he/she is also too ill to participate in recess.” | [Elementary Handbook 2026-2027](https://www.southforkschools.com/vimages/shared/vnews/stories/51fbbbd966d6b/Elementary%20Handbook%202026-2027%20-%20Final.pdf) |
| West Chicago ESD 33 (district handbook) | 2026-27 | 20 | “When a student has a medical exclusion for physical education, he/she will not be allowed outdoors during recess for that same period of time.” | [26-27 Final District 33 Student/Parent Handbook](https://docs.google.com/document/d/1njiC9wQrWxJB42jjNKv8hE6bFX0Yjls6ggAMitCQGxU/edit) |
