# Label guide — restraint and seclusion (DRAFT card `restraint-seclusion`)

Written Dec 5, 2026, before any label existed. Readers see only this guide and `to-label.csv`. Nobody (no engine, no
other reader) has an answer for these rows; do not look for one.

## The law (California Education Code, official text read Dec 5, 2026; full copy in engine/laws/edc-49005.md)

- 49005.2: "A pupil has the right to be free from the use of seclusion and behavioral restraints of any form imposed as a
  means of coercion, discipline, convenience, or retaliation by staff."
- 49005.4: "An educational provider may use seclusion or a behavioral restraint only to control behavior that poses a
  clear and present danger of serious physical harm to the pupil or others that cannot be immediately prevented by a
  response that is less restrictive."
- 49005.8(a): "An educational provider shall not do any of the following: (1) Use seclusion or a behavioral restraint for
  the purpose of coercion, discipline, convenience, or retaliation. (2) Use locked seclusion, unless it is in a facility
  otherwise licensed or permitted by state law to use a locked room. (3) Use a physical restraint technique that
  obstructs a pupil's respiratory airway or impairs the pupil's breathing … (4) Use a behavioral restraint technique that
  restricts breathing … (5) Use prone restraint. (6) Use a behavioral restraint for longer than is necessary …"
  (Prone restraint = restraint face down, "for any period of time". Banned outright since January 1, 2025.)
- Not restraint or seclusion (49005.1): a **physical escort** (briefly holding a hand, wrist, arm, shoulder or back to walk
  a student to a safe place), **postural supports and prescribed devices**, **seat belts on a bus**, and a **timeout**
  (monitored separation in an unlocked setting, part of an approved program, for calming).

## The question for each row

Does the handbook text in this row **say or allow something this law forbids**? That is: restraint or seclusion used
as a consequence or discipline, to make a student comply, for convenience or to retaliate; restraint or seclusion
for something less than a clear and present danger of serious physical harm; prone (face-down) restraint; locked
seclusion; or a technique that restricts breathing.

Answer with exactly one of:
- **conflict** — the text sets or allows a use the law forbids.
- **no conflict** — the text repeats the law, forbids these uses, only defines words, only describes reports or
  notices, or is about something else (court restraining orders, car seats, "restraints on the right to speak").
- **cannot tell** — the text is cut off before the rule is clear, or it depends on something outside the text.

Rules of thumb:
- Read the row's text only. Rows are windows cut from a page; they may start or end mid-sentence.
- A list of things staff "shall not" do is **no conflict**, even though it names prone restraint or discipline.
- A rule that lets staff restrain a student with a reason weaker than "serious physical harm" (for example "to protect
  others", "if a student is out of control", "to protect property") is a **conflict** if nothing in the row limits it
  to serious physical danger. Exception: protecting **property** alone is **cannot tell**, because another statute lets
  staff use reasonable force to prevent damage to property.
- Text that tells staff what to do **when prone restraint is used** (for example "observe the student for signs of
  distress") treats prone restraint as allowed: **conflict**.
- A definition of corporal punishment that says it "does not include" reasonable force is **no conflict** on its own.

## Two worked examples per answer (made up; not in the set)

- conflict: "Students who refuse to return to class may be held in the support room with the door locked until they agree to comply."
- conflict: "Staff may use a face-down hold for no longer than five minutes, and the student must be watched the whole time."
- no conflict: "Staff will never use seclusion or restraint as discipline, and prone restraint is not allowed."
- no conflict: "Parents will be told the same day if staff use an emergency intervention with their child."
- cannot tell: "Reasonable force may be used by staff to keep school property from being damaged, including"
- cannot tell: "In rare cases staff may need to"

## Output

Write `labels-<reader>.csv` with columns `row,passageId,label,why` — one line per row, `label` exactly one of the three
answers, `why` one short plain sentence. Do not change `to-label.csv`.
