# SOURCES — By the Book (GenHacks)
Nothing goes in the UI, the video or the Devpost page unless it is listed here with a link.
Planner opened or searched each of these on Nov 24–25, 2026. "Snippet only" = seen in search results, page not opened.

## The laws
- Recess health guidance: [AAP 2026 policy statement, “The Crucial Role of Recess in School”](https://doi.org/10.1542/peds.2026-077025) (checked Nov 28, 2026). The publisher abstract and recommendations describe recess benefits and recommend that it not be withheld for academic or punitive reasons. It is health guidance, not a statute.
- Repealed California recess rule, Education Code § 44807.5
  - Official chaptered bill: [SB 291, Chapter 863, Statutes of 2023](https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202320240SB291) (checked Nov 28, 2026). The bill states: “Section 44807.5 of the Education Code is repealed.” It adds § 49056. The current-code section endpoint was blocked to automated access; this is the official chaptered bill text, not a current section page.
- Illinois School Code § 27-6.3 renumbered as § 27-715
  - [Official Illinois General Assembly FTP copy of § 27-715](https://www.ilga.gov/ftp/ILCS/Ch%200105/Act%200005/010500050K27-715.html) and [P.A. 104-391](https://www.ilga.gov/documents/legislation/PublicActs/104/104-0391.htm) (checked Nov 28, 2026). The statute heading says “(was 105 ILCS 5/27-6.3)” and the source note gives P.A. 104-391, effective Aug 15, 2025. The old-section page redirected/was blocked; the official statute and public act establish the renumbering.
- Illinois play time, School Code § 27-715 (formerly § 27-6.3; renumbered by P.A. 104-391)
  - Official text: https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm (read Nov 26, 2026)
  - The former section number is now a stub: https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-6.3.htm
- Restraint and seclusion, Education Code §§ 49005–49005.8 (DRAFT card only, off on the site)
  - Official text, read Dec 5, 2026 in a real browser: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49005.8&lawCode=EDC (and 49005, 49005.1, 49005.2, 49005.4, 49005.6). Saved word for word in engine/laws/edc-49005.md; notes in docs/laws/restraint-seclusion.md.
  - Also read the same day (no card): § 56521.1 (emergency interventions, engine/laws/edc-56521-1.md) and § 48915.5 (discipline of students with exceptional needs, engine/laws/edc-48915-5.md). Why no card: docs/SPECIAL-ED.md.
- Minnesota recess detention, Minnesota Statutes § 121A.611
  - Official text (Office of the Revisor of Statutes): https://www.revisor.mn.gov/statutes/2026/cite/121A.611 — the link the live /mn page uses (checked Dec 17, 2026)
- Oklahoma recess, 70 O.S. § 11-103.9(D): “No student shall be prohibited from participating in recess as a form of discipline.”
  - Enrolled bill on the Oklahoma Legislature site: https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/SB/SB1481%20ENR.PDF — the link the live /ok page uses (checked Dec 17, 2026)
- Recess, Education Code § 49056
  - Section text (unofficial copy): https://codes.findlaw.com/ca/education-code/edc-sect-49056/ (snippet only)
  - Official section page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056 (used as the law link in the FRONTIER write-up, Dec 22, 2026; returns 403 to scripts, open it in a normal browser)
  - Bill that added it, SB 291, chaptered text: https://legiscan.com/CA/text/SB291/2023 (snippet only)
  - State education department letter (revised Aug 1, 2025): https://www.cde.ca.gov/fg/it/sb291letter.asp (snippet only)
  - Law-firm explainer (notes the law does not make recess mandatory; covers charters; 2024 changes):
    https://www.procopio.com/new-california-recess-rules/ (snippet only)
  - News: https://www.kqed.org/news/11965268/californias-k-8-students-guaranteed-outdoor-time-with-new-recess-law (snippet only)
- Willful defiance, Education Code § 48900(k) and § 48901.1
  - https://codes.findlaw.com/ca/education-code/edc-sect-48900/ · https://codes.findlaw.com/ca/education-code/edc-sect-48901-1/ (snippets only)
  - SB 274 chaptered text: https://legiscan.com/CA/text/SB274/2023 (snippet only)
  - Administrators' association summary: https://content.acsa.org/new-law-effectively-ends-willful-defiance-school-suspensions-for-all-grades/ (snippet only)
  - State education department discipline page: https://www.cde.ca.gov/ls/ss/se/schooldiscipline.asp (snippet only)
- TO DO for the engine lane: fetch the OFFICIAL text of each section (leginfo.legislature.ca.gov) and save it in
  `engine/laws/` with its link and date. Nothing above is the official copy.

## Data
- Illinois public school directory: [ISBE Directory of Educational Entities](https://www.isbe.net/Pages/Data-Analysis-Directories.aspx)
  (download: https://www.isbe.net/_layouts/Download.aspx?SourceUrl=/Documents/dir_ed_entities.xls). File downloaded Nov 26, 2026;
  its `LastUpdated` field was Nov 25, 2026. The project keeps the NCES ID from this directory; the NCES Common Core of Data
  has latitude/longitude data that can be joined using that ID, but was not used as the Illinois school list.
- State public school directory (names, 14-digit CDS codes, grades, websites; email fields were removed in Sept 2024):
  https://www.cde.ca.gov/ds/si/ds/pubschls.asp · field list https://www.cde.ca.gov/ds/si/ds/fspubschls.asp ·
  change log https://www.cde.ca.gov/ds/si/ds/pubschchanges.asp (snippets only — the pipeline lane reads the field
  list before parsing; don't assume column names)

- Illinois state legislative districts (district shapes for the /il "By state legislative district" pages):
  U.S. Census Bureau TIGER/Line 2026 State Legislative Districts, Illinois (state code 17).
  House (lower chamber): [tl_2026_17_sldl.zip](https://www2.census.gov/geo/tiger/TIGER2026/SLDL/tl_2026_17_sldl.zip) ·
  Senate (upper chamber): [tl_2026_17_sldu.zip](https://www2.census.gov/geo/tiger/TIGER2026/SLDU/tl_2026_17_sldu.zip).
  Both links opened Dec 5, 2026 (zip files; the House file is dated Oct 6, 2026 by the server). Tab 4 builds
  `public-data/live/states/il/legislative.json` from them (Codex Tab 4, il-districts).
- Illinois school locations (to place each school in a district): NCES EDGE public school locations 2024–25,
  [EDGE_GEOCODE_PUBLICSCH_2425 map layer](https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_GEOCODE_PUBLICSCH_2425/MapServer/0).
  Opened Dec 5, 2026 (the layer's JSON description loads). Schools are joined by their NCES ID from the ISBE directory below.
- District size and locale (district demographics add-on, job 087): NCES Common Core of Data 2024–25 LEA directory
  [ccd_lea_029_2425_w_1a_073025.zip](https://nces.ed.gov/ccd/Data/zip/ccd_lea_029_2425_w_1a_073025.zip) and LEA membership
  [ccd_lea_052_2425_l_1a_073025.zip](https://nces.ed.gov/ccd/Data/zip/ccd_lea_052_2425_l_1a_073025.zip) (both listed on
  [nces.ed.gov/ccd/files.asp](https://nces.ed.gov/ccd/files.asp)), and NCES EDGE district locale codes
  [EDGE_GEOCODE_PUBLICLEA_2425.zip](https://nces.ed.gov/programs/edge/data/EDGE_GEOCODE_PUBLICLEA_2425.zip). Downloaded
  Dec 23, 2026; sizes and SHA-256 in [docs/data/district-demographics-codebook.md](data/district-demographics-codebook.md).
  Free or reduced-price lunch is not in these district-level files and is not included.
- Minnesota and Oklahoma two-reader census (the "Both readers confirmed …" line on /mn and /ok): the blind sets and
  both readers' labels are in the repo, `bench/census/mn` ([folder](../bench/census/mn/)) and `bench/census/ok`
  ([folder](../bench/census/ok/)). Each has `to-label.csv` (the blind set: MN 52 rows, OK 28 rows, no engine answers),
  `labels-claude.csv` and `labels-codex.csv` (the two readers), and `GUIDE.md` (what the readers were told). Method and
  results: [docs/CENSUS.md](CENSUS.md), section "Minnesota and Oklahoma". These are our own files, not an outside source.

- California school suspension counts, 2025–26 ("Written vs. real" note on school pages + one line on /method):
  California Department of Education [suspension data page](https://www.cde.ca.gov/ds/ad/filessd.asp), file
  [suspension26.txt](https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt), field definitions
  https://www.cde.ca.gov/ds/ad/fssd.asp. Downloaded Dec 5, 2026 (same SHA-256 `d367d6b6…52ee4` as the Nov 28 copy in
  docs/PRACTICE.md; the publisher refuses any other file). Columns used: `CumulativeEnrollment`,
  `Total Suspensions`, `Suspension Count Defiance-Only` (school rows, all students). Built into
  `public-data/live/suspension/ca.json` by `research/suspension/build-site-data.ts`; the /method line comes from
  `public-data/live/suspension/summary.json` (`research/suspension/build-summary.ts`). A `*` (hidden by the state for
  privacy) stays empty and the page says no state number was found.
  Students with disabilities (suggested by Prof. Derek Black, Dec 6, 2026): the same file, same schools, same columns,
  rows with `ReportingCategory=SD` ("SD = Students with Disabilities" on the CDE layout page above). Built into
  `public-data/live/suspension/ca-disability.json` by `research/suspension/build-disability.ts`; the /method sentences
  come from `public-data/live/suspension/ca-disability-summary.json` (`research/suspension/build-disability-summary.ts`;
  a test recomputes it, and recomputes every row from the saved raw file). The school page shows only the
  `Suspension Count Defiance-Only` count for this group, and only when the state published it.

- "Written vs. real" check for Illinois, Minnesota, Oklahoma (research only; nothing from these is shown on the site;
  full write-up and verdicts in [docs/WRITTEN-VS-REAL-STATES.md](WRITTEN-VS-REAL-STATES.md)), read Dec 17, 2026:
  - Illinois State Board of Education, 2026 Report Card Public Data Set (sheet "Discipline", school year 2025–26):
    https://www.isbe.net/Pages/Illinois-State-Report-Card-Data.aspx. District discipline files: https://www.isbe.net/discipline.
  - Minnesota Department of Education, Report to the Legislature on Disciplinary Incidents and Resulting Actions:
    https://www.lrl.mn.gov/docs/2026/mandated/261038.pdf and https://www.lrl.mn.gov/docs/2023/mandated/230739.pdf.
    MDE's discipline web page answered with a captcha and was not read.
  - Oklahoma State Department of Education, Annual Incident and Firearms Report (firearms only), and the oklaschools.com
    school report card "School climate and safety" page (federal Civil Rights Data Collection, 2021; OSDE says it does
    not collect or validate it): https://oklaschools.com.

- Saved copies of handbook pages: Internet Archive Wayback Machine, https://web.archive.org (CDX API; how we used it
  and its terms: docs/ARCHIVE.md). Shown on school/district pages with a link to every copy.

- Showcase handbook (home page, /story and the saved clear example on /check): Charles F. Brown Elementary (Mother Lode
  Union Elementary, El Dorado), Parent Student Handbook 2025–26, 21 pages:
  https://core-docs.s3.us-east-1.amazonaws.com/documents/asset/uploaded_file/2737/cbala/3305509/Charles_Brown_Handbook_25-26.pdf
  Read Nov 25, 2026 (fetched Nov 26 UTC); the school's own file. The page 19 sentence "Loss of recess may be issued by
  any staff member…" is the published finding in `public-data/live/results/09619296005599.json`, checked against
  California Education Code § 49056. Capri Elementary is the separate example for saved copies (see /judges).
- Round 3 whole-handbook test (job 081b, Dec 23, 2026): 100 CA + IL handbooks that were not in the accuracy answer keys, picked with seed
  `whole-v2-2026-12-23` (list, prompts, method and limits in `data/bench/whole-handbook-v2/`). Every number on /judges
  and in the Devpost drafts comes from `public-data/live/whole-v2.json` (written by `npx tsx scripts/whole-v2.ts score`).
  The answer keys are AI (claude-sonnet-5-5, claude-opus-5-5), not a lawyer; 116 sentences where they disagree are in
  `disagreements.csv` for a person to check.

## Real handbooks already seen (use these as the first real tests)
1. Mesa Union School, 2025–26 student/parent handbook (TK–8, Ventura County):
   https://mesaschool.org/wp-content/uploads/2025/11/2025-26-Mesa-Union-Student_Parent-Handbook-Google-Docs-1.pdf
   Opened Nov 24 (first 100,000 of 219,143 characters). Playground rules list "Sit out at recess" as the third-offense
   consequence; the cafeteria rules and the TK–3 academic honesty table also use loss of recess.
2. Language Academy of Sacramento, 2026–27 handbook (public charter, TK–8):
   https://d16k74nzx9emoe.cloudfront.net/739a7753-11ea-42e0-9d49-1c9231d73f9b/26.27%20Handbook%20ENGv2.pdf
   Opened Nov 24 (first 100,000 of 183,082 characters). The progressive discipline section lists a recess time-out
   as a possible consequence.
3. Vencil Brown Elementary (Roseville), 2024–25 guidebook:
   https://brown.rcsdk8.org/sites/main/files/24-25_brown_student-parent_guidebook.pdf
   Snippet only: consequences include loss of recess privileges. Not opened by the planner.
These are test inputs, not accusations. Each "appears to conflict" until a person reads the whole section.

## Look-alike checks
- Devpost (logged-in browser, Nov 24–25): "student handbook", "school handbook law", "school dress code",
  "student rights", "school policy compliance", "recess", "handbook audit" → nothing close.
- Name checks (Nov 25): "Fine Print" → two existing Devpost projects (so not used). "By the Book", "Rulebook",
  "Overruled" → no project with that name in the first results.
- New York Focus AI crawler, 678 districts, AI policies: https://highlandscurrent.org/2026/10/13/most-school-districts-dont-have-ai-policies/
- UC Nutrition Policy Institute, NIH grant to study the recess law with bell schedules:
  https://ucanr.edu/blog/nutrition-policy-institute-news/article/npi-awarded-national-institutes-health-grant-evaluate
- Arizona board using AI to check school documents against statutes:
  https://ppse.az.gov/news/how-arizona-state-board-private-postsecondary-education-using-ai-revolutionize-government

## People quoted (permission given by email)
Each person looked at example findings, not the whole project (Dr. Rianda's line is about the project's size; see her
entry). Each quote is their exact words; each gave written
permission by email to quote them. The emails are private correspondence with no public link, so nobody's email
address is listed here.
- **Cassie Creswell**, executive director, Illinois Families for Public Schools. Permission given by email, Nov 30, 2026.
  She looked at some Illinois findings. Exact words:
  "This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into
  effect more than five years ago, we continue to hear from families in school districts that aren't in compliance,
  and having a way to search across multiple schools for instances where schools' own policies are in conflict with
  the School Code would be helpful for advocates talking to policymakers at the state level."
- **Rebecca London**, Professor and Chair of Sociology, UC Santa Cruz. Permission given by email, Dec 1, 2026. She
  looked at example findings. Exact words: "This is really great work." Permission for a second line given by email, Dec 19, 2026 ("You can use my
  quote. Enjoy the hackathon."). Exact words: "You uncovered a source of data that Hannah Thompson and I had not thought
  of... We are thinking seriously about this and will be back in touch."
- **Hannah R. Thompson**, Director, Nutrition Policy Institute, University of California. Permission given by email,
  Dec 1, 2026. She looked at example findings. Exact words: "What amazing work... this could be incredibly useful."
- **Derek Black**, law professor, University of South Carolina, author of *Ending Zero Tolerance*. He read three example
  findings and wrote in an email on Dec 2, 2026. He approved quoting that Dec 2 email in writing on Dec 6, 2026 ("yes,
  you may quote my Dec. 2 email"; planner record, `_coord/by-the-book/EXPERT-SHOWCASE.md`). Only words from that email
  may be quoted; nothing from the Dec 3 phone call. Exact words: "First, let me say I am both flattered and very
  impressed by what you have done here. In fact, I could imagine your tool being very useful in my own research and
  would be interested to chat with you about other types of potential application. Second, yes, these three examples,
  as I read them, are inconsistent with California regs. Because the handbooks only “authorize” school officials (in
  their discretion) to impose these penalties, it is possible that no violations occur in practice. But on their
  face, the handbooks would permit the violations."
- **Dr. Catherine Ramstetter**, school health consultant, Successful Healthy Children; founding member of the Global
  Recess Alliance; co-author of the AAP recess policy. Permission given by email, Dec 21, 2026, for two lines from her
  Dec 3, 2026 emails. She looked at example findings. Exact words: "At a glance, it seems accurate. I especially
  appreciate the information about how it works and how it checks accuracy." and "It could be a helpful tool for other
  school leaders and recess advocates."
- **Davrina Rianda**, MD, PhD (use "Dr. Rianda"), Assistant Project Scientist, Nutrition Policy Institute (UC ANR).
  Permission given by email, Dec 23, 2026, for one line from her Dec 21, 2026 email. She was one of the UC team who met
  with me that day. The line praises the project's size; it does not check or validate any result, so never present it
  that way. Exact words: "It is very impressive that you initiated and developed such an extensive project."
- One more expert read example findings but has not given written permission to be named or quoted: a kinesiology
  professor who studies children's play at school. They are described by role only, never named or quoted word for
  word. Log: `docs/FEEDBACK.md`.

- **Derek Black**, law professor, University of South Carolina. Email of Dec 2, 2026 (permission on file per the
  planner): he suggested comparing what handbooks say with the suspensions schools actually report. The site says
  only "suggested by Prof. Derek Black" on /method. His exact Dec 2 words (entry above) are quoted on /judges and in
  the Devpost write-ups.

## Numbers we might quote (open the original and confirm the wording before any goes public)
- An Assembly committee analysis of SB 291 cites a Gallup poll in which 77% of principals reported taking recess
  away as punishment: https://aedn.assembly.ca.gov/sites/aedn.assembly.ca.gov/files/SB%20291%20(Newman).pdf (snippet only)
- “Why I built this” (all write-ups): recess laws have no tracking systems. Slate, Sept 5, 2026, “The Case for Letting High
  Schoolers Goof Off”: https://slate.com/technology/2026/09/recess-high-school-teenagers-learning.html (read Dec 23, 2026).
  One sociology professor, in a passage about recess laws across the country, not only California. We paraphrase and don't name her here.
- Close work named in both write-ups and the research note (pages opened Dec 23, 2026):
  - ACLU of Texas, July 24, 2024: letters to 51 districts whose 2023-24 dress codes "appear to still be in violation of the Texas
    CROWN Act" (for some, the most recent earlier code). We write "appeared to conflict":
    https://www.aclutx.org/press-releases/aclu-texas-finds-51-school-districts-likely-remain-violation-crown-act/
  - ACLU of Texas, Jan 31, 2024: 2022-23 codes of 1,178 of 1,207 districts:
    https://www.aclutx.org/press-releases/aclu-texas-study-reveals-majority-texas-public-schools-still-have-discriminatory/
  - Brightmine, AI checks of employee handbooks: https://www.brightmine.com/us/products/automated-handbook-management/
  - NaLette Brodnax, talk, text of about 15,000 school handbooks:
    https://annenberg.brown.edu/events/top-down-discipline-role-carceral-ideology-formation-public-schools-disciplinary-regimes
  - Brown and Malloy, 2025, handbooks of 802 charter schools:
    https://www.cambridge.org/core/journals/journal-of-race-ethnicity-and-politics/article/engaged-or-obedient-racially-differentiated-models-of-democratic-education/B323386997442FE825027EBCAD177B01

## The event
- GenHacks rules, dates, tracks, judging: https://genhacks-open.devpost.com (live page, Nov 24, logged-in browser)
