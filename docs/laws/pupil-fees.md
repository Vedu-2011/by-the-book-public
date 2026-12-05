# pupil-fees — the free school guarantee (Education Code §§ 49010–49011)

- Official URLs:
  - https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49010.&lawCode=EDC
  - https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49011.&lawCode=EDC
- Read on: 2026-11-26 (Claude Code, lane claude-c). Plain `curl` gets HTTP 403 from leginfo; the pages opened
  normally in a real Chrome browser (chrome-devtools), and the text below is copied from the page element
  `#codeLawSectionNoHead`. Not typed from memory.
- History line on the page: "Added by Stats. 2012, Ch. 776, Sec. 1. (AB 1575) Effective January 1, 2013." (both sections)
- Card: `engine/cards/drafts/pupil-fees.json` (status draft)

## Exact text relied on

**49010.** For purposes of this article, the following terms have the following meanings:

(a) "Educational activity" means an activity offered by a school, school district, charter school, or county office
of education that constitutes an integral fundamental part of elementary and secondary education, including, but not
limited to, curricular and extracurricular activities.

(b) "Pupil fee" means a fee, deposit, or other charge imposed on pupils, or a pupil's parents or guardians, in
violation of Section 49011 and Section 5 of Article IX of the California Constitution, which require educational
activities to be provided free of charge to all pupils without regard to their families' ability or willingness to pay
fees or request special waivers, as provided for in Hartzell v. Connell (1984) 35 Cal.3d 899. A pupil fee includes,
but is not limited to, all of the following:

(1) A fee charged to a pupil as a condition for registering for school or classes, or as a condition for
participation in a class or an extracurricular activity, regardless of whether the class or activity is elective or
compulsory, or is for credit.

(2) A security deposit, or other payment, that a pupil is required to make to obtain a lock, locker, book, class
apparatus, musical instrument, uniform, or other materials or equipment.

(3) A purchase that a pupil is required to make to obtain materials, supplies, equipment, or uniforms associated with
an educational activity.

**49011.** (a) A pupil enrolled in a public school shall not be required to pay a pupil fee for participation in an
educational activity.

(b) All of the following requirements apply to the prohibition identified in subdivision (a):

(1) All supplies, materials, and equipment needed to participate in educational activities shall be provided to
pupils free of charge.

(2) A fee waiver policy shall not make a pupil fee permissible.

(3) School districts and schools shall not establish a two-tier educational system by requiring a minimal educational
standard and also offering a second, higher educational standard that pupils may only obtain through payment of a fee
or purchase of additional supplies that the school district or school does not provide.

(4) A school district or school shall not offer course credit or privileges related to educational activities in
exchange for money or donations of goods or services from a pupil or a pupil's parents or guardians, and a school
district or school shall not remove course credit or privileges related to educational activities, or otherwise
discriminate against a pupil, because the pupil or the pupil's parents or guardians did not or will not provide money
or donations of goods or services to the school district or school.

(c) This article shall not be interpreted to prohibit solicitation of voluntary donations of funds or property,
voluntary participation in fundraising activities, or school districts, schools, and other entities from providing
pupils prizes or other recognition for voluntarily participating in fundraising activities.

(d) This article applies to all public schools, including, but not limited to, charter schools and alternative schools.

(e) This article is declarative of existing law and shall not be interpreted to prohibit the imposition of a fee,
deposit, or other charge otherwise allowed by law.

## Facts for the card

- Effective date: January 1, 2013 (page history line). The rule itself is older: 49010(b) ties it to the state
  Constitution and Hartzell v. Connell (1984). Card uses `effectiveDate` 2013-01-01, `appliesFrom` 2013-14.
- Who: every public school pupil; 49011(d) names charter schools and alternative schools. No grade limit in the text
  → card scope K–12, charters true (TK is grade 0 in the engine, so TK is inside "K").
- Kind: conflict (a handbook sentence that REQUIRES a fee, deposit or purchase for a class or activity).
- Exceptions / not a conflict:
  - Voluntary donations and fundraising (49011(c)).
  - Charges "otherwise allowed by law" (49011(e)). The section does not list them; common ones (lost or damaged
    school property, child care, optional food) come from other laws I did NOT open today → the card treats these as
    ignore/possible, never clear, and the planner should confirm before any of them is named on the site.
  - Optional purchases ("available for purchase", "not required to purchase").
- NOT an exception: a fee waiver (49011(b)(2) says a waiver policy does not make a fee allowed). So "fee waivers are
  available" is deliberately NOT in the card's overrides.

## Real sentences from our crawl (for the planner to hand-check — not accusations, not published)

Searched `$DATA_DIR/text/*.jsonl` (read only) on 2026-11-26. Most "fee" lines are child-care / after-school programs
(registration fees for Kids' Club, preschool tuition), lost-book charges, or the school restating this law.

| # | School (as our data maps it) | Year | Page | URL | Sentence | My read |
|---|---|---|---|---|---|---|
| 1 | Beattie Middle (Redlands Unified) | 2023-24 | 10 | https://resources.finalsite.net/images/v1723055962/redlandsusdnet/k1a0uww7nvdjn2s7ssgu/Student_Handbook.pdf | "Students must purchase PE uniforms." | Appears to conflict with 49010(b)(3), which names uniforms. Old handbook (2023-24). The draft card will NOT catch it: the line has no word "fee" (see card limits). |
| 2 | California Virtual Academy @ San Joaquin | 2026-27 | 38 | https://cava.k12.com/wp-content/uploads/sites/20/2026/07/26.27-pshb-final.pdf | "While tuition, health, and enrollment fees are waived through our partnerships, families are responsible for the cost of textbooks and any required supplies." | Possible. Dual enrollment (college classes) — needs a person to decide whether college textbooks count. Checked with the real prefilter: it IS shortlisted, but the 45-word window ends at "…textbooks and any", and the words "dual enrollment" are outside the window, so the override does not fire — the reader decides. |
| 3 | Junction Elementary district handbook | 2026-27 | 8 | https://resources.finalsite.net/images/v1786718766/junctionesdnet/ha696fdctqbyfez7kexs/Copyof26-27Student-ParentHandbookfinaldocx.pdf | "Participation in school activities, forwarding of school records, and awarding of diplomas may be denied until lost or damaged textbook fees are paid." | Hand-check. Charging for a lost book is usually allowed; holding back school *activities* until it's paid may not be. Card ignores "lost or damaged" lines, so it will not flag this. |
| 4 | Wilson High handbook (Santa Clara Unified; our data attaches it to Central Park Elementary and 3 other elementaries — wrong school?) | 2026-27 | 10 | https://resources.finalsite.net/images/v1782925280/santaclarausdorg/engpwcb8xm7f4619fliv/2026-2027WilsonHighSchoolStudentandFamilyHandbook.pdf | "Concurrently enrolled high school students do not pay college tuition (books, student and lab fees may apply, however)." | Possible (college class). Also: school mapping looks wrong — a high school handbook on elementary schools. |

## Card limits (honest)

- The engine's prefilter needs every `must` word on one line, and `must` has no "any of". The card uses
  `must: ["fee"]`, so lines that say "must purchase" or "deposit" without the word "fee" are missed (real example 1).
  Fix needs an engine/schema change (lead's call), e.g. `mustAny`.
- The prefilter matches parts of words, so `must: "fee"` also hits "feet", "feedback", "feeling" and "coffee".
  To keep cost down, `near` holds fee-specific phrases ("fee of", "must pay", "lab fee", …). Count on the whole
  crawl (2,519 text files, code only, $0): 8,148 windows with my first near list → 3,342 windows in 688 files now.
  Recess: 1,026 windows; defiance: 996. So this card still costs about 3× recess on a run. A whole-word prefilter
  (engine change) would cut most of the rest.
- Each window is ~45 words, so an override or exception a few lines away can fall outside it (see example 2).
