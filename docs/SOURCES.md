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
- Recess, Education Code § 49056
  - Section text (unofficial copy): https://codes.findlaw.com/ca/education-code/edc-sect-49056/ (snippet only)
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
- Minnesota and Oklahoma two-reader census (the "Both readers confirmed …" line on /mn and /ok): the blind sets and
  both readers' labels are in the repo, `bench/census/mn` ([folder](../bench/census/mn/)) and `bench/census/ok`
  ([folder](../bench/census/ok/)). Each has `to-label.csv` (the blind set: MN 52 rows, OK 28 rows, no engine answers),
  `labels-claude.csv` and `labels-codex.csv` (the two readers), and `GUIDE.md` (what the readers were told). Method and
  results: [docs/CENSUS.md](CENSUS.md), section "Minnesota and Oklahoma". These are our own files, not an outside source.

- Saved copies of handbook pages: Internet Archive Wayback Machine, https://web.archive.org (CDX API; how we used it
  and its terms: docs/ARCHIVE.md). Shown on school/district pages with a link to every copy.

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
Each person looked at example findings, not the whole project. Each quote is their exact words; each gave written
permission by email to quote them. The emails are private correspondence with no public link, so nobody's email
address is listed here.
- **Cassie Creswell**, executive director, Illinois Families for Public Schools. Permission given by email, Nov 30, 2026.
  She looked at some Illinois findings. Exact words:
  "This seems like a helpful tool for Illinois families. Even though our Right to Play law was passed and went into
  effect more than five years ago, we continue to hear from families in school districts that aren't in compliance,
  and having a way to search across multiple schools for instances where schools' own policies are in conflict with
  the School Code would be helpful for advocates talking to policymakers at the state level."
- **Rebecca London**, Professor and Chair of Sociology, UC Santa Cruz. Permission given by email, Dec 1, 2026. She
  looked at example findings. Exact words: "This is really great work." (Her permission covers this one line only.)
- **Hannah R. Thompson**, Director, Nutrition Policy Institute, University of California. Permission given by email,
  Dec 1, 2026. She looked at example findings. Exact words: "What amazing work... this could be incredibly useful."

## Numbers we might quote (open the original and confirm the wording before any goes public)
- An Assembly committee analysis of SB 291 cites a Gallup poll in which 77% of principals reported taking recess
  away as punishment: https://aedn.assembly.ca.gov/sites/aedn.assembly.ca.gov/files/SB%20291%20(Newman).pdf (snippet only)

## The event
- GenHacks rules, dates, tracks, judging: https://genhacks-open.devpost.com (live page, Nov 24, logged-in browser)
