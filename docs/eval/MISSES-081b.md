# Why By the Book missed 16 key conflicts in round 3 (job 093, Dec 23 2026)

Round 3 (job 081b, `data/bench/whole-handbook-v2/`) scored By the Book at **28 of 44** key conflicts found (agreed key,
recess scope). This file traces each of the 16 misses through the engine's stages to find where it was lost.

**How I traced it (read only, $0):** `npx tsx scripts/miss-trace-081b.ts`. It re-reads the saved handbook text, runs the
code passage finder (`engine/retrieve`), replays the reader's **saved** answers (replay mode: no model calls), and runs the
same checks and code rule (`engine/validate`, `engine/decide`). It writes nothing to the findings and changes no engine code.
Raw output: `data/bench/whole-handbook-v2/miss-trace.json`. Nothing was re-run or tuned on these 100 handbooks; the set is
now used up for scoring (the next score uses `bench/heldout-v3/`).

## Counts per cause

| Stage where it was lost | Misses | Plain AI caught these |
|---|---:|---:|
| 1. Handbook text extraction | 0 | – |
| 2. Passage finder (code prefilter) | 9 | 7 |
| 3. Rule card scope (grade check) | 1 | 1 |
| 4. Reader (said "can't tell" or "not a punishment") | 2 | 1 |
| 5. Code rule (quote checks, one quote per passage) | 2 | 1 |
| Not a real miss: found, but the scorer skipped it | 2 | 2 |
| **Total** | **16** | **12** |

- Every missed sentence is in the saved text on the page the keys named, so text extraction lost nothing.
- **The passage finder is the main cause (9 of 16).** The reader never saw these sentences. Six use a word the card's trigger
  list does not have ("reflection", "kept from", "alternative location", "clean up", "playground"). One was cut in half by
  the 45-word window. Two mean "no recess" only through a list heading or the sentence before.
- **2 are a scoring bug in round 3, not engine misses.** By the Book keeps one finding per page. Other quotes on that page go into
  the finding's `alsoOnPage` list (`engine/decide` `onePerPage`), and the site shows them. The round-3 scorer
  (`scripts/whole-v2-run.ts` `byTheBookFindings`) read only the main quote, so it never saw these two. Both are "clear"
  findings that the agreed key calls conflicts. A third `alsoOnPage` quote (#2, "worth a look") is listed under the reader.
  In the 100 handbooks there are exactly 3 `alsoOnPage` quotes, and none of them is a wrong flag.

## What the round-3 numbers would be with that scorer bug fixed

| Measure (agreed key, recess) | Published | Scorer reads `alsoOnPage` |
|---|---|---|
| By the Book key conflicts found | 28/44 (64%, 49–76%) | 30/44 (68%, 53–80%) |
| …counting "worth a look" too | 28/44 | 31/44 (70%, 56–82%) |
| Flags that were right | 28/28 | 30/30 |
| Handbooks right | 92/100 | 92/100 (unchanged: both handbooks were already counted right) |
| Conflicts McNemar vs plain AI | b=0, c=12, p < 0.001 | b=0, c=10, p = 0.002 (plain AI still finds more) |

The published numbers were **not** changed by this job. The scorer fix is on branch `feat/093-recall` and is not merged.
Whether to republish is a planner decision (it is in NEEDS-VEDHANTH.md). The honest one-line version: "By the Book found 28 to 30 of
44, depending on whether the extra quotes it lists on the same page count. Plain AI found 40."

## All 16, one row each

| # | Handbook (state, stratum) | Page | Missed sentence (short) | Stage | What happened | Plain AI |
|---|---|---:|---|---|---|---|
| 1 | 4904efe7 (CA, known) | 18 | "…may be asked to help clean up the campus during lunch and/or recess." | Passage finder | "recess" is on the line, but no trigger word ("clean up" is not in the card's list) within 2 lines | missed |
| 2 | 70ad00c4 (CA, known) | 27 | "Volunteer in TK and Kinder during recess… to model/support positive behavior" | Reader (can't tell) | Two windows cover it. The reader said "conflict" on one and "unclear" on the other, so the page merge made it "worth a look". It sits in `alsoOnPage`, which the scorer also skipped | missed |
| 3 | 809d3f37 (CA, known) | 18 | "2nd infraction = reflection walking" | Passage finder | The line has no "recess"; only the list's heading makes it about recess. (The code rule would also need "recess" in the quote.) | missed |
| 4 | ed31fdc3 (CA, known) | 19 | "When a recess detention is issued, students are expected to arrive on time…" | Scorer skipped it | Published as a **clear** quote in `alsoOnPage` on p. 19 | caught |
| 5 | ed31fdc3 (CA, known) | 19 | "Students who do not attend detention for the assigned recess will receive an additional detention." | Passage finder | The 45-word window ends mid-sentence ("…will receive an"), so the reader could not quote the whole sentence | caught |
| 6 | 5cfcc1ce (CA, clean) | 18 | "…may be required to attend recess and/or lunchtime detention to complete unfinished assignments." | Reader (not a punishment) | Reader said "conflict" but "not a punishment" (finishing work). The code rule drops conflicts that are not punishments | caught |
| 7 | 9b067bc1 (CA, clean) | 20 | "Lose entire recess" (a numbered list item) | Code rule | Reader said "conflict, punishment". The code rule drops quotes under 6 words ("3. Lose entire recess" is 4) | caught |
| 8 | 9b067bc1 (CA, clean) | 20 | "Brief time out on the fence or bench. (5 minutes)" | Code rule | Same passage as #7. The reader gives one quote per passage and picked #7. This item has no "recess" and only 8 words, so the code rule would drop it anyway | missed |
| 9 | 91bb89e6 (IL, known) | 18 | "A lunch/recess reflection, in which students spend their lunch/recess period in the office." | Passage finder | No IL trigger word nearby ("reflection", "office" not in the list) | caught |
| 10 | 218e425a (IL, known) | 23 | "Detention – The student may serve a lunch and/or recess detention as a consequence…" | Scorer skipped it | Published as a **clear** quote in `alsoOnPage` on p. 23 | caught |
| 11 | cd719c79 (IL, clean) | 11 | "…a student may be kept from recess or a special class to finish any necessary assignment." | Passage finder | The list has "kept in" but not "kept from" | caught |
| 12 | 01db3e56 (IL, clean) | 34 | "Loss of School Privileges includes no attendance and/or participation in recess…" | Rule card scope | Reader said "conflict, punishment". The grade check walked back past the "Elementary School" heading (it is not read as a grade band) to "Junior High/High School", so it judged the passage out of K–5 scope | caught |
| 13 | 01db3e56 (IL, clean) | 34 | "*Detention, ISS, and OSS are an automatic Loss of Privilege." | Passage finder | It means "no recess" only through the sentence before (#12); the line has no recess word | caught |
| 14 | 42b2744a (IL, clean) | 31 | "Reflection during lunch, recess, free choice etc." | Passage finder | No trigger word nearby ("reflection" not in the IL list) | caught |
| 15 | 8ff6c258 (IL, clean) | 53 | "Assign to alternative location for class, recess or lunch" | Passage finder | No trigger word nearby ("assign", "alternative location" not in the list) | caught |
| 16 | 1ad979d5 (IL, clean) | 8 | "…he/she may be removed from the playground and sent to the office." | Passage finder | No recess word: "playground" is not in the IL card's recess words | caught |

## Top 2 fixes (on branch `feat/093-recall`, NOT merged; for after GenHacks)

1. **Scorer reads `alsoOnPage`** (`scripts/whole-v2-run.ts`). Expected: +2 found at "clear", +3 counting "worth a look".
   This is a measurement fix, not an engine change.
2. **Passage finder: finish the sentence, and add the missing trigger words** (`engine/retrieve` + the two recess cards).
   - The window now runs on to the end of the sentence it cut, up to 25 more words.
   - New trigger words: CA gets "clean up", "kept from", "alternative location". IL gets those plus "reflection", and
     "playground" as a recess word. ("office" would have caught #9 too, but it is too common, so I left it out.)
   - Checked with the finder only ($0, `scripts/miss-trace-081b.ts` on the branch): 7 more of the 16 now reach the reader
     (#1, #5, #9, #11, #14, #15, #16). #13 also falls inside a new window, but its sentence has no recess word, so the code rule
     still drops it. That is the ceiling, not a promise: the reader and code rule still have to agree.
   - Cost: more passages per handbook, so a full re-run reads more. Old saved answers stay valid, because the reader's question
     did not change. Precision risk: "playground" and "alternative location" pull in more passages that the reader must clear.
   - These words were chosen after looking at these 16 sentences. So the real effect must be measured on a set the engine has
     never seen: `bench/heldout-v3/`, which nobody has scored yet.

Not fixed (left for later, smaller): #12 needs the grade check to read "Elementary School" as a K–5 heading. #7/#8 need the code
rule to accept a short list item when the list's own heading names recess. #6 is a judgment call ("finish your work at recess")
that the keys and the reader see differently.
