# Hand-check: defiance / disruption suspension quotes against the real files

Checked by Claude Code (lane claude-f) on Nov 27, 2026, about 4:40 PM PT. Prompt: `prompts/handcheck-defiance-claude.md` (item 1 of `prompts/queue-claude-3.md`).

**Source list:** every passage in `bench/defiance2` (dev + hidden) that `$DATA_DIR/bench-predictions.jsonl` marks **clear** for `defiance-suspension`. That's 19 passages in 18 files (7 dev, 12 hidden). The prompt allows up to 20, so all are here. The file link, school year and mapped school come from `$DATA_DIR/documents.jsonl` and `public-data/live/schools.json` (read only).

**How:**
- I downloaded every file fresh from its web address on Nov 27, 2026, one request per file. All gave HTTP 200. Google Docs were exported as PDF.
- I pulled the text out with the pipeline's own code (`pipeline/text/extract.ts`: `extractPdf`, `extractDocx`), so page numbers match ours. For the one Word file (#10), a "page" is the pipeline's ~3,000-character part.
- I searched every page for the passage, then read the whole table row or paragraph around it.
- I also searched the whole file for: 48910, "teacher may suspend", "suspended from class", "in lieu of suspension", "legally authorized", "except as provided by law", SB 274, 48900(k).
- Claude Code, an AI assistant, did the reading; no paid AI calls were made and nothing was spent. Engine, bench and data files weren't changed.

**Law used:**
- California **EC § 48900(k)** (`engine/laws/edc-48900.md`): "Except as provided in Section 48910", no suspension for disrupting school activities or willful defiance. This covers K–5, grades 6–8 (until July 1, 2029) and grades 9–12 (from July 1, 2024, until July 1, 2029).
- **§ 48901.1** (`engine/laws/edc-48901-1.md`) applies the same rules to charter schools.
- § 48910 lets a **teacher** remove a pupil from **that teacher's class** for the day and the next day. That kind of removal is not a conflict.

"Real" below means **this text appears to conflict with EC § 48900(k) / § 48901.1**. It is not a final finding about any school; a person still decides.

**In-school suspension (ISS):** I counted ISS as a suspension, because the handbooks call it one. The law text we saved doesn't define ISS separately, so a person should decide how much it weighs (#1, #14, #15).

## Results

| # | Set | School (as our data maps it) · grades · file year | Quote found? | Page right? | What it's about | My verdict | Why (one line) |
|---|---|---|---|---|---|---|---|
| 1 | hidden | Lazear Charter Academy (Alameda COE) · K–8 charter · 2025-26 | yes | yes (p19) | school (ISS) | **real** | Table row "Major Disruption of the class, activity, or campus → Level 2: 1-2 days in-school-suspension or alternative placement". No 48910 or law line anywhere in the file. |
| 2 | hidden | Dixon Montessori Charter · K–8 charter · 2026-27 | yes | yes (p16) | school | **real** | Phone rule: "Refusal to relinquish the device to a staff member may result in home suspension for defiance of authority." |
| 3 | hidden | Hayward Unified district ANTP (21 schools) · K–12 · 2026-27 | yes | yes (p21) | — | **not real** | Table alignment: the "1-5 day suspension" belongs to the replica-weapon row above. The "Willful Defiance, Insubordination" row lists only counseling, parent contact, restorative steps, behavior plan and SST, with no suspension. |
| 4 | dev | W.E.B. DuBois Public Charter · K–12 · 2026-27 | yes | yes (p28; same table repeats p25, p27) | school | **real** · **school mismatch** | The "Defiance/Disrespectful" row's 4th step is "1-5 Days Home Suspension". But the file is the **Carter G. Woodson Public Charter (grades 7–12, Fresno)** handbook, not DuBois's. |
| 5 | hidden | Ararat Charter · K–5 charter · 2026-27 | yes | yes (p38) | school | **unclear** | Bus rule: a student who "engages in misconduct disrupts school bus travel … is subject to disciplinary action, including suspension". "Disrupts" may only describe the misconduct's effect, and the same page says teachers may not suspend for willful defiance. |
| 6 | hidden | Alliance Skirball Middle · 6–8 charter · 2026-27 | yes | yes (p94) | school | **real** | Yondr rule lists "Out of School Suspension, when warranted by the severity of the behavior or repeated acts of defiance". This contradicts the school's own p87 statement that it doesn't suspend for 48900(k) defiance. |
| 7 | dev | Diamond Valley Middle (Hemet Unified) · 6–8 · 2026-27 | yes | yes (p17) | school | **real** | Discipline matrix: "Defiance of Authority: Refusal to comply with the request of school personnel … Max: Suspension". The quoted "Disruption of Detention / Saturday School … Max: Suspension" rows also apply. |
| 8 | dev | Learning Choice Academy – Chula Vista · K–12 charter · 2026-27 | yes | yes (p63) | school | **real** | Dress code: "A third violation will result in suspension for one day for defiance." |
| 9 | dev | Merced Scholars Charter (Merced COE) · K–12 charter · 2026-27 | yes | yes (p56) | school | **real** | "shall not suspend any student for disruption or willful defiance; unless the suspension is warranted by documented repetitive behavior". The law has no such exception, and the card names this exact case a conflict. Note: p58 has a 48910 teacher-removal note, so under the card's own rule the engine would say "possible". |
| 10 | hidden | Nuestro Elementary district handbook → Nuestro Elementary (K–8) + Sutter Peak Charter Academy (K–12) · 2026-27 | yes | yes (part 9 of the .docx) | school | **real** · **school mismatch?** | Table row "WILLFUL DISOBEDIENCE, DISRUPTION OF SCHOOL ACTIVITIES, OR DEFIANCE OF SCHOOL AUTHORITY → … one-day suspension … Five-day suspension". Sutter Peak is a separate charter, so a person should check that this district file applies to it. |
| 11 | hidden | Puente Charter · K–5 charter · 2026-27 | yes | yes (p37) | school | **real** | "fighting, severe disruptions in the classroom, threats, and possession of illegal substances or weapons may result in suspension or expulsion". Here disruption is its own act, at a K–5 school. The file quotes an older version of 48900(k) on p40. |
| 12 | hidden | Puente Charter · K–5 charter · **2024-25** | yes | yes (p30) | school | **real** | The same sentence in the 2024-25 handbook (first year the card applies). It's still in the 2026-27 file (#11). |
| 13 | hidden | San Jose Charter Academy · K–8 charter · 2026-27 | yes | yes (p32) | — | **not real** | "other disruptive behaviors may result in suspension" closes a list of weapons and similar acts. The page before (p31) says "Suspension will not be imposed solely for disruption or willful defiance when prohibited by law." |
| 14 | hidden | Savant Preparatory Academy · K–6 charter · 2026-27 | yes | yes (p67) | school (ISS) | **unclear** | "in-school suspension may be used as … related consequence to behavior that is posing a serious disruption", "as an alternative to out-of-school suspensions". This is ISS for disruptive *behavior*, not clearly for disruption itself. |
| 15 | dev | Savant Preparatory Academy (same file and passage as #14) | yes | yes (p67) | school (ISS) | **unclear** | Same as #14. The bench holds this passage twice, once in each set. |
| 16 | hidden | San Luis Obispo COE district ANTP (4 schools) · K–12 · 2026-27 | yes | yes (p22) | parent notice | **not real** | "SUSPENSION FOR UNRULY OR DISRUPTIVE CONDUCT … you may be required to attend a portion of a school day in your child's classroom. Ed. Code § 48900.1". This is a parent-attendance notice, not a rule that suspends for defiance, and p24 quotes the ban itself. |
| 17 | dev | Tulelake "THS Student Handbook" → Tulelake Basin Elementary · K–6 · 2026-27 | yes | yes (p20) | — | **not real** · **school mismatch** | Table alignment: the "Disrupting School Activities or Defiance to Staff" row is detention, parent meeting or other alternative discipline. The "1-3 day suspension" cells belong to the rows above and below. Also, THS is the high-school handbook, mapped to a K–6 school. |
| 18 | hidden | Tracy Joint Unified district "handbook changes 25-26" (16 schools) · K–12 · 2025-26 | yes | yes (p20) | school | **real for grades 9–12 only** · **grade mismatch** | High-school attendance rule: "Failure to attend Saturday School after assignment will be considered defiance of authority (Education Code 48900) and will result in suspension from school." Grades 9–12 are covered since July 1, 2024. The file's own p49 note limits the ban to K–8, so it misses the 9–12 change. Our data maps it to K–8 schools too, and for them this high-school section doesn't apply. |
| 19 | dev | Woodville Elementary · K–8 · 2025-26 | yes | yes (p34) | school | **real** | Dress code: "3rd INCIDENT: … suspended from school for defiance … or … community service … in lieu of suspension. 4th INCIDENT: The student will be suspended from school for defiance". The 4th step has no alternative. The file also quotes the law (p28) and a 48910 teacher note (p30). |

## Totals

- **All 19 quotes are in the live files, on the page we cite.** None are gone, and all 19 school years match the file.
- **Real: 12 · not real: 4 · unclear: 3.**
  - **Hidden set (12):** 7 real (#1 2 6 10 11 12 18), 3 not real (#3 13 16), 2 unclear (#5 14).
  - **Practice set (7):** 5 real (#4 7 8 9 19), 1 not real (#17), 1 unclear (#15).
- **All 4 "not real" come from two causes:**
  1. **Table rows read across a row boundary** (#3 Hayward, #17 Tulelake): a suspension cell from the next row was taken as the defiance row's.
  2. **A ban or a notice in the handbook itself** (#13 San Jose Charter Academy's "when prohibited by law", #16 SLO's 48900.1 parent notice).
- **Suspension from school vs. from class:** none of the 12 "real" quotes are a teacher's § 48910 class removal. Three use in-school suspension (#1, and #14/15, which are unclear).
- **"In lieu of suspension":** only #19, and its next step is a plain suspension.

## For the lead: school ↔ file and grade mismatches

| # | Mapped to | What the file really is | Effect |
|---|---|---|---|
| 4 | W.E.B. DuBois Public Charter (`10767781030774`) | Carter G. Woodson Public Charter handbook (Agape; grades 7–12, Fresno) | The finding would show on the wrong school |
| 10 | Sutter Peak Charter Academy, plus Nuestro Elementary | Nuestro Elementary School District handbook | Check whether it applies to Sutter Peak |
| 17 | Tulelake Basin Elementary (K–6) | "THS Student Handbook" (high school) | Wrong grades. Not a conflict anyway |
| 18 | 16 Tracy USD schools, incl. K–4 / K–5 | District "changes" attachment; the quoted rule is in the high-school attendance section | Only applies to grades 9–12 schools |

## Ideas (not applied; the hidden bench must stay untuned)

1. **Table rows:** many handbooks flatten discipline tables into one line of text. The reader should tie a consequence to the row label right before it, not the one after (#3, #17). A row-aware check, or asking the reader to name the row label it used, would catch this. That's an engine change, the lead's call.
2. **Handbook-level ban text:** when the same file says "Suspension will not be imposed solely for disruption or willful defiance when prohibited by law" (#13), downgrade to possible. That would fit the card's existing "when legally authorized" rule.
3. **48900.1 parent notice** (#16): the card has no "48900.1" term today. Adding "48900.1" or "attend a portion of a school day" to its ignore list would drop this kind of passage.

---

# Part 2 — the lead's 15 strongest defiance quotes (after the re-ask)

Checked by Claude Code (lane claude-f) on Nov 27, 2026, about 4:50 PM PT. Prompt: item 3 of `prompts/queue-claude-3.md`.

**Source list:** the 15-row table in the lead's handoff `_coord/handoffs/2026-11-27-1638--genhacks--claude--defiance-reask.md`.
- 8 of the 15 use the same file and passage as Part 1, so I reuse those verdicts.
- I checked the **7 new ones** the same way as Part 1: fresh download (all HTTP 200), `extractPdf`, find the quote, read the row or paragraph, and search the file for 48910, "willful defiance", "48900 (k)", "prohibited by law" and similar.
- Read by Claude Code, an AI assistant; no paid AI calls, $0.

| Lead # | School (lead's row) · grades | Year · page | Part 1 # | What the text says | Verdict | Why |
|---|---|---|---|---|---|---|
| 1 | Midway Elementary (Midway SD) · K–8 | 2026-27 · p4 | new | Dress code: "If the above standards are not met … 3. Suspension for willful defiance of authority and regulations." | **real** | The 3rd step for any dress-code miss is a suspension for willful defiance. No 48910 or exception text in the file. |
| 2 | Park Elementary · K–6 | 2026-27 · p21 | #3 (Hayward ANTP, same Google Doc) | "1-5 day suspension" cell next to the "Willful Defiance, Insubordination" row | **not real** | Same table misread as Part 1 #3: the suspension cell belongs to the row above. |
| 3 | Nuestro Elementary · K–8 | 2026-27 · part 9 | #10 | "…DEFIANCE OF SCHOOL AUTHORITY → … one-day suspension … Five-day suspension" | **real** | As Part 1. |
| 4 | Floyd A. Schelby (Merced COE) · TK–12 | 2026-27 · p56 | #9 (same file) | "shall not suspend … for disruption or willful defiance; unless … documented repetitive behavior" | **real** · **school mismatch?** | As Part 1. The file is the **Valley Community School–Los Banos** handbook (cover and welcome letter). Part 1's data tied it to Merced Scholars Charter, and the lead's row ties it to Floyd A. Schelby. A person should check which school code it belongs to. |
| 5 | California Military Institute (charter) · 5–12 | **2025-26** · p41 | new | Electronic devices: 1st–3rd offense confiscation, then "Suspension for defiance EC § 48901.5, 48900 (k)." | **real** | Also p40, "DISRUPTION & DEFIANCE EC § 48900 (k) … Suspension EC § 48900 (k)", and p42, dress code → "Suspension EC § 48900 (k)". The p33 "Class suspension … (CA ED code 48910)" is a separate teacher rule. |
| 6 | Sierra Vista Middle (Covina-Valley) · 6–8 | 2026-27 · p7 | new | Phones: "Repeated offenses can lead to suspension for defiance of authority. (Ref: E.C. 48901.5)" | **real** | Grades 6–8 are covered until July 1, 2029. |
| 7 | American Union Elementary (Washington USD) · K–8 | 2026-27 · p50 | new | Plagiarism: "…classroom suspension, and/or possible removal from the course. Obvious or clear defiance in this area may also warrant school suspension." | **real** | School suspension for defiance, separate from the classroom suspension. It's a district notice, so it applies to every school that uses it. |
| 8 | The Learning Choice Academy – East County · K–12 | 2026-27 · p63 | #8 (same Google Doc, mapped to Chula Vista in Part 1) | "A third violation will result in suspension for one day for defiance." | **real** | As Part 1. Our data ties this one Google Doc to both campuses. |
| 9 | Tulelake Basin Elementary · K–6 | 2026-27 · p20 | #17 | "Detention or 1-3 day suspension Disrupting School Activities or Defiance to Staff" | **not real** · **school mismatch** | As Part 1: table misread, and it's the high-school (THS) handbook. |
| 10 | W.E.B. DuBois Public Charter · K–12 | 2026-27 · p28 | #4 | "1-5 Days Home Suspension … Defiance/Disrespectful" | **real** · **school mismatch** | As Part 1: the file is the Carter G. Woodson handbook. |
| 11 | Guajome Park Academy Charter · K–12 | 2026-27 · p34 | new | Discipline table: "Disrupting the Learning Environment" row and "Defiance" row both end in "Same → Suspension". | **real** | I read the flattened table carefully: each row label comes first, then its cells. Both the disruption and the defiance rows end in "Suspension". `documents.jsonl` tags this file to Guajome Learning Centers (`37684520124917`), and the lead's row shows Guajome Park Academy. The file title "GPPA" fits the lead's school. |
| 12 | Monroe Middle (Campbell Union) · 6–8 | 2026-27 · p22 | new | District table: "B= Defiance of authority R= Conference, counseling, referral to PBIS team …, SST, suspension" | **real** | A district handbook, so it applies to all of Campbell Union's schools. (`documents.jsonl` tags it to Rosemary, K–5.) |
| 13 | Shasta Lake Middle (Gateway USD) · 5–8 | 2026-27 · p23 | new | Gum and candy: "…and/or suspension for multiple infractions (defiance)." | **real** | Suspension for defiance after repeat gum/candy breaks. Elsewhere (p13–14) the file lists "Disruptive behavior/ Defiance E.C. 48900 (k)" with no suspension at Level Zero–Two. |
| 14 | Alliance Skirball Middle · 6–8 | 2026-27 · p94 | #6 | "Out of School Suspension, when warranted by … repeated acts of defiance" | **real** | As Part 1. |
| 15 | Dixon Montessori Charter · K–8 | 2026-27 · p16 | #2 | "…home suspension for defiance of authority." | **real** | As Part 1. |

## Part 2 totals

- **15 quotes: 13 real · 2 not real · 0 unclear = 87% real** (the lead's gate is ≥ 80%).
- All 7 new quotes are in the live files on the cited page.
- The 2 not-real ones (#2 Park/Hayward, #9 Tulelake) are both the table-row misread from Part 1. If the lead removes those two, it's 13 of 13.
- **For the lead (also on BOARD), pairings to check before defiance goes live:**
  - #4: the file is Valley Community School–Los Banos, not Floyd A. Schelby or Merced Scholars.
  - #9: Tulelake, the high-school handbook on a K–6 school.
  - #10: DuBois, with the Woodson file.
  - #11: Guajome, which has two different school codes.
