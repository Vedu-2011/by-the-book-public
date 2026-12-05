# ssn-collection — no Social Security numbers on school forms (Education Code § 49076.7)

- Official URL: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49076.7.&lawCode=EDC
- Read on: 2026-11-26 (Claude Code, lane claude-c), in a real Chrome browser (plain `curl` gets HTTP 403). Text copied
  from the page element `#codeLawSectionNoHead`, not from memory.
- The prompt asked to verify the section number: it is § 49076.7 (Chapter 6.5 Pupil Records, Article 5 Privacy of
  Pupil Records).
- History line on the page: "Added by Stats. 2016, Ch. 184, Sec. 1. (AB 2097) Effective January 1, 2017."
- Card: `engine/cards/drafts/ssn-collection.json` (status draft)

## Exact text relied on

**49076.7.** (a) The Legislature finds and declares both of the following:

(1) Pupil data privacy is a priority because pupils are at risk for identity theft when providing their social
security numbers.

(2) A technical brief titled "Data Stewardship: Managing Personally Identifiable Information in Electronic Student
Education Records" published by the United States Department of Education states that social security numbers are
the single most misused piece of information by criminals perpetrating identity thefts.

(b) A school district, county office of education, or charter school shall not collect or solicit social security
numbers or the last four digits of social security numbers from pupils or their parents or guardians unless otherwise
required to do so by state or federal law.

(c) The department may additionally prohibit the collection and solicitation of other personally identifiable
information, as recommended by the Superintendent and approved by the state board.

## Facts for the card

- Effective date: January 1, 2017. Card: `effectiveDate` 2017-01-01, `appliesFrom` 2017-18 (first full school year).
- Who: school districts, county offices of education and charter schools; protects pupils AND their parents or
  guardians. No grade limit → K–12, charters true.
- Kind: conflict (a handbook or form that asks families for a full SSN or its last four digits).
- Exception: "unless otherwise required to do so by state or federal law." The section does not name those laws. Our
  crawl shows the common case: free/reduced-price meal applications that ask for the last four digits of an ADULT
  household member's SSN for a federal benefit program (the schools themselves cite this). I did not open the federal
  meal law today → the card makes those lines "possible" at most (override), never clear.
- Not covered: staff SSNs (employment), students told to get their own SSN for college applications, advice to keep
  Social Security cards safe.

## Real sentences from our crawl (for the planner to hand-check — not published)

Searched `$DATA_DIR/text/*.jsonl` (read only) on 2026-11-26: 966 lines mention "social security" in 335 files.
Nearly all of them restate this law ("you never have to provide a Social Security number to have your child enrolled")
or the federal records-privacy definitions. I did not find a line that plainly asks families for an SSN.

| # | School (as our data maps it) | Year | Page | URL | Sentence | My read |
|---|---|---|---|---|---|---|
| 1 | Mueller Charter (Robert L.) | 2026-27 | 70 | https://static1.squarespace.com/static/64893f3b41e2387ad98992fe/t/6a8331afeac4c679b38ecbb5/1786982831229/MCS+Board+Policy+Manual+2026-2027_08.13.2026.pdf | "However, the last four digits of an adult household member's Social Security number may be solicited and/or collected if required to establish eligibility for federal benefit programs such as free or reduced-price meals." | Federal-program exception → no conflict (card: override → possible at most). |
| 2 | Biggs Unified district handbook | 2026-27 | 166 | https://d16k74nzx9emoe.cloudfront.net/d8669ea4-5f6a-4528-90f8-ada49330ef60/26-27%20PS%20Handbook.pdf | "Opcional: (el procesamiento de este formulario no depende de la inclusión del SSN) últimos cuatro dígitos del número de Seguro Social (SSN, por sus siglas en inglés) del proveedor de ingresos principal u otro miembro del hogar" | A meal-benefit form inside the handbook asks (optionally) for the last 4 digits. Spanish — the English card will not see it. Hand-check whether the English form says "optional" too. |
| 3 | Opportunities for Learning - Duarte | 2026-27 | 112 | https://ofyoflschools.org/wp-content/uploads/2026/10/2026.27_OFL-BP_HBK_Final-compressed.pdf | "Ask your parents for your Social Security number (required on many college applications)." | Not the school collecting it → no conflict. Card ignores "college applications". |
| 4 | Selma Unified district handbook | 2025-26 | 27 | https://resources.finalsite.net/images/v1753126076/selmausdorg/zvaxyvlbcxfqvqp94tks/ParentStudentHandbook2025-2026English.pdf | "Pupils and their parents or guardians should not be asked to provide their social security numbers or the last four digits of the social security numbers unless required by state or federal law." | Restates the law → no conflict (card ignore). |

Honest note: this card is crisp and easy to check, but our crawl has almost no lines that appear to conflict with it.
Its value is the "nothing found" result plus catching enrollment forms that sneak in an SSN box.

## Prefilter cost (code only, whole crawl, 2,519 text files, $0)
823 windows in 316 files (recess: 1,026 windows).
