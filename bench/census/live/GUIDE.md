# Census reading guide

You will read short passages from school handbooks, one row at a time, and say whether the passage appears to
conflict with one state law. You see only the passage, the law, and a few facts about the school. Nothing else.
Read each row on its own. Do not guess what anyone else answered.

## What each row gives you

| Column | Meaning |
|---|---|
| `id` | The row's name. Copy it exactly into your answer. |
| `state` | CA (California) or IL (Illinois). |
| `rule` | Which law to read the passage against (see below). |
| `grades` | The grades of the school or schools that use this handbook, for example `K–5` or `K–8; 6–8`. |
| `school_year` | The school year the handbook is for ("not stated" = treat it as a current handbook). |
| `passage_text` | The handbook words. E-mails and phone numbers are replaced by `[email]` and `[phone]`. |
| `page`, `handbook_link` | Where the passage is. You do not need to open the link. |

## The three answers

- **conflict**: the passage sets out, allows or describes doing what the law forbids, for at least one grade at
  this school that the law covers, in a school year the law covers.
- **no conflict**: the passage does not do that. This includes passages about something else, passages that only
  repeat the law, and rules that keep inside the law's exception.
- **cannot tell**: the words could be read either way, and the answer depends on a fact the passage does not give.
  Use it when you truly cannot decide from these words. Do not use it to avoid a hard but answerable row.

## How to write your answer

One line per row, CSV with these columns, in this order:

```
id,answer,words,why
```

- `answer`: exactly `conflict`, `no conflict` or `cannot tell`.
- `words`: the exact words from `passage_text` your answer rests on, copied character for character (a phrase or
  one sentence; put it in double quotes, and double any `"` inside it). For a no conflict row with nothing relevant,
  write `none`.
- `why`: one plain sentence.

---

## Rule `recess-punishment` (California)

**California Education Code § 49056** (official text, amended by Stats. 2024, Ch. 38, Sec. 54 (SB 153), effective
June 29, 2024):

> (a) Commencing with the 2024–25 school year, all of the following shall apply to recess provided by a public
> elementary school: […]
>
> (4) (A) A public elementary school pupil shall not be denied recess by a member of the school's staff unless the
> pupil's participation poses an immediate threat to the physical safety of the pupil or to the physical safety of
> one or more of the pupil's peers.
>
> (B) If a pupil's recess period is denied pursuant to subparagraph (A), school staff members shall make all
> reasonable efforts to resolve such threats and minimize exclusion from recess to the greatest extent practicable.
> School staff members are encouraged to use other means of correction, such as those specified in subdivision (b)
> of Section 48900.5.
>
> (c) (2) (A) "Public elementary school" means a school that is operated by a school district or county office of
> education, or a charter school that maintains kindergarten or any of grades 1 to 6, inclusive.
>
> (B) For a school that also maintains a grade higher than grade 6, the provisions of this section apply only to
> recess provided to pupils in kindergarten and any of grades 1 to 6, inclusive.
>
> (C) Notwithstanding subparagraph (B), the provisions of this section do not apply to pupils in grade 6 of a school
> that maintains grade 6 as part of a middle school or that solely maintains some or all of grades 6 to 12,
> inclusive, if the grade 6 pupils receive physical education pursuant to the requirements of Section 51222.
>
> (3) "Recess" means a period of time during the schoolday, separate and distinct from physical education courses
> and meal times, but may follow or precede physical education courses or meal times, when pupils are given
> supervised and unstructured time for any of the following: (A) Physical activity. (B) Play. (C) Organized games.
> (D) Social engagement with peers.

In short: from 2024–25, staff at a public school with any of kindergarten to grade 6 may not take recess away from
those pupils, except while a pupil's taking part is an immediate threat to physical safety.

**conflict**
1. "Students who do not finish their classwork will spend recess in the classroom completing it." (grades K–5,
   2025-26) — recess is taken away for unfinished work, not for an immediate safety threat.
2. "Consequences for minor misbehavior may include a warning, a call home, or loss of recess." (grades K–8, 2026-27)
   — a listed consequence, for kindergarten to grade 6 pupils too.

**no conflict**
1. "Recess will not be taken away as a consequence. Teachers will use other means of correction." (grades K–5,
   2025-26) — it repeats the law.
2. "A student whose actions on the playground put others in immediate danger will be walked to the office until it
   is safe for the student to return." (grades K–5, 2025-26) — this keeps inside the safety exception.

**cannot tell**
1. "Students may be removed from the playground for unsafe play." (grades K–5, 2025-26) — "unsafe play" might be an
   immediate threat (allowed) or ordinary rough play (not allowed); the words do not say.
2. "Sixth graders who are tardy three times will serve a recess detention." (grades 6–8, 2025-26) — at a middle
   school, grade 6 is covered only if those pupils do not get physical education under § 51222, and the passage
   does not say. (At a K–8 school, a rule naming only grades 7–8 would be **no conflict**: the law covers only
   kindergarten to grade 6.)

---

## Rule `defiance-suspension` (California)

**California Education Code § 48900(k)** (official text, as amended by AB 2711, Stats. 2024; the same rule is in
§ 48901.1 for charter schools):

> (k) (1) Disrupted school activities or otherwise willfully defied the valid authority of supervisors, teachers,
> administrators, school officials, or other school personnel engaged in the performance of their duties.
>
> (2) Except as provided in Section 48910, a pupil enrolled in kindergarten or any of grades 1 to 5, inclusive,
> shall not be suspended for any of the acts specified in paragraph (1), and those acts shall not constitute grounds
> for a pupil enrolled in kindergarten or any of grades 1 to 12, inclusive, to be recommended for expulsion.
>
> (3) Except as provided in Section 48910, a pupil enrolled in any of grades 6 to 8, inclusive, shall not be
> suspended for any of the acts specified in paragraph (1). This paragraph is inoperative on July 1, 2029.
>
> (4) Except as provided in Section 48910, commencing July 1, 2024, a pupil enrolled in any of grades 9 to 12,
> inclusive, shall not be suspended for any of the acts specified in paragraph (1). This paragraph is inoperative on
> July 1, 2029.

**§ 48910(a)** (the exception): "A teacher may suspend any pupil from class, for any of the acts enumerated in
Section 48900, for the day of the suspension and the day following."

In short: for the school years in these rows, no pupil in kindergarten to grade 12 may be suspended from school for
disrupting school activities or willful defiance. A teacher may still remove a pupil from that teacher's own class
for that day and the next. (This census asks about suspension only, not expulsion.)

Suspension here means suspension from school, in-school or out-of-school. Removal from a bus, a team, a club or an
event is not a suspension from school.

**conflict**
1. "A student may be suspended for any of the following: (a) causing physical injury to another person … (k)
   disrupting school activities or willfully defying the valid authority of school staff." (grades K–8, 2026-27) —
   it lists defiance as a ground for suspension with no grade limit.
2. "Repeated willful defiance of a teacher will result in a one-day in-school suspension." (grades 9–12, 2025-26)
   — an in-school suspension is a suspension, and grades 9–12 are covered from July 1, 2024.

**no conflict**
1. "No student in kindergarten through grade 12 will be suspended for disruption or willful defiance." — it repeats
   the law.
2. "A teacher may suspend a student from class for the rest of the day and the following day for willful defiance,
   and will ask the parents to come to a conference." — a teacher's class suspension under § 48910.

**cannot tell**
1. "Students who are defiant toward the bus driver may lose bus riding privileges or be suspended." (grades K–8,
   2025-26) — "suspended" may mean from the bus (no conflict) or from school (conflict); the words do not say.
2. "The principal may suspend a student whose conduct is disruptive to the school." (grades K–5, 2026-27) — this
   may be a general standard used together with other listed grounds, or it may allow suspension for disruption
   alone; the passage is too short to say which.

---

## Rule `il-recess` (Illinois)

**105 ILCS 5/27-715** (official text; added as Section 27-6.3 by P.A. 102-357, effective August 13, 2021, and
renumbered by P.A. 104-391):

> (a) All public schools shall provide daily time for supervised, unstructured, child-directed play for all students
> in kindergarten through grade 5. […]
>
> (e) All public schools shall prohibit the withholding of play time as a disciplinary or punitive action, except
> when a student's participation in play time poses an immediate threat to the safety of the student or others.
> School officials shall make all reasonable efforts to resolve such threats and minimize the use of exclusion from
> play to the greatest extent practicable and in accordance with subsection (d).

In short: from 2021–22, an Illinois public school may not withhold play time (recess) from a kindergarten to grade 5
student as discipline or punishment, except while the student's taking part is an immediate threat to safety.

**conflict**
1. "Students who misbehave in line may be asked to sit out the first ten minutes of recess." (grades K–5, 2025-26)
   — part of play time is withheld as discipline.
2. "Missing homework: 1st time warning; 2nd time loss of recess; 3rd time parent contact." (grades PK–5, 2023-24)
   — withholding play time is a step in the discipline plan.

**no conflict**
1. "Recess will not be withheld as a punishment." (grades K–5, 2025-26) — it repeats the law.
2. "Students in grades 6–8 who are late to class will serve a recess detention." (grades K–8, 2025-26) — it names
   only grades the law does not cover.

**cannot tell**
1. "Students who break playground rules may be asked to take a break on the bench." (grades K–5, 2025-26) — a short
   break during play may be a safety step or a punishment; the words do not say.
2. "Indoor recess may be held in the classroom for students who need extra support." (grades K–5, 2024-25) — this
   could be a support choice or a way of keeping students in; the words do not show discipline.

---

## How to treat common cases (all three rules)

- **Grades not named.** If a sentence names no grade, it applies to every student at the school. Check the
  `grades` column: if any grade there is one the law covers, the rule reaches those students. If the sentence or its
  heading inside the passage names only grades the law does not cover (for example "Junior High" or "grades 7–8" for
  a recess rule), answer **no conflict**.
- **"May" against "will".** A handbook that says staff *may* use a consequence still allows it. Treat "may", "can",
  "might" and "will" the same.
- **Recess changed but not removed.** Taking away part of recess (sitting out ten minutes, walking laps instead of
  playing) counts as taking recess away. Moving recess to another time with no loss is **no conflict**. Being kept in
  one area while still at recess, with no time lost, is **cannot tell** unless the words show the student loses play.
- **Lunch detention.** Lunch is not recess (CA: "separate and distinct from … meal times"; IL: play time). A
  detention during lunch alone is **no conflict**. If the passage says the detention uses recess time, lunch recess
  or play time, judge it as taking recess away.
- **"As the law allows", "in accordance with the Education Code".** If the passage names the law's own exception
  (an immediate safety threat; a teacher's class suspension), judge it as written. A general phrase like "as allowed
  by law" next to a rule that would otherwise conflict: answer **cannot tell**, and quote the phrase in `words`.
- **A rule that only repeats the law.** Answer **no conflict**, even if the passage mentions recess or suspension.
- **School year.** If `school_year` is before the law's first year (CA recess 2024-25; IL 2021-22; CA defiance
  grades 9–12 from 2024-25), the law did not cover that handbook yet: **no conflict**.
- **Text that is cut off.** Passages can start or end mid-sentence. Judge the words you have. If the needed part is
  cut off, answer **cannot tell**.
