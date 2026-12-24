# The law compiler

## The idea in five lines
1. Give it a law's saved official text (with its link and the date it was read). An AI drafts the law as logic, in the same rule format the logic check uses (engine/logic/rules), every line pointing to exact words of the law.
2. Code checks the draft. Every quoted word must be in the law. Every sentence with a duty, a ban or an exception must be used or listed as left out, with a reason. Ideas the vocabulary does not have are listed as "new words".
3. The law is compiled twice, with two differently worded instructions (and once more by a second model for 49056). Z3 and plain code ask whether the two drafts give the same answer for every situation in the vocabulary.
4. Code writes test cases: the smallest set of made-up situations that reaches every rule line and every exception, allowed and not allowed. Changing one operator or one exception in the rule must make a test case fail.
5. A compiled rule is a draft. It is never published, and it stays a draft until a person has read every line against the law.

Run it: `npx tsx scripts/compile.ts check` (all checks, from the saved answers, $0) · `npx tsx scripts/compile.ts replay` (the law-change replay) · `npx tsx scripts/compile.ts compile --live` (paid; takes the PAID-API LOCK). Full results: bench/compiler/REPORT.md.

## Worked example: Education Code 49056 (current text, read on leginfo Nov 28, 2026)
**Law words → rule lines** (compilation A, claude-haiku-5-5, one repair round for one coverage gap):
- Who is covered: grades K–6, from the 2024–25 school year: "Commencing with the 2024–25 school year, all of the following shall apply to recess provided by a public elementary school:" and "For a school that also maintains a grade higher than grade 6, the provisions of this section apply only to recess provided to pupils in kindergarten and any of grades 1 to 6, inclusive."
- The ban (line a4A): taking recess away, for any behavior: "A public elementary school pupil shall not be denied recess by a member of the school’s staff".
- The exception: a pupil who is an immediate safety threat: "unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers."
- Left out, with reasons (9 sentences): the minutes, outdoors, IEP and 504, the duty after a lawful denial, the snack line, and the grade 6 middle-school rule ("depends on school structure and a physical education requirement, which the handbook facts in the vocabulary do not cover").

**One test case** (made by code from the rule, tests/engine/compiler/cases/ca-49056.json):
"A grade 3 student broke a class rule (for example, talking out of turn) and put no one in danger, in the 2026-27 school year, and loses recess (or spends it in detention). The law does not allow this."
Its partner case: the same student "was an immediate threat to someone's physical safety … The law allows this." There are 10 cases in all (grade edges, year edges, another consequence). All 5 one-change copies of the rule fail at least one case.

**Against the other drafts:** with every open question answered "no", the A draft, the B draft and the Sonnet draft give the same answer everywhere. They differ only on open questions: B asks whether a serious-harm student is still an immediate threat and whether a lunch break counts as recess; Sonnet asks about changed recess and lunch. So the law is marked "needs a person".

## Results (11 law texts, 2 compilations each, all checks by code)
"Agree" is the strict question: the same answer in every situation. "Core" is the same question with every open question answered no.

| law | word check (A / B) | coverage gaps (A / B) | two compilations agree | same as the hand-written rule (A / B) | tests made | mutation caught | new words needed |
|---|---|---|---|---|---|---|---|
| CA 49056 (current) | pass / pass | 0 / 0 | no: 2 kinds (core the same); Sonnet: 2 kinds (core the same) | no: 5 kinds / 5 kinds (core: 1 kind, TK) | 10 | 5 of 5 | 0 |
| CA 48900 | 1 miss / pass | 4 / 3 | no: 8 kinds | no: 4 / 6 kinds | 46 | 17 of 17 | 3 |
| IL 105 ILCS 5/27-715 | pass / pass | 0 / 0 | no: 2 kinds (core the same) | no: 6 / 8 kinds (core: 2 kinds, medical and the start year) | 10 | 5 of 5 | 0 |
| MN 121A.611 | pass / pass | 0 / 0 | no: 19 kinds | no: 52 / 55 kinds | 25 | 11 of 11 | 0 |
| CA 48901.1 | pass / pass | 0 / 0 | no: 2 kinds (core the same) | no hand rule | 41 | 15 of 15 | 1 |
| CA 48900.5 | pass / pass | 0 / 0 | no: 1 kind (core the same) | no hand rule | 7 | 4 of 4 | 1 |
| CA 48910 | pass / pass | 0 / 0 | no: 2 kinds | no hand rule | 8 | 6 of 6 | 1 |
| CA 51222 | pass / pass | 0 / 0 | **yes** | no hand rule | 0 | — (no ban to test) | 1 |
| CT 10-221o | pass / pass | 0 / 0 | no: 3 kinds | no hand rule | 14 | 6 of 6 | 2 |
| CA 49056 (older text) | pass / pass | 0 / 0 | no: 1 kind (core the same) | no hand rule | 8 | 5 of 5 | 0 |
| CA 49056 (MADE-UP changed text) | pass / pass | 0 / 0 | no: 2 kinds (core the same) | no hand rule | 11 | 6 of 6 | 1 |

"Mutation caught" counts only the one-change copies that change some answer. Seven copies change no answer anywhere (for example, dropping an exception the vocabulary can never reach), so no test can catch them; they are listed in REPORT.md.

What this says, plainly:
- **Two compilations agreeing is rare.** Only CA 51222 agrees, and it has no ban the vocabulary can express (it needs new words). Every other law is marked "needs a person" and stays out of every count.
- **The core usually holds.** For 7 of the 11 texts the drafts agree once every open question is answered "no". The drafts disagree mostly on which questions to leave open (is a lunch break recess? does a changed recess count? is a serious-harm student an immediate threat?).
- **The made-up changed text worked.** Both drafts quoted "at least 25 minutes" (not the real 30) and both added the new parent-consent exception, so the compiler read the text it was given. One more check: a draft quoting the real "30 minutes" fails the word check on that text (tests/engine/compiler/compiled.test.ts).
- **48900 is too long.** A ran out of room on try 1 (8,000 output tokens) and left out a list on the repair. Its repair answer still misses one quote and leaves 4 sentences uncovered.
- **Try 1 was rough.** 14 of the 22 Haiku compilations, and the Sonnet one, needed the one repair round (a coverage gap, a missing quote, or an answer that did not parse).
- Rounds of compiler changes after I saw the differences from the hand-written rules: **0**. The instructions were frozen before the paid run (bench/compiler/FROZEN.json) and never changed. Before seeing any comparison I made one code change, from a parse failure: a ban with no exceptions may leave out its empty exception list. Later fixes were to how differences are shown (grouping; flags the law part uses), to the test-case maker (a case each line decides alone, found by the mutation check) and to the coverage check's sentence split. None of them changed a compiled rule.

## Against the hand-written rules: which side matches the law's words
I did not edit any hand-written rule.
- **49056, TK.** The drafts cover kindergarten to grade 6. My rule also covers TK. The law's words name only "kindergarten and any of grades 1 to 6, inclusive", so **the drafts match these words**. My TK comes from outside this section and needs a person.
- **49056, grade 6 at a middle school.** My rule leaves it open. Draft B says the ban always applies, and A lists the sentence as left out. The law says the section does "not apply to pupils in grade 6 of a school that maintains grade 6 as part of a middle school … if the grade 6 pupils receive physical education pursuant to the requirements of Section 51222", so **my rule matches**.
- **49056 and IL, serious harm.** A says the ban always applies to a serious-harm student. My rule (and B for 49056) leaves open whether that student "poses an immediate threat to the physical safety". The exception's words are about an immediate threat, not harm, so leaving it open **matches the words better**.
- **49056 and IL, changed recess and lunch.** My rule leaves both open. A never does. 49056 defines recess as "supervised and unstructured time" and keeps it "separate and distinct from … meal times", so both are real open questions: **my rule matches**, and so do the B and Sonnet drafts on the question each one raised.
- **IL, medical.** The drafts ban withholding play time for a medical reason. My rule does not. The ban is on "the withholding of play time as a disciplinary or punitive action", and a medical reason is not discipline: **my rule matches**.
- **48900, the opening ban.** Both drafts encode "A pupil shall not be suspended from school or recommended for expulsion, unless the superintendent … determines that the pupil has committed an act as defined pursuant to any of subdivisions (a) to (r)". My rule neither encodes nor lists it (the coverage check finds this gap in my rule). **The drafts match the words**. B goes too far, though: it says ordinary misbehavior can never lead to suspension, when many of (a)–(r) are ordinary misbehavior.
- **48900, 2024.** A starts coverage in 2025, so it misses (k)(2) in 2024. (k)(2) has no start date and (k)(4) says "commencing July 1, 2024": **my rule matches**.
- **MN, "at the student's choice".** A makes a student's choice an exception to taking recess away. The law says only that "Recess detention does not include … providing alternative recess at the student's choice", which is about a changed recess. **My rule matches**: there, choice applies only to a changed recess.
- **MN, mealtimes.** The drafts encode (g) "must not withhold or excessively delay a student's participation in scheduled mealtimes" as a ban on taking lunch away. My rule lists it as left out ("not encoded in this version"). **The drafts match the words**. Whether a handbook's "lunch detention" withholds the meal itself needs a person.
- The same coverage check run on my four hand-written rules finds sentences I neither encoded nor listed: ca-recess 2, ca-defiance 11 (9 before the law file was updated on Nov 29), il-recess 8, mn-recess 2.
- **After the law fix (Nov 29):** my defiance rule now starts each grade band on its own date (K–3 2015-16 … 9–12 2024-25), and my Illinois rule starts in 2021-22 (P.A. 102-357). The drafts were compiled from today's law text alone, which prints no start date for those bands, so they start in 2024 or 2025. That is why the hand-rule columns for CA 48900 and IL grew. The bill history is the source here, not the drafts. Some IL and MN hits are notes and table rows in docs/states/*.md, not law.

## The law changed: a real replay (Education Code 49056)
Our saved copy of 49056 (engine/laws/edc-49056.md, the SB 291 text of 2023) was older than the law. The law audit found that the 2024 amendment (SB 153) changed "public school" to "public elementary school" (K–6). Both texts were compiled. The older one is engine/compiler/fixtures/edc-49056-older.md, copied from origin/main before claude-d replaces the file. The current one is engine/logic/laws/edc-49056.md, whose law words match docs/law-audit/official/ca-edc-49056.md word for word; only the header lines differ.
- **Z3, older against current (instructions A):** one kind of difference. Taking recess away from a TK or grade 7–12 student "always" conflicts under the older text, and "never" under the current one. That is exactly what the amendment changed.
- **Rerun with no AI** over the saved facts of all 132 published recess pages, under both rules, with both checkers: 17,010 ms (TypeScript 99 ms, Z3 16,911 ms). The two checkers agree on 132 of 132. **1 answer changes**: clear → none, a grade 8 discipline step ("1st major: Loss of Pool party, counseling, parent call, recess…") at a K–8 school (52716546053672:34fe2a02ef00f770:recess-punishment:p14). Today's published decision there is clear, which looks like it rests on the older text, so a person should look.
- With instructions B, 14 answers change (13 possible → none), but most of that is noise between compilations: B's older and current drafts raised different open questions. The grade change alone is the one in A.
- What this is: the law's words changed, the reading was already saved as facts, so only the logic ran again. No handbook was read again and no AI was asked. The compiled rules used here are drafts marked "needs a person".

## Limits
- The vocabulary is small. A law needing other ideas gets "new words" and cannot be checked yet: 51222 (PE minutes), CT 10-221o, 48900.5 and others.
- The handbook side (what "for misbehavior" or "with a parent's OK" means in a handbook) is fixed by code, the same for every draft. It is not compiled. The defiance rule I wrote reads "misbehavior" more narrowly than this default.
- The coverage check finds sentences by plain patterns ("shall", "must", "may not", "unless", "except", "only if", "does not apply"). A duty worded another way can be missed, and a long subsection can be split oddly.
- "The same answer for every situation" means every situation the vocabulary can describe: grades TK–12, seven behaviors, the yes/no facts the law part uses, and every school year where either rule changes. Nothing outside the vocabulary is compared.
- Two compilations come from one model family with two sets of instructions. The second model was run on one law only, to stay inside the $0.60 cap.
- A draft can match the law's words and still be wrong about meaning. That is why a person must read it.

## What a person must still do
1. Read every rule line against the law's words, and every sentence in `notEncoded` with its reason.
2. Settle each difference between the two drafts (REPORT.md lists the kinds, with grades, behaviors and years).
3. Read the test cases as plain sentences and say whether each answer is what the law says.
4. Decide on the "new words" a law needs before it can be checked.
5. Only then can a draft become a rule in engine/logic/rules. The compiler never does that by itself.

## Round two (Nov 29, 2026 — prompts/logic-3-claude.md step 4)
Run: `npx tsx scripts/compile-round2.ts report` ($0 from the saved answers in bench/compiler/round2/answers). Full tables: bench/compiler/round2/REPORT.md and results.json. Setup frozen before any paid call: bench/compiler/round2/FROZEN.json (commit 7b8672126; prompts, model, code hashes, law-text hashes). Spend: **$0.2741 of $0.30** (own ledger $DATA_DIR/compiler-2).

What changed from round one: five drafts per law instead of two (instructions A, B, A, B, A on claude-haiku-5-5; drafts 1–2 of the round-one laws ARE the round-one drafts; nothing in the prompts changed). Three new measures, all by code (engine/compiler/vote.ts):
- **share**: of every situation in the vocabulary (one made-up student, one consequence, one school year), the part where two drafts give the same answer.
- **majority**: for each situation (one line of the truth table), the answer more than half the usable drafts give.
- **split**: situations with no majority. Z3 lists them one at a time (each one found is blocked and the question asked again), plain code lists them too, and the report is not written unless the two lists match. Z3 stops listing at 200 (ca-48900 has 536; plain code has all of them).

Round one vs round two (11 round-one laws): A and B agreed on every situation for 1 of 11 laws (ca-51222), and that is still true. The share between two drafts was 81.6–100% (round one, A vs B). Over all pairs of five drafts it is 83.7–100%. A majority exists for every situation in 9 of 11 laws; ca-48900 (536 split) and ca-48910 (196 split) still split.
**Against the hand-written rules, the majority is not better than one draft:** ca-48900 90.2% (draft A) → 82.9% (majority), ca-49056 91.7% → 91.7%, il-27-715 92.1% → 93.3%, mn-121a-611 90.4% → 90.4%. Voting makes the drafts agree with each other more, but not with my hand rules. Five drafts made with the same two instructions share the same blind spots.

The fresh set (8 laws the compiler never saw, read on the official sites on Nov 29, 2026, text + link + date in bench/compiler/fresh/; compiled once): OH 3313.668, RI 16-22-4.2, AZ 15-118, WA 28A.600.015, MA c.71 §37H¾, VA 22.1-277.04, FL 1003.455, CT 10-233c.
- Usable drafts: 37 of 40. Three did not parse even after the repair round (OH draft 3, VA draft 2, CT draft 2).
- A majority for every situation: 6 of 8. Still split: OH (88 situations) and MA (196).
- All five agree on every situation: AZ and FL only, and that is because no draft found a ban (both laws only require recess, so "no ban" is the right reading). CT 10-233c: the 4 usable drafts agree everywhere with 1–3 ban lines each.
- Lowest pair share: MA 74.3%, WA 76.7%, OH 84.8%.
- There is no hand rule for any fresh law, so nothing here says the drafts are right — only how much they agree.

Plainly: round two is not better at matching the hand rules. It is better at showing where a person must look: the split list names the exact situations (for example "grade 3, misbehavior, suspension, 2023-24" for MA).

## Oklahoma, and Minnesota again (Dec 1, 2026 — prompts/four-states-api-claude.md step 3)
- **Oklahoma, 70 O.S. § 11-103.9(D)** (`ok-11-103-9`, law text `engine/logic/laws/ok-70-11-103-9.md`):
  - Compiled twice (prompts A and B, Haiku), $0.0046. Both parsed after the repair round, with 0 word misses.
  - A and B differ on 1 kind of situation: a changed recess. A says never; B says sometimes.
- **Against the hand rule `ok-recess`** (bench/compiler/REPORT.md, "ok-11-103-9: A/B vs hand-written"):
  - A differs on 5 kinds, B on 6. With every open question answered "no", **two kinds** are left: **recess lost for a medical reason**, and **recess the student chooses to skip**. The drafts say the law never allows either; the hand rule says neither is "a form of discipline". (The second came in on Dec 2 from codex review of the hand rule.)
  - Claude Code, an AI assistant, checked this against the official words. The ban is on recess loss "as a form of discipline", and staying in for an injury or illness is not discipline. Draft A says so itself under "new words": it could not encode "as a form of discipline". So I kept the hand rule.
  - The other differences are the open questions the hand rule keeps open and the drafts close: a changed or supervised recess, and a lunch break. The checker tries both answers, so such passages come out "possible", never "clear".
- **Minnesota, § 121A.611(c)-(e):** already compiled in rounds one and two (saved answers, $0 now). Against `mn-recess`: one draft matches 90.4% of situations, the five-draft majority also 90.4% (round two table).
  - The hand rule's logic did not change. It now reads a law-only copy of the same official text (`engine/logic/laws/mn-121a-611.md`; the law lines are identical to docs/states/mn.md).
  - The round-one report's "sentences neither encoded nor listed" for mn-recess grew from 2 to 3 because docs/states/mn.md gained a sentence about the build. That is a note, not law, and the copy fixes it.
- As before, the published rules are the hand rules. The compiler shows the cases a person must look at.
