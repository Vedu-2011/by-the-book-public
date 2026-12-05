# Hand-check: Minnesota recess quotes (mn-recess, draft)

Checked by Claude Code (lane claude-f), Nov 27, 2026, 7:10 PM PT. Docs only, $0 API.
Source: the clear rows in `$DATA_DIR/states/mn/findings.jsonl` from the mn-read run (handoff 2026-11-27-1822).
There are 65 clear rows, which come from 13 handbooks (docIds) and 62 schools.

**Law:** [Minn. Stat. § 121A.611](https://www.revisor.mn.gov/statutes/2026/cite/121A.611), as copied in
docs/states/mn.md.
- (c): recess detention is allowed only for (1) serious physical harm, (2) specific parent consent, or (3) an IEP
  team decision.
- (d): never for incomplete schoolwork, with no exceptions.
- (a): alternative recess *at the student's choice* is not recess detention.

**Method.** For each handbook I took its strongest clear quote and checked it two ways:
- In the saved text on the cited page.
- In the live file, downloaded again today. I extracted the text with the project's own `pipeline/text/extract`.
  Google Docs were exported as plain text.

I then read the whole handbook for the law's exceptions, using these search terms: 121A.611, "recess detention",
"specifically consents", "physical harm", IEP and incomplete schoolwork.

**Verdicts**
- **real** = the text gives recess loss as a consequence, and nothing in the handbook ties it to the law's
  exceptions.
- **not real** = the text restates the law's limits, so it does not appear to conflict.
- **unclear** = the handbook lists the exceptions somewhere else, or the quote only mentions recess detention in
  passing.

## Result

| | handbooks | schools with a clear quote |
|---|---|---|
| real | **6** | 5 (Swan River has 2 files) |
| not real | **2** | **48** (SoWashCo 11 + Saint Paul 37) |
| unclear | **5** | 9 |
| real of decided | **6 / 8 = 75%** | **5 / 53 = 9%** |

**The big finding.** The two "not real" handbooks are the two largest ones. They hold **48 of the 62 schools**.
- Both define recess detention and then repeat the law's own limits.
- The reader flags the definition sentence as a clear conflict.

If the card went on as it is, **48 of the 62 Minnesota schools shown (77%) would be false matches**. That is far
worse than the 75% handbook figure suggests. A definition that sits right next to the statute's exceptions needs to
be called `none`.

## Table: one row per handbook

| # | handbook (docId) | schools | grades | year | page | quote (first words) | live file | verdict | why |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Osseo, Cedar Island Elementary page (c50a3ad5) | 1 | PK–5 | 2026-27 | 12 | "Loss of Privilege: Consequence for referral results in student being unable to participate in some type of privilege. Also known as recess detention." | [ci.osseoschools.org](https://ci.osseoschools.org/families/handbook): same, p12 | **real** | It is in the list of referral consequences, for any referral. No exception or 121A.611 appears anywhere in the file. |
| 2 | ISD 2142 Code of Conduct (6838d09f) | 5 | EC–6 | **2025-26** | 16 | "The Dean or Principal may also remove a student from recess or other activity, especially if the misbehavior took place on the playground, and students will be given an alternative recess." | [rschooltoday PDF](https://rst6-livesite.rschooltoday.com/sites/isd2142.net/files/files/Cristin%20Files/2025-2026%202142%20Code%20of%20Conduct%20Student%20Handbook%20(1).pdf): same, p16 | **unclear** | The alternative recess is "given" by staff, not chosen by the student, so (a)'s carve-out doesn't clearly fit. The next sentence says staff "will attempt to avoid taking away recess time". The stronger text is the consequence table on the same page, which lists "Detention during recess" (minor) and "Recess detention" (major) with no exceptions. That text would be **real**. The file is also last year's (2025-26). |
| 3 | Minneota Elementary 26-27 (090eb84c) | 1 | EC–6 | 2026-27 | 4 | "Failure to receive this approval will result in loss of recess time, after-school detention, or the local law enforcement being contacted." | [finalsite PDF](https://resources.finalsite.net/images/v1786558876/minneotaschoolsorg/bgt2fdawmpjsczrfkphu/MinneotaElementaryStudentandFamilyHandbook26-27.pdf): same, p4 | **unclear** | The p4 consequence is for leaving school grounds without approval, with no conditions. But the p17 playground rules list all three of the law's exceptions (harm, parent consent, IEP). A reader could take p4 as limited by p17. |
| 4 | Hancock Elementary 26-27 (c74c820d) | 1 | EC–6 | 2026-27 | 17 | "Catch-Up: As needed, students will be excused from recess for the purpose of catching up on missed assignments, projects, or coursework." | site did not connect today (TLS hung, 3 tries). Checked our saved copy (raw/c74c820df68fd129.pdf): same, p17 | **real** | This is recess withheld for incomplete schoolwork, which § 121A.611(d) forbids outright, with no exceptions. The next paragraph also lists "Disciplinary Intervention" recess removal with no exceptions. No 121A.611 appears in the file. |
| 5 | Mountain Iron-Buhl K-12 Code of Conduct (3043fb16) | 1 (Merritt Elem.) | EC–6 | 2026-27 | 33 | Same sentence as #2 ("…students will be given an alternative recess.") | [Google Doc](https://docs.google.com/document/d/1o6Fo5Fn_kFEzOXPq5opoLJ6B-FD6PXzWATUH6QChHu8/edit): same text (the export is one page, so I couldn't check the page number) | **unclear** | This is the same template as #2, with the same reasoning. Its table also lists "Detention during recess" and "Recess detention" with no exceptions, which would be **real**. |
| 6 | Clearbrook-Gonvick Elem 26-27 (3ff02c42) | 1 | EC–6 | 2026-27 | 12 | "Students misbehaving or violating these rules will face a sequence of consequences including: … detention during recess, …" | [PDF](https://www.clearbrook-gonvick.k12.mn.us/vimages/shared/vnews/stories/611bdae940245/26-27%20Elem%20Student%20Handbook%20(Final).pdf): same, p12 | **unclear** | p12 is for ordinary classroom rules. But pp27–28 copy § 121A.611 almost word for word, including (c)(1)–(3) and (d). Note that the p3 staff directory is headed "2025-2026". |
| 7 | East Central Elem 26-27 (4219314f) | 1 | EC–6 | 2026-27 | 10 | "If students do not follow playground rules, a student may receive a major or a minor discipline report and lose recess privileges." | [sharpschool PDF](https://cdnsm5-ss19.sharpschool.com/UserFiles/Servers/Server_659374/File/ECES/2026-27%20Elementary%20Handbook.pdf): same, p10 | **real** | Recess is lost for any playground rule (including "dress for the weather"). No exception or 121A.611 appears anywhere in the file. |
| 8 | Fisher Public School SY27 (93df9753) | 1 | EC–6 | 2026-27 (title "SY27 DRAFT") | 28 | "The student has had 4 or more before-school, recess, or after-school detentions." | [wix PDF](https://www.fisher.k12.mn.us/_files/ugd/a8b09d_336b7073478d43ec986f82ead5e8f1ce.pdf): same, p28 | **unclear** | The rule is about field-trip eligibility. It shows that recess detentions are used, but it doesn't say when they are given. They could fit an exception. Weak as a public example. |
| 9 | Lyle Student/Family Handbook 26-27 (fc724641) | 1 | EC–4 | 2026-27 | 20 | "Students who choose not to follow the rules will have a logical consequence which may include a time out on the playground (on the bench) or alternate form of recess." | [rschooltoday PDF](https://rst6-livesite.rschooltoday.com/sites/lyle.k12.mn.us/files/files/Private_User/cmaschka/26-27%20Student-Family%20Handbook%20-%20Approved%20(1).pdf): same, p20 | **real** | Benching during recess, or an alternate recess the student did not choose, given for any playground rule. No exception or 121A.611 appears in the file. It is a milder example (a time out), so it is not a lead quote. |
| 10 | South Washington County 26-27 (bbd5815f) | 11 | EC–5 | 2026-27 | 49 | "\"Recess detention\" means excluding or excessively delaying a student from participating in a scheduled recess period as a consequence for student behavior. In the event, recess detention is assigned, the school must make a reasonable attempt to notify a parent or guardian within 24 hours…" | [finalsite PDF](https://resources.finalsite.net/images/v1784901116/sowashcok12mnus/vtogpvfq0oet1knlco6j/2026-27StudentHandbookandAnnualNotifications.pdf): same, p49 | **not real** | The same paragraph goes on: "The school will not use recess detention based on incomplete schoolwork. Recess detention may be assigned if: I. … serious physical harm …; II. … parent or guardian specifically consents …". This is the law restated, and it follows the law. |
| 11 | Saint Paul Rights & Responsibilities 26-27 (03d09e7d) | 37 | EC–5 / EC–8 / 5–8 | 2026-27 | 43 | "Recess Detention – Withholding recess from a student as an intervention or disciplinary response." | [finalsite PDF](https://resources.finalsite.net/images/v1785867254/sppsorg/vrdpssni4jbui7uurcrb/English2026-27RightsResponsibilitiesHandbook.pdf): same, p43 | **not real** | The next words are "Recess detention is prohibited unless the student is likely to cause physical harm …; the parent(s)/guardian(s) agrees; or [p44] an IEP team determines … It is prohibited to withhold recess because a student has incomplete schoolwork." This is a glossary entry that follows the law. |
| 12 | Swan River Montessori 2026-27 (a95bad04) | 1 | EC–6 | 2026-27 | 27 / 28 | "Loss of 1+ recesses ● 1+ Lunch detentions ● Restitution ● Mandatory: …" (Level 2 consequences) | [Google Doc](https://docs.google.com/document/d/1zi38fK3OAtEJCncNiQtg6jl0c6zJNO3w/edit): same text | **real** | This is the discipline rubric. Level 1–2 offences include "defiance or rude behavior toward staff" and "disrupts teaching", and the consequences are "Loss of 1 recess" (L1) and "Loss of 1+ recesses" (L2). The dress code (p28) adds "Loss of one or more recess periods". No exceptions appear anywhere in the file. ⚠ The file name is "…Highlighted_Comments.docx", and the export shows comment anchors ([gd], [ge]…), so this may be a working draft. |
| 13 | Swan River Montessori 2024-25 (1005bb24) | (same school) | EC–6 | **2024-25** | 8 / 10 | Same rubric ("Loss of 1+ recesses …") | [PDF](https://swanrivermontessori.org/wp-content/uploads/2025/01/Parent-Student-Handbook-204-2025.pdf): same, p8 and p10 | **real (old year)** | The text is the same as #12, but the file is 2024-25. It should not be shown as current. |

The quote text matched the live file for all 12 files I could reach. The page matched too, except for the two
Google Docs, whose text export has no page breaks. Grades: every school is EC–8 or narrower, and § 121A.611 has no
grade limit (docs/states/mn.md), so grade scope is not an issue for any of them.

## School ↔ file mismatches (also on the BOARD)
1. **Swan River Montessori Charter (41370701000000) is tied to two files.** One is the 2024-25 PDF, which is out of
   date. The other is a 2026-27 Google Doc named "Highlighted_Comments", which may be a draft. Keep only the
   2026-27 file, or wait for a final one.
2. **The ISD 2142 file is 2025-26**, and it is tied to 5 schools (Babbitt, Tower-Soudan, South Ridge, North Woods,
   Cherry). Look for a 2026-27 copy.
3. **The Osseo district handbook is tied only to Cedar Island.** The page says "Osseo Area Schools uses a
   standardized handbook for all elementary schools". Other Osseo schools (e.g. 02790167900000, pb.osseoschools.org)
   have their own copies, which got `possible` rows. This is not a wrong pairing, but the coverage is uneven.
4. Fisher's file is titled "Student Handbook SY27 DRAFT".
5. The Clearbrook-Gonvick 26-27 file has a staff directory headed "2025-2026" on p3. This is a small point; the
   title and cover say 2026-27.

## Ideas for the lead (not done here)
- **Teach the reader that a definition next to the exceptions is `none`.** SoWashCo and Saint Paul are 48 of the
  62 schools. Right now only 5 of the 62 schools come from handbooks I marked real.
- **For the ISD 2142 / Mountain Iron-Buhl template, quote the table instead.** Use the "Recess detention" cell, not
  the "alternative recess" sentence.
- **Don't use Fisher (#8) as a public example.**
- For the targeted bench sample (mn-read open question 1), include SoWashCo- and Saint Paul-style definition
  passages as hard `none` cases.
