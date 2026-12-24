# Law audit — is every law we show and use exactly right today?

Read and written Nov 28, 2026 (evening PT) by Claude Code (claude-d). This audit only reads and reports. Nothing in
engine/**, public-data/**, app/**, components/**, messages/** or any other doc was changed. The planner hands out fixes.

- The official text of every section, as shown today, is in `docs/law-audit/official/`. It was read in a real Chrome
  browser on leginfo.legislature.ca.gov and ilga.gov, Nov 29, 2026 03:37–03:45 UTC (Nov 28, 7:37–7:45 PM PT).
- Counts come from `docs/law-audit/count.py`, which reads only public-data/live. They are saved in
  `docs/law-audit/counts.json`, with every finding id.
- Headline recounts come from `docs/law-audit/headline.ts`. It runs the site's own `buildPublicData` on a throwaway
  copy of the data with some findings left out. With nothing left out it gives exactly the published
  112 (California) and 42 (Illinois).
- Wording rule: this file says "appears to conflict", never anything stronger. "Not a conflict" below means our own
  card's test is not met, not a legal opinion.

## The five most important fixes

| # | What is wrong | Findings touched | Would a published number move? | Owner |
|---|---|---|---|---|
| 1 | Our saved copy of Education Code 49056 is the 2023 text. The section was amended in June 2024 to cover "public elementary school" pupils only (kindergarten to grade 6), with a grade 6 middle-school exception. Every recess law slip and the /rule and /story pages quote the old text. | All 327 recess findings (283 clear, 44 possible) show the old law text | No count change by itself. The text people read changes. | Engine lane (engine/laws/edc-49056.md, card law.fetchedAt) |
| 2 | Recess findings at schools whose lowest grade is 6 (grade 6–8 middle schools). The law covers only grade 6 there, and not even that if those grade 6 pupils get physical education under § 51222. | 24 (21 clear, 3 possible) · 11 handbooks · 15 schools | California 112 → **110** if these 21 clear findings are dropped or made "possible" | Engine lane (recess card scope / validate) |
| 3 | Defiance findings that are not about suspending a student from school for defiance: 4 are the "a parent may be asked to attend class" notice (§ 48900.1, after a teacher's class suspension), and 1 is about a parent's behavior and suspension from riding the bus. | 5 clear · 3 handbooks · 5 schools | No change (112 stays 112: those handbooks have other clear findings) | Engine lane (defiance card overrides / ignore) |
| 4 | Defiance findings whose sentence is a general suspension standard, not a list of grounds: an administrator may "give suspensions … when the action … threatens to disrupt the educational process" (41 findings from one handbook), or "behavior is disruptive and detrimental to the operation of the school". Plus 5 bus-conduct sentences where "suspension" may mean bus riding. | 44 + 5 clear · 8 handbooks · 48 schools | 112 → **109** for either group alone. With items 2–4 together: 112 → **104** | Engine lane (defiance question: "possible", not "clear") + a human read |
| 5 | The "before the law" dates are wrong for two cards. Illinois: the card starts Aug 15, 2025, but that is only the day the section got its new number. The rule was already law under 27-6.3 (source line: P.A. 102-357, eff. Aug 13, 2021). Defiance: the card starts July 1, 2024 for every grade, but in today's text only the grades 9–12 ban "commences July 1, 2024". The K–5 and 6–8 bans carry no start date. | 3 of the 5 "present before the law" history rows (2 Illinois District 73.5 rows, Campbell Union defiance); Illinois skips 34 handbooks dated before 2025-26 | History "present before the law" 5 → **2**. Illinois 42 can only stay the same or go up. The 34 older handbooks were not checked, so I don't know. | Engine lane (card dates) + history lane (public-data/live/history) |

**Plainly: yes, published numbers would move.** If every mismatch below is fixed the strict way, California's
"handbooks with a clear finding" goes from 112 to 104 (−8), and the two-state total from 154 to 146. California
clear findings go from 421 to 346 (−75). Illinois stays at 42. The time machine's "present before the law" goes
from 5 rows to 2. If only the sure ones are fixed (items 1, 3 and 5), no handbook count moves. Item 2 is
112 → 110 and needs a decision on § 51222 physical education. Item 4 needs a human read of 8 handbooks.

## The laws, one block each

### California Education Code § 49056 — recess
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-49056.md
- Amended-by line: "(Amended by Stats. 2024, Ch. 38, Sec. 54. (SB 153) Effective June 29, 2024.)"
- Who is covered: "recess provided by a public elementary school". That means a school run by a district or county
  office, or a charter school, "that maintains kindergarten or any of grades 1 to 6" ((c)(2)(A)). At a school with
  higher grades too, only recess for kindergarten to grade 6 ((c)(2)(B)). Not grade 6 pupils "of a school that
  maintains grade 6 as part of a middle school or that solely maintains some or all of grades 6 to 12" if they get
  physical education under § 51222 ((c)(2)(C)).
- From when: "Commencing with the 2024–25 school year" ((a)).
- The rule: "A public elementary school pupil shall not be denied recess by a member of the school's staff unless
  the pupil's participation poses an immediate threat to the physical safety of the pupil or … peers" ((a)(4)(A)).
  It is about denying recess at all, for any reason, not only as punishment. Staff must try to resolve the threat
  and keep exclusion as short as they can, and are encouraged to use § 48900.5(b) means instead ((a)(4)(B)).
- Exceptions: the immediate-physical-safety threat only. The 30/15-minute rule does not apply on field-trip days.
  Recess must follow an IEP or 504 plan. The law does not make a school offer recess.
- Differences from our saved copy (engine/laws/edc-49056.md, 2023 bill text from LegiScan, "Date fetched:
  2026-11-25"):
  - "public school" → "public elementary school" ((a)).
  - "A pupil" → "A public elementary school pupil" ((a)(4)(A)).
  - "a public school" → "a public elementary school" ((b)).
  - The definition (c)(2) changed from "'Public school' means a school … or a charter school" to the K–6 definition
    with the new (B) and (C).
  - Our copy has no amended-by line.
  - Everything else is word for word the same.
- Unclear:
  - Whether transitional kindergarten counts as "kindergarten". The card says TK–6. I did not read § 48000, so this
    is unverified.
  - A school can't tell from a handbook whether its grade 6 pupils get § 51222 PE.

### California Education Code § 48900, subdivision (k) — suspension for disruption or willful defiance
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48900
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-48900.md
- Amended-by line: "(Amended by Stats. 2024, Ch. 840, Sec. 1. (AB 2711) Effective January 1, 2025.)"
- Who and from when:
  - (k)(2), K–5: "shall not be suspended for any of the acts specified in paragraph (1)". No start or end date is
    printed.
  - (k)(2) also says those acts "shall not constitute grounds for a pupil enrolled in kindergarten or any of grades
    1 to 12 … to be recommended for expulsion".
  - (k)(3), grades 6–8: "shall not be suspended". "This paragraph is inoperative on July 1, 2029."
  - (k)(4), grades 9–12: "commencing July 1, 2024 … shall not be suspended". It is also inoperative on July 1, 2029.
- The acts ((k)(1)): "Disrupted school activities or otherwise willfully defied the valid authority of supervisors,
  teachers, administrators, school officials, or other school personnel engaged in the performance of their duties."
- Exceptions: every paragraph begins "Except as provided in Section 48910" (a teacher's suspension from that
  teacher's class).
- Differences from our saved copy (engine/laws/edc-48900.md, 2023 SB 274 bill text):
  - Two new paragraphs from AB 2711: (c)(2) and (h)(2). A pupil who voluntarily discloses drug, alcohol or tobacco
    use to seek help "shall not be suspended solely for that disclosure". The old (c) and (h) became (c)(1) and (h)(1).
  - Our copy has no amended-by line.
  - Subdivision (k) itself is word for word the same.
- Unclear:
  - The start dates of the K–5 and 6–8 bans. They come from earlier bills, not printed in today's text, and were not
    read in this audit.

### California Education Code § 48900.5 — other means of correction
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48900.5
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-48900-5.md
- Amended-by line: "(Amended by Stats. 2023, Ch. 22, Sec. 1. (AB 1165) Effective January 1, 2024.)"
- Use here: § 49056(a)(4)(B) points to its subdivision (b) for "other means of correction". We have no saved copy,
  so there is nothing to compare.

### California Education Code § 48901.1 — charter schools
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48901.1
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-48901-1.md
- Amended-by line: "(Amended by Stats. 2024, Ch. 840, Sec. 2. (AB 2711) Effective January 1, 2025.)"
- Who: charter schools ("Notwithstanding Section 47610 or any other law"). They get the same K–5, 6–8 and 9–12 bans
  and the same July 1, 2029 end for 6–12.
- Differences from our saved copy (engine/laws/edc-48901-1.md):
  - Renumbered: old (a)–(d) are now (a)(1)–(a)(4), with "paragraph"/"subparagraph" and "described" wording.
  - A new (b) adds the voluntary-disclosure protection for K–12.
  - No change to who is covered or the dates.
  - Our site never cites a 48901.1 subdivision letter, so no citation breaks.

### California Education Code § 48910 — a teacher's suspension from class
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48910
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-48910.md
- Amended-by line: "(Amended by Stats. 2004, Ch. 895, Sec. 10. Effective January 1, 2005.)"
- (a): "A teacher may suspend any pupil from class, for any of the acts enumerated in Section 48900, for the day of
  the suspension and the day following". The teacher must report it to the principal at once. We have no saved copy;
  the defiance card's overrides and README describe it correctly.
- Related, read for the hand check: § 48900.1 (the parent-attends-class policy after a § 48910 suspension "for
  reasons specified in subdivision (i) or (k)"). Amended by Stats. 2004, Ch. 895, Sec. 9.

### California Education Code § 51222 — physical education
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=51222
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-51222.md
- Amended-by line: "(Amended by Stats. 2025, Ch. 88, Sec. 5. (AB 1216) Effective January 1, 2026.)"
- Use here: § 49056(c)(2)(C) drops grade 6 middle-school pupils who get PE "pursuant to the requirements of Section
  51222". (a): "All pupils, except pupils excused or exempted pursuant to Section 51241, shall be required to attend
  upon the courses of physical education for … not less than 400 minutes each 10 schooldays". (c)(1)(A) covers grade
  6 on an alternate term schedule.
- Unclear: whether "all pupils" here reaches every grade 6 middle-school pupil. If so, (c)(2)(C) removes nearly every
  middle school from § 49056.

### California Education Code § 44807.5 — repealed
- Official page: https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=44807.5
  · read Nov 28, 2026 · saved: docs/law-audit/official/ca-edc-44807-5.md
- What the page shows: the heading "CODE TEXT" and nothing under it, with no "repealed by" line.
- Our file (engine/laws/edc-44807-5-repealed.md) says the same and takes the repeal (SB 291, Ch. 863, Stats. 2023,
  effective Jan 1, 2024) from the bill pages. Not a mismatch. I did not re-read those bill pages.

### Illinois 105 ILCS 5/27-715 (was 27-6.3) — play time
- Official page: https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm · read Nov 28, 2026 ·
  saved: docs/law-audit/official/il-105-5-27-715.md
- History line: "(Source: P.A. 104-391, eff. 8-15-25.)". The old number's page says "Sec. 27-6.3. (Renumbered).
  (Source: Renumbered as 105 ILCS 5/27-715 by P.A. 104-391.)" (docs/law-audit/official/il-105-5-27-6-3.md).
- In P.A. 104-391 itself (docs/law-audit/official/il-pa-104-0391.md), the only struck or underlined words in this
  section are the section numbers: 27-6.3 → 27-715, and in (b) 27-6 → 27-710. The section's earlier history line
  there is "(Source: P.A. 102-357, eff. 8-13-21.)".
- Who: "All public schools", play time "for all students in kindergarten through grade 5" ((a)).
- The rule ((e)): "All public schools shall prohibit the withholding of play time as a disciplinary or punitive
  action, except when a student's participation in play time poses an immediate threat to the safety of the student
  or others." Officials must try to resolve threats and minimize exclusion, "in accordance with subsection (d)"
  (IEP / 504).
- From when: in force under 27-6.3 before Aug 15, 2025. P.A. 102-357 was effective Aug 13, 2021. When it first
  applied to schools needs P.A. 102-357 itself, which I did not read.
- Differences from our saved copy (docs/states/il.md): none. (a)–(e) are word for word the same.
- Unclear: the start date for schools (above). It differs from "eff. 8-13-21" only if P.A. 102-357 named a school
  year.

## The rule cards against the law (step 2)

One row per mismatch. Law words are quoted from the official text above (at most 40 words).

| Card | Field | What the law says | What we do or say | Fix | Owner |
|---|---|---|---|---|---|
| recess-punishment | law.textFile, law.fetchedAt | § 49056 as amended by SB 153, effective June 29, 2024 | engine/laws/edc-49056.md is the 2023 SB 291 text; fetchedAt 2026-11-25 | Replace with docs/law-audit/official/ca-edc-49056.md text and its amended-by line; new fetchedAt | Engine lane |
| recess-punishment | scope (kinds of school) | (c)(2)(A): "a school … or a charter school that maintains kindergarten or any of grades 1 to 6" | scope TK–6, charters true. Matches, but based on the old "public school" text | Keep; note the source is (c)(2)(A) | Engine lane |
| recess-punishment | scope (grade 6 in middle schools) | (c)(2)(C): "do not apply to pupils in grade 6 of a school that maintains grade 6 as part of a middle school … if the grade 6 pupils receive physical education pursuant to … Section 51222" | A grade 6–8 school passes the scope test (it overlaps TK–6 at grade 6) | Grade-6-only schools → "possible" at most, or out | Engine lane |
| recess-punishment | scope (K–8 / K–12 schools) | (c)(2)(B): "apply only to recess provided to pupils in kindergarten and any of grades 1 to 6" | Any school overlapping TK–6 counts; a sentence about grade 7–8 recess counts unless the passage names grades | Read the 110 clear findings at these schools for grade words (count only; no change asked) | Engine lane |
| recess-punishment | question | (a)(4)(A): "shall not be denied recess by a member of the school's staff unless the pupil's participation poses an immediate threat to the physical safety" | Asks only about denial "as a behavior or work consequence" | OK for discipline handbooks. Note that the law is wider (any denial); this can only miss findings | Engine lane |
| recess-punishment | plain.en / plain.es | "public elementary school pupil shall not be denied recess … unless … immediate threat to the physical safety" | "If a public school offers recess, staff generally may not take it away as a behavior punishment. The safety exception is narrow." | "At a public elementary school (kindergarten to grade 6), staff may not deny a student recess unless the student's taking part is an immediate threat to someone's physical safety." Spanish to match | Engine lane |
| recess-punishment | title / titleEs | as above | "Recess cannot be denied except for immediate safety threats" | Add "at elementary schools (K–6)" | Engine lane |
| recess-punishment | appliesFrom, dates | (a): "Commencing with the 2024–25 school year" | appliesFrom 2024-25, no end date | Matches | — |
| defiance-suspension | law.textFile | § 48900 as amended by AB 2711, eff. Jan 1, 2025 | engine/laws/edc-48900.md is the 2023 SB 274 text; (k) is the same | Replace the file (adds (c)(2), (h)(2) and the amended-by line) | Engine lane |
| defiance-suspension | effectiveDate | (k)(4): "commencing July 1, 2024, a pupil enrolled in any of grades 9 to 12"; (k)(2) and (k)(3) print no start date | effectiveDate 2024-07-01 for K–12 | Keep 2024-07-01 for 9–12 only; K–8 started earlier (date from the older bills). Matters for "before the law" lines | Engine lane + history lane |
| defiance-suspension | sunsetDate | (k)(3) and (k)(4): "inoperative on July 1, 2029"; (k)(2) (K–5) has no end | sunsetDate 2029-07-01 for the whole card | Per-band sunset: K–5 none, 6–12 July 1, 2029. No effect until 2029-30 handbooks | Engine lane |
| defiance-suspension | what is not a conflict | § 48910(a) teacher suspension from class; § 48900.1 parent attendance after it | overrides catch "48910" and "by a teacher", but not the § 48900.1 notice or bus-riding suspension | Add the § 48900.1 notice words and "suspension from riding the bus" / "bus suspension" to ignore | Engine lane |
| defiance-suspension | question | (k)(1) acts: "Disrupted school activities or otherwise willfully defied …" | A general standard ("threatens to disrupt the educational process", "disruptive and detrimental") is counted clear | Tell the reader that a general suspension standard, not naming (k)(1) acts, is "possible" | Engine lane |
| defiance-suspension | expulsion | (k)(2): those acts "shall not constitute grounds for a pupil enrolled in kindergarten or any of grades 1 to 12 … to be recommended for expulsion" | The card checks suspension only | A gap, not an error. A later card could check expulsion for defiance | Planner |
| defiance-suspension | plain.en / plain.es | (k)(2)–(4), § 48910 | "A California public or charter school may not suspend a student in kindergarten through grade 12 for disrupting school activities or willful defiance. For grades 6 to 12 this rule runs until July 1, 2029. A teacher may still send a student out of that teacher's own class for the day and the next day." | Matches. Optional: "and may not recommend expulsion for it" | — |
| il-recess | effectiveDate / appliesFrom | Source line in P.A. 104-391: "(Source: P.A. 102-357, eff. 8-13-21.)"; 104-391 only renumbered | effectiveDate 2025-08-15, appliesFrom 2025-26 | Use the 102-357 start (after reading P.A. 102-357); the renumbering date is only for "old number" citations | Engine lane |
| il-recess | law.textFile | 27-715 text, Source P.A. 104-391 | docs/states/il.md: (a)–(e) word for word the same | Matches | — |
| il-recess | scope, exception, question, plain | (a) "kindergarten through grade 5"; (e) "disciplinary or punitive action … immediate threat to the safety of the student or others"; (d) IEP/504 | K–5, charters true, same exception, IEP/504 in question and plain | Matches. Note: (e) says "safety", not "physical safety" like California; the card already says "safety" | — |

## What would change (step 3)

From `docs/law-audit/counts.json`, which lists every finding id. A "handbook" here is one document (docId); the
headline counts handbook families, so the headline column comes from `headline.ts`.

| Mismatch | Findings | Clear | Possible | Handbooks | Schools | California headline 112 → |
|---|---|---|---|---|---|---|
| Recess at schools with no grade below 6 | 24 | 21 | 3 | 11 | 15 | **110** |
| Recess where grade 6 is the only covered grade | 24 (the same 24) | 21 | 3 | 11 | 15 | **110** |
| Recess at schools that also have grades above 6 (needs reading) | 127 | 110 | 17 | 49 | 80 | not tested (not a drop) |
| Any recess finding from a handbook before 2024-25 or with no year | 24 | 0 | 24 | 19 | 19 | 112 (none clear) |
| Defiance at a grades 9–12 school, handbook before 2024-25 or no year | 8 | 0 | 8 | 4 | 7 | 112 (none clear) |
| Defiance: not a school suspension for defiance (§ 48900.1 notice ×4, a parent's bus-stop behavior ×1) | 5 | 5 | 0 | 3 | 5 | 112 |
| Defiance: bus paragraph, school or bus suspension unclear | 5 | 5 | 0 | 4 | 4 | **109** |
| Defiance: general suspension standard, not a list of grounds | 44 | 44 | 0 | 4 | 44 | **109** |
| All of the four drop sets together | 75 | 75 | — | — | — | **104** |
| Illinois: findings from a handbook before 2025-26 | 5 | 0 | 5 | 2 | 4 | Illinois 42 (none clear) |

- Defiance clear findings by the grade band of the school (all bands are covered today): K–5 only 39 · 6–8 only 11 ·
  K–5 + 6–8 67 · 6–8 + 9–12 5 · K–5 + 6–8 + 9–12 16. No school's band falls outside the law's dates. The 9–12 date
  (July 1, 2024) is met by every clear finding: none comes from a handbook before 2024-25.
- Illinois handbooks read with a year before 2025-26: 34. The card's year test skipped them. With the 2021 start
  they would be checked; I did not run that, so I don't know how many findings it would add.
- The defiance quotes that Claude Code (an AI assistant) read, with the reason for each, are in counts.json → handRead. The 41-finding sentence is
  from the "Administrators' Responsibilities" list of one handbook (docId 01766fd3ff7eb469). I read the text
  around every quote in the "not a conflict" and "unclear" groups.

## What we tell people (step 4)

Every sentence on the site (messages/en.json and es.json, card plain lines), in README and in docs/DEVPOST*.md that
says what a law says. Only the ones that differ from the official text are listed. The site pages build their law
slips from the cards' law.textFile, so fix 1 covers the quoted law text everywhere.

| Where | Today | Problem | Replace with | Owner |
|---|---|---|---|---|
| Law slip, /rule/recess-punishment, /story "Since …, state law says:" | Quotes engine/laws/edc-49056.md: "A pupil shall not be denied recess …", and "'Public school' means a school … or a charter school" | 2023 text; today's law says "A public elementary school pupil" and defines K–6 | The official text (fix 1) | Engine lane (file), design lane (nothing else) |
| messages laws.short.recess-punishment (en/es) | "Recess can't be taken away as punishment" | Weaker: the law bars denying recess for any reason, not only punishment. It also doesn't say elementary (K–6) | "Elementary schools can't take away recess, except for an immediate safety threat" / "Las escuelas primarias no pueden quitar el recreo, salvo ante una amenaza inmediata a la seguridad" | Design lane (messages) |
| recess card plain.en / plain.es | "If a public school offers recess, staff generally may not take it away as a behavior punishment. The safety exception is narrow." | "public school" → public elementary school (K–6); "as a behavior punishment" → any denial | See the card table above | Engine lane |
| messages laws.short.il-recess (en/es) | "Recess can't be taken away as punishment" | Close. The law says play time, K–5, "as a disciplinary or punitive action" | "Play time (kindergarten to grade 5) can't be taken away as discipline" | Design lane |
| messages laws.short.defiance-suspension (en/es) | "No suspending students for 'willful defiance'" | Leaves out "disrupted school activities" | "No school suspension for disruption or willful defiance" | Design lane |
| messages school.gradeNoteOne / gradeNoteMany (new on next, Nov 28) | "This law covers grades {lawFrom}–{lawTo}; this school has grade {from}." (recess: TK–6) | At a grade 6–8 middle school, (c)(2)(C) removes grade 6 if those pupils get § 51222 PE; at a K–8 school, (c)(2)(B) covers only K–6 recess | For a school whose only covered grade is 6: "This law covers grades TK–6. At a middle school, it does not cover grade 6 if those students take PE under § 51222." | Design lane (messages) + engine lane (fix 2) |
| messages proofLawSays "What {cite} says" (new on next) | Shows the law excerpt from the card's textFile | Same 2023 text as above | Fixed by fix 1 | Engine lane |
| messages history.everyCopy / history.someCopies | "before the law took effect on {date}" | For Illinois rows the date is Aug 15, 2025 (the renumbering); for K–8 defiance rows July 1, 2024 (only the 9–12 date) | Keep the sentence; fix the dates at the source (fix 5) | History lane + engine lane |
| docs/DEVPOST-arbiter.md line 61 | "The law says staff may not deny recess to an elementary pupil except when the pupil is an immediate threat to physical safety." | The law says "unless the pupil's participation poses an immediate threat to the physical safety of the pupil or … peers" | "The law says school staff may not deny an elementary pupil recess unless the pupil's taking part is an immediate threat to the physical safety of the pupil or other pupils." | Quality lane (DEVPOST docs) |
| README line 108 | "may not suspend a student in grades K–5 for willful defiance, permanently; for grades 6–12, the rule runs until July 1, 2029" | Matches, but "permanently" is stronger than the text: (k)(2) has no end date, and the Legislature can change any law | "…in grades K–5 for disruption or willful defiance (no end date in the law); for grades 6–12, until July 1, 2029." | Quality lane (README) |
| README, DEVPOST* counts | 114 California / 156 total clear handbooks | Live index says 112 / 154 (after the Nov 28 recount). Not a law statement; noted because it is a published number | Rerun the docs-number checker after any fix above | Quality lane |

Checked and fine: method.steps (grades TK to 6 school list), rule.appliesFrom ("Checked in handbooks for {year} and
later"), repealed.* (describes § 44807.5 by the bill's official summary), README line 108's § 48910 sentence, the
DEVPOST "§§ 48900(k) and 48901.1" and "105 ILCS 5/27-715(e)" citations, and il.intro.

## Not done / limits
- I did not read P.A. 102-357 (the Illinois start for schools), the older California bills that first set the K–5
  and 6–8 defiance bans, or § 48000 (transitional kindergarten).
- I did not change or re-run the engine. "Would move to 104" assumes the strict fix (drop or downgrade). The 44
  general-standard findings and 5 bus findings need a human read before anyone decides.
- Official pages were read once, on one evening. The legislature's site can change.

## Fixes made (Nov 29, 2026, law-fix-claude.md)

The planner decided each item on Nov 28, 8 PM. What changed, and where:

| Item | Decision | Done | Effect |
|---|---|---|---|
| 1, 10, 11 | Today's official text for 49056, 48900, 48901.1 | engine/laws/edc-49056.md, edc-48900.md, edc-48901-1.md, each with its link, amended-by line and date read; non-breaking spaces made plain. 49056 matches engine/logic/laws/edc-49056.md word for word (470 of 470 words). | The law slip, /rule and /story quote "public elementary school" and (c)(2). |
| 2 | Grade 6 only → possible, naming the missing fact | Card setting `maybeWhenOnlyGrades` (grade 6) on recess-punishment, note cites 49056(c)(2)(C) and § 51222. The site build keeps that note at the school it was decided for. | 22 clear → possible; 25 findings at 17 schools carry the note |
| 3 | K-8/K-12: general sentences stay; sentences naming only grades above 6 → possible | Checked all 45 distinct clear sentences (94 findings) at these schools. 44 speak to students in general and stay clear. 1 (doc 34fe2a02ef00f770, p. 14) is in an "8th grade discipline policy" → possible (card `maybeWhen`). Sentences under a "junior high", "high school" or "grades 7-8" heading were already not findings (engine/validate quoteGradeBand). List for the design lane: docs/law-audit/k8-schools.md (95 schools). | 1 finding |
| 4 | The 5 non-defiance sentences are not findings | Card `ignore` ("suspension for unruly or disruptive conduct", "suspension from riding the bus") and `ignoreNear` (§ 48900.1 words within 200 characters before), tested with the real sentences | 5 clear + 9 possible copies gone |
| 5, 6 | General standard and bus paragraphs → possible until read | Card `maybeWhen` rules, tested with the real sentences; list below | 49 findings, 8 handbooks |
| 7 | Illinois start from P.A. 102-357 | Read on ilga.gov (docs/law-audit/official/il-pa-102-0357.md): effective 8/13/2021. Card effectiveDate 2021-08-13, appliesFrom 2021-22. The 29 handbooks from 2021-22 to 2024-25 had 18 shortlisted passages, all already read: $0, no PAID-API LOCK needed (docs/law-audit/il-unread.ts). | IL 42 → 44 |
| 8, 9 | Defiance by grade band | Read AB 420 (2014) and SB 419 (2019) on leginfo (docs/law-audit/official/ca-48900k-history.md). Card `gradeBands`: K-3 from 2015-01-01, 4-5 from 2020-07-01 (no end), 6-8 2020-07-01 to 2029-07-01, 9-12 2024-07-01 to 2029-07-01. A school past 2029 keeps the rule if it has K-5. | No finding moves before 2029-30 |
| History | "Present before the law" again | The law's start for a row is the earliest band start of any of its schools (engine/archive/timeline lawStartOf). | 5 → 2 rows (both repealed-rule rows; the 2 Illinois and the Campbell Union rows are gone) |

Not done here (the logic check covers them): the wider recess question (item 13) and expulsion (item 12).
Charter schools: the K-3 band reached charters only on July 1, 2020 (SB 419). The card uses 2015 for all, which can only
make "before the law" rarer, never claim it wrongly.

### Needs a person's read

These 8 handbooks have defiance findings that are now possible, not clear, until a person reads the sentence in its
handbook. 1–4: a general standard for when suspension may be given (it names disruption but lists no reasons). 5–8: a
school-bus paragraph where "suspension" may mean suspension from riding the bus.

| # | Handbook | School year | Page | Sentence | Schools shown | Why a person must read it |
|---|---|---|---|---|---|---|
| 1 | [25-26 Parent-Student Handbook - English](https://docs.google.com/document/d/1X2RaI7sNQMqkfqqFK63Qc61lSd4nnkxESFgLGVgwQso/edit) (`01766fd3ff7eb469`) | 2025-26 | 51 | "To give suspensions from one (1) to five (5) days to students when other means of correction fail to bring about good conduct or when the action of that student presents a danger to persons or property or threatens to disrupt the educational process." | 41 | general suspension standard, no list of reasons |
| 2 | [Student handbook 2026-27 FINAL](https://makingwavesacademy.org/wp-content/uploads/2026/06/Student-Parent-Handbook-2026-27-ENG.pdf) (`38e0febc02604c1b`) | 2026-27 | 93 | "Give suspensions from one to five consecutive school days to students when other means of correction fail to bring about good conduct or when the action of that student presents a danger to persons or property or threatens to disrupt the educational process." | 1 | general suspension standard, no list of reasons |
| 3 | [Parent/Guardian/Student Handbook 2026-2027](https://docs.google.com/document/d/1S9xNXrxsTGPzjmqWv9wr2rXTm09Jpyi6yI8rafrh8Gc/edit) (`2dc7c575f9ab65fa`) | 2026-27 | 27 | "Suspensions will be considered when behavior is disruptive and detrimental to the operation of the school." | 1 | general suspension standard, no list of reasons |
| 4 | [CUSD handbook.docx](https://calienteschooldistrict.org/piute/wp-content/uploads/sites/2/2025/08/CUSD-handbook.docx.pdf) (`a1191e169e69c4e7`) | 2025-26 | 9 | "Out of school suspensions or expulsions may only be given when it is determined by the principal that a behavior is disruptive and detrimental to the operation of the school." | 1 | general suspension standard, no list of reasons |
| 5 | [2025-2026 Parent-Student Handbook_at updated](https://araratcharterschool.com/wp-content/uploads/2025/09/2025_2026_Parent_Student_Handbook_Final_Version.pdf) (`4c0318cfe93f1661`) | 2025-26 | 38 | "Any student who engages in misconduct disrupts school bus travel, disrespects the school bus driver, or jeopardizes the safety of school bus rides is subject to disciplinary action, including suspension." | 1 | bus conduct: school or bus suspension? |
| 6 | [2026-2027 Parent-Student Handbook](https://araratcharterschool.com/wp-content/uploads/2026/09/2026-2027-Parent-Student-Handbook.pdf) (`f586c80a0bf437ee`) | 2026-27 | 38 | "Any student who engages in misconduct disrupts school bus travel, disrespects the school bus driver, or jeopardizes the safety of school bus rides is subject to disciplinary action, including suspension." | 1 | bus conduct: school or bus suspension? |
| 7 | [VCPS Parent Student Handbook 2025-2026](https://vistalagoglobalacademy.org/files/galleries/VCPS_Parent_Student_Handbook_2025-26_(Final).pdf) (`4f11a9449e68bfc0`) | 2025-26 | 30 | "Any student who engages in misconduct, disrupts school bus travel, disrespects the school bus driver or jeopardizes the safety of school bus rides is subject to disciplinary action, including removal from the bus transportation program or suspension if the behavior rises to the" | 1 | bus conduct: school or bus suspension? |
| 8 | [2026/2027 Parent-Student Handbook](https://docs.google.com/document/d/1rbAgYHdUOFGYz3CsEnGPIQG911X7oZf4uznrTbacD90/edit) (`fd3250e02dd08414`) | 2026-27 | 52 | "Any student who engages in misconduct, disrupts school bus travel, disrespects the school bus driver, or jeopardizes the safety of school bus rides is subject to disciplinary action, including suspension or removal from the bus" | 2 | bus conduct: school or bus suspension? |
