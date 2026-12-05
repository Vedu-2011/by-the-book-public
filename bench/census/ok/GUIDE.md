# Census reading guide — Oklahoma

You will read short passages from Oklahoma school handbooks, one row at a time, and say whether the passage appears
to conflict with one state law. You see only the passage and the law. Nothing else. Read each row on its own. Do not
guess what anyone else answered.

## What each row gives you

| Column | Meaning |
|---|---|
| `id` | The row's name. Copy it exactly into your answer. |
| `state` | Always `OK` (Oklahoma). |
| `passage text` | The handbook words. |
| `page`, `handbook link` | Where the passage is. You do not need to open the link. |

The rows do not give the grades or the school year. Every row comes from the handbook of a district with at least
one public school that teaches kindergarten or any of grades 1 to 5, and every handbook is marked for the 2026–27
school year or later. Many are district handbooks that also cover middle and high school.

## The three answers

- **conflict**: the passage sets out, allows or describes doing what the law forbids, for students the law covers.
- **no conflict**: the passage does not do that. This includes passages about something else, passages that only
  repeat the law, and rules that name only grades the law does not cover.
- **cannot tell**: the words could be read either way, and the answer depends on a fact the passage does not give.
  Use it when you truly cannot decide from these words. Do not use it to avoid a hard but answerable row.

## How to write your answer

One line per row, CSV with these columns, in this order:

```
id,answer,words,why
```

- `answer`: exactly `conflict`, `no conflict` or `cannot tell`.
- `words`: the exact words from `passage text` your answer rests on, copied character for character (a phrase or
  one sentence; put it in double quotes, and double any `"` inside it). For a no conflict row with nothing relevant,
  write `none`.
- `why`: one plain sentence.

---

## The law: 70 O.S. § 11-103.9(D), as amended by SB 1481 (2026)

Official text, Enrolled Senate Bill No. 1481, read on the Oklahoma Legislature site on November 29, 2026:
<https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/SB/SB1481%20ENR.PDF>. Bill history
(<http://www.oklegislature.gov/BillInfo.aspx?Bill=SB1481&Session=2600>): passed the Senate March 17, 2026, passed the
House April 16, 2026, approved by the Governor April 22, 2026.

> D. The Board shall require, as a condition of accreditation, that public elementary schools provide to students in
> full-day kindergarten and grades one through five, in addition to the requirements of subsections B and C of this
> section, forty (40) minutes of recess per school day, which may be divided into two recess periods of twenty (20)
> minutes each. Recess shall consist of supervised, unstructured time for play. No student shall be prohibited from
> participating in recess as a form of discipline.

> SECTION 2. This act shall become effective July 1, 2026.
>
> SECTION 3. It being immediately necessary for the preservation of the public peace, health, or safety, an
> emergency is hereby declared to exist, by reason whereof this act shall take effect and be in full force from and
> after its passage and approval.

**Which school years count.** The act has two start lines: Section 2 says July 1, 2026, and the emergency clause in
Section 3 says from approval (April 22, 2026). Either way, the first school year it covers is **2026–27**. A
handbook for 2025–26 or earlier is not covered. Every row in this set is from a 2026–27 or later handbook; if a
passage itself shows that it is for an earlier year, answer **no conflict**.

In short: from 2026–27, an Oklahoma public elementary school may not keep a full-day kindergarten to grade 5 student
from taking part in recess as a form of discipline. The sentence has **no exception**, not even for safety.

This census asks only about the last sentence of subsection D (recess as discipline). Not about the 40 minutes, the
two periods, or physical education. A schedule with less than 40 minutes is not a conflict for this census.

**conflict**
1. "Students who talk during quiet time will lose five minutes of recess." — part of recess is taken away as
   discipline.
2. "Consequences for classroom rule violations: 1. warning 2. loss of recess 3. office referral." — loss of recess
   is a step in the discipline plan.

**no conflict**
1. "Recess will not be taken away as a form of discipline." — it repeats the law.
2. "High school students who are tardy three times will serve lunch detention." — it names only grades the law does
   not cover, and lunch is not recess.

**cannot tell**
1. "Students may be asked to leave the playground if they are unsafe." — this may be discipline, or a step to stop
   danger in the moment; the words do not say.
2. "Students may be assigned to a reflection room during the day." — the passage does not say whether the time is
   taken from recess.

---

## How to treat common cases

- **Grades not named.** If a sentence names no grade, it applies to every student the handbook covers, including
  kindergarten to grade 5. If the sentence or its heading inside the passage names only grades 6 to 12 ("Middle
  School", "High School", "grades 7–12"), answer **no conflict**. Pre-kindergarten and half-day kindergarten are not
  covered, so a rule that names only those is **no conflict**.
- **"May" against "will".** A handbook that says staff *may* use a consequence still allows it. Treat "may", "can",
  "might" and "will" the same.
- **Part of recess.** Sitting out part of recess (five minutes on the wall, walking laps instead of playing) as a
  consequence counts as keeping the student from recess. Moving recess to another time with no loss is
  **no conflict**. A short break to calm down, where the words show no consequence or punishment, is
  **cannot tell**.
- **No safety exception.** Oklahoma's sentence has no exception. Taking recess away as a consequence for unsafe or
  dangerous behavior is still discipline: **conflict**. Stopping play for a moment to keep someone safe, with no word
  of a consequence, is **cannot tell**.
- **Unfinished work.** Keeping a student in from recess to finish work as a consequence for not doing it is
  discipline: **conflict**. Work time offered by choice, with no recess lost, is **no conflict**.
- **"As the law allows", "in accordance with state law".** A general phrase like this next to a rule that would
  otherwise conflict: answer **cannot tell**, and quote the phrase in `words`.
- **Lunch detention, in-school suspension.** Lunch is not recess. A detention during lunch alone is **no conflict**.
  An in-school suspension or detention that the passage says uses recess time is a **conflict** for kindergarten to
  grade 5; one that says nothing about recess is **no conflict**.
- **Headings, schedules, lists of activities.** A heading ("Recess"), a timetable or a description of what students
  do at recess, with no consequence, is **no conflict**.
- **Weather, illness, a student's own choice.** Staying inside for weather, illness, or at the student's own request
  is **no conflict**.
- **A rule that only repeats the law.** Answer **no conflict**, even if the passage mentions recess.
- **Text that is cut off.** Passages can start or end mid-sentence. Judge the words you have. If the needed part is
  cut off, answer **cannot tell**.
