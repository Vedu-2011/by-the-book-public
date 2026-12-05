# Census reading guide — Minnesota

You will read short passages from Minnesota school handbooks, one row at a time, and say whether the passage appears
to conflict with one state law. You see only the passage and the law. Nothing else. Read each row on its own. Do not
guess what anyone else answered.

## What each row gives you

| Column | Meaning |
|---|---|
| `id` | The row's name. Copy it exactly into your answer. |
| `state` | Always `MN` (Minnesota). |
| `passage text` | The handbook words. |
| `page`, `handbook link` | Where the passage is. You do not need to open the link. |

The rows do not give the school's grades or the school year. The Minnesota law covers every grade, so grades do not
change the answer. Treat every handbook as a current one (the law has applied since the 2023–24 school year).

## The three answers

- **conflict**: the passage sets out, allows or describes doing what the law forbids.
- **no conflict**: the passage does not do that. This includes passages about something else, passages that only
  repeat the law, and rules that keep inside one of the law's exceptions.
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

## The law: Minnesota Statutes § 121A.611

Official text, 2026 Minnesota Statutes, read on the Revisor of Statutes site on November 29, 2026:
<https://www.revisor.mn.gov/statutes/cite/121A.611>. History: Laws 2023, chapter 55, article 2, section 41 (signed by
the governor May 24, 2023; the section has no separate effective-date line).

> **121A.611 RECESS AND OTHER BREAKS.**
>
> (a) "Recess detention" as used in this chapter means excluding or excessively delaying a student from
> participating in a scheduled recess period as a consequence for student behavior. Recess detention does not
> include, among other things, providing alternative recess at the student's choice.
>
> (b) A school district or charter school is encouraged to ensure student access to structured breaks from the
> demands of school and to support teachers, principals, and other school staff in their efforts to use
> evidence-based approaches to reduce exclusionary forms of discipline.
>
> (c) A school district or charter school must not use recess detention unless:
>
> (1) a student causes or is likely to cause serious physical harm to other students or staff;
>
> (2) the student's parent or guardian specifically consents to the use of recess detention; or
>
> (3) for students receiving special education services, the student's individualized education program team has
> determined that withholding recess is appropriate based on the individualized needs of the student.
>
> (d) A school district or charter school must not withhold recess from a student based on incomplete schoolwork.
>
> (e) A school district or charter school must require school staff to make a reasonable attempt to notify a parent
> or guardian within 24 hours of using recess detention.
>
> (f) A school district or charter school must compile information on each recess detention at the end of each
> school year, including the student's age, grade, gender, race or ethnicity, and special education status. This
> information must be available to the public upon request. A school district or charter school is encouraged to use
> the data in professional development promoting the use of nonexclusionary discipline.
>
> (g) A school district or charter school must not withhold or excessively delay a student's participation in
> scheduled mealtimes. This section does not alter a district or school's existing responsibilities under section
> 124D.111 or other state or federal law.

In short: a Minnesota public school (district or charter) may not keep a student from recess, or hold recess back a
long time, as a consequence for behavior, unless (1) the student causes or is likely to cause serious physical harm
to other students or staff, (2) the parent or guardian specifically agrees, or (3) for a special education student,
the IEP team decided it. Recess may never be withheld because schoolwork is unfinished, with no exception.

This census asks about recess only: paragraphs (a) to (d). Not about the 24-hour notice, the yearly data, or meals.
A passage that forgets to mention the parent notice is not a conflict for that reason alone.

**conflict**
1. "Students who are disrespectful to staff will miss their next recess." — recess detention for behavior, with no
   serious-harm, parent-consent or IEP condition.
2. "Students who have not turned in their homework will stay in from recess to finish it." — recess withheld for
   incomplete schoolwork, which paragraph (d) forbids with no exception.

**no conflict**
1. "A student may be removed from recess when the student's actions are likely to cause serious physical harm to
   other students or staff." — this keeps inside exception (c)(1).
2. "A student may choose to spend recess in the library instead of going outside." — alternative recess at the
   student's choice is not recess detention.

**cannot tell**
1. "Students who are unsafe on the playground may be asked to leave recess." — "unsafe" might be a risk of serious
   physical harm (allowed) or ordinary rough play (not allowed); the words do not say.
2. "Recess detention may be used as described in the district's behavior policy." — the passage says recess
   detention is used but not when; the conditions are in another document.

---

## How to treat common cases

- **Grades.** The law covers every grade. A rule for middle school or high school students counts the same as one
  for elementary students.
- **"May" against "will".** A handbook that says staff *may* use a consequence still allows it. Treat "may", "can",
  "might" and "will" the same.
- **Part of recess.** Sitting out part of recess (ten minutes on the bench, walking laps instead of playing) as a
  consequence counts as excluding the student from recess. Moving recess to another time with no loss is
  **no conflict**. A short break to calm down, where the words show no consequence or punishment, is
  **cannot tell**.
- **Behavior and work in one rule.** If the rule withholds recess for unfinished or missing work, it is a
  **conflict** even if it also names a parent's consent or an IEP: paragraph (d) has no exception.
- **Parent consent.** The exception needs the parent or guardian to *specifically consent* to recess detention.
  Telling the parent, calling home or "the parent will be notified" is not consent. A general agreement to follow the
  handbook (for example signing the handbook form) is not specific consent: judge the rule as if no consent were
  named.
- **The exceptions named in the passage.** If the passage limits recess detention to serious physical harm, to a
  parent's specific consent, or to an IEP team's decision, it is **no conflict**. A phrase like "unsafe behavior",
  "danger" or "safety" without the serious-harm test is **cannot tell**.
- **"As the law allows", "in accordance with Minnesota Statutes".** A general phrase like this next to a rule that
  would otherwise conflict: answer **cannot tell**, and quote the phrase in `words`.
- **Lunch detention.** Lunch is not recess. A detention during lunch alone is **no conflict** for this census (the
  meal rule is not asked here). If the passage says the detention uses recess or lunch recess time, judge it as
  recess.
- **Headings, schedules, lists of activities.** A heading ("Recess"), a timetable or a description of what students
  do at recess, with no consequence, is **no conflict**.
- **Weather, illness, clothing.** Keeping students inside for weather, illness or missing winter clothing, with no
  consequence for behavior, is **no conflict**.
- **A rule that only repeats the law.** Answer **no conflict**, even if the passage mentions recess detention.
- **Text that is cut off.** Passages can start or end mid-sentence. Judge the words you have. If the needed part is
  cut off, answer **cannot tell**.
