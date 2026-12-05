# immigration-questions — no citizenship or immigration questions (Education Code § 234.7(a)(1))

- Official URL: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=234.7.&lawCode=EDC
- Read on: 2026-11-26 (Claude Code, lane claude-c), in a real Chrome browser (plain `curl` gets HTTP 403). Text copied
  from the page element `#codeLawSectionNoHead`, not from memory.
- The prompt asked to verify the number: it is § 234.7 (Title 1, Chapter 2 Educational Equity, Article 5.7 "Pupil
  Protections Relating to Immigration and Citizenship Status").
- History lines on the page: "Article 5.7 added by Stats. 2017, Ch. 493, Sec. 5." and, for the current version,
  "Amended by Stats. 2025, Ch. 664, Sec. 3.3. (AB 495) Effective January 1, 2026."
- Card: `engine/cards/drafts/immigration-questions.json` (status draft)

## Exact text relied on (the card only checks (a)(1); the rest of the section is about enforcement visits, records,
## parent notices and model policies — not something one handbook sentence can show)

**234.7.** (a) Except as required by state or federal law or as required to administer a state or federally supported
educational program, school officials and employees of a local educational agency shall not do either of the following:

(1) Collect information or documents regarding citizenship or immigration status of pupils or their family members.

(2) Allow an officer or employee of an agency conducting immigration enforcement to enter a nonpublic area of a
schoolsite for any purpose without being presented with a valid judicial warrant or judicial subpoena, or a court
order. […]

(l) For purposes of this section, the following definitions apply: […]

(2) "Local educational agency" means a school district, county office of education, or charter school.

(3) "Schoolsite" means an individual school campus of a school district, county office of education, or charter
school, an area where a local educational agency's school-sponsored activity is currently being held, or a schoolbus
or other transportation provided by a local educational agency.

([…] = text left out here; it is on the official page. I quote only what the card relies on.)

## Facts for the card

- Effective date: the page shows the article was added by Statutes of 2017, Ch. 493. The page does NOT print the
  2017 effective date. Statutes of 2017 normally took effect January 1, 2018, but I did not confirm that on an official
  page → card `effectiveDate` null, `appliesFrom` 2018-19 (safe: later than any possible start). Planner: confirm.
- Who: officials and employees of a "local educational agency" = school district, county office of education, or
  charter school ((l)(2)). Protects pupils AND their family members. No grade limit → K–12, charters true.
- Kind: conflict (a handbook sentence that requires or asks for citizenship/immigration information or documents).
- Exceptions: "as required by state or federal law or as required to administer a state or federally supported
  educational program." Our crawl shows schools collecting national-origin facts for English-learner programs
  "separately from enrollment" — card makes "special program" / "federally supported" passages possible at most.
- Not covered: staff hiring ("proof of citizenship or legal alien status" for employees), passports for an
  international school trip, "good citizenship" awards and grades.

## Real sentences from our crawl (for the planner to hand-check — not published)

Searched `$DATA_DIR/text/*.jsonl` (read only) on 2026-11-26. "Citizenship" appears in thousands of lines, mostly
"good citizenship" awards and the school restating this law ("Proof of citizenship is not required"). I found no line
that plainly asks families for citizenship papers at enrollment.

| # | School (as our data maps it) | Year | Page | URL | Sentence | My read |
|---|---|---|---|---|---|---|
| 1 | Markham Elementary (Oakland Unified) | 2024-25 | 13 | https://docs.google.com/document/d/1bXZBHPAyEXictO3o52mGGD2uznCE22Hyrm4XNe1Nm2Y/edit | "Visitors will need a state ID, passport, or green card to move beyond the office." | Hand-check. Asks visiting family members for an ID; a state ID is offered, so it may only be an ID check. The card will not catch it (no word "citizenship"). |
| 2 | Mueller Charter (Robert L.) | 2026-27 | 74 | https://static1.squarespace.com/static/64893f3b41e2387ad98992fe/t/6a8331afeac4c679b38ecbb5/1786982831229/MCS+Board+Policy+Manual+2026-2027_08.13.2026.pdf | "MCS may ask for (but do not require) place of birth, U.S. entry date, and date first attending U.S. school." | Special-program exception (English learners), collected apart from enrollment → no conflict. |
| 3 | Elk Grove Unified district handbook (our data: Robert J. McGarvey Elementary, Zehnder Ranch Elementary) | 2026-27 | 74 | https://d16k74nzx9emoe.cloudfront.net/b52f5675-f6b8-4ca5-9605-ca02b861a690/2026-27-District-Handbook.pdf | "Proof of citizenship is not required for enrollment purposes." | Restates the law → no conflict (card ignore). |
| 4 | Happy Valley Elementary district file | unknown | 5 | https://content.myconnectsuite.com/api/documents/c57f4d3870d344e7bd040e72777eab30.pdf | "All employees must meet the following legal requirements for employment: proof of citizenship or legal alien status, …" | Staff, not pupils → no conflict (card ignore "employment"). Also: this file is a staff handbook, not a student one. |

Honest note: crisp law, easy to check, but like the SSN card it mostly confirms that handbooks say the right thing.

## Prefilter cost (code only, whole crawl, 2,519 text files, $0)
1,810 windows in 548 files (recess: 1,026). Most are rights notices that the ignore list drops after the read; a cheaper
card would need an "ignore before read" step in the engine (lead's call).

## Card limit
`must: ["citizenship"]`: a line that asks only for a "green card" or "visa" without the word "citizenship" is missed
(real example 1). Same "any of" engine limit as the fees card.
