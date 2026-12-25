# The census check

## What it is

The site's headline is "N handbooks print a rule that appears to conflict with state law". Until now that number
rested on one engine, checked against test sets of about 100 passages. The census check reads **every** published
clear finding again, mixed in with other passages, with two readers who cannot see what the engine said.

- **The set:** `bench/census/live/to-label.csv` (made by `npx tsx scripts/census.ts set`, $0, no AI calls).
  - Every published clear finding in California and Illinois, one row per distinct passage. A district file used by
    12 schools is one row, and so are near-identical passages (the same words in two editions).
  - Mixed in: about three other passages for every clear row, from the same state and rule. These are passages the
    engine read and called "possible" or found nothing in, drawn with a fixed seed (20261129).
  - None of the other passages comes from a bench label set (not its passage, its words, or its handbook page), and
    no reader sees one passage twice.
  - Rows are shuffled and get random ids. A row shows the state, the rule, the school's grades, the school year, the
    passage (e-mails and phone numbers masked), the page and the handbook link. It shows no engine answer and no
    logic-check answer.
- **The key** that says which row is which lives only in `$DATA_DIR/census/KEY-PRIVATE.json`, outside git, until both
  readers are done.
- **The guide:** `bench/census/live/GUIDE.md`, written before any label existed. It holds the official law words
  (from the corrected `engine/laws` files), the three answers (conflict · no conflict · cannot tell) with two worked
  examples each that are not in the set, and how to treat grades not named, "may" against "will", recess shortened,
  lunch detention, "as the law allows", and a rule that only repeats the law.
- **Reader one (Claude):** fresh sub-agents. Each gets only the guide and 40 rows; the main session does not label
  or correct labels. Output: `bench/census/live/labels-claude.csv`, on its own branch until reader two is done.
- **Reader two (Codex):** labels the same file from the same guide, without seeing reader one's labels.
- **Score:** `npx tsx scripts/census.ts score` prints, per state and rule, how the clear rows fared:
  - both readers say conflict / one does / neither / either says "cannot tell";
  - how often the readers agree, and Cohen's kappa (agreement beyond chance);
  - the same counts for the engine's possible and none rows: conflicts the engine missed.

## The rule

**A finding stays clear only if the engine and both blind readers say conflict.** If one reader says no conflict or
cannot tell, the finding is shown as possible. The planner decides how the site applies this once the table exists.

## The set (Nov 29, 2026)

| | Clear rows | Clear findings they cover | Other rows (engine possible / none) |
|---|---:|---:|---:|
| CA recess (§ 49056) | 84 | 260 | 252 (25 / 227) |
| CA defiance (§ 48900(k)) | 27 | 84 | 81 (19 / 62) |
| IL play time (105 ILCS 5/27-715) | 48 | 137 | 58 (4 / 54) |
| **All** | **159** | **481** (every published clear finding) | **391** |

550 rows in all.
- Illinois gets only 58 other rows, not 144: its pool of read passages outside the bench label sets runs out. The
  Illinois shortlist is small, and 120 of its passages are in bench/il.
- 62 of the 159 clear rows were also in an earlier bench set. They stay in, and the key marks them.
- Reader slices: 13 slices of 40 rows and 1 of 30.

## Limits

- Both readers are AI models, not lawyers. A "conflict" from both is still "appears to conflict", never a legal
  finding.
- Reader one (Claude) is the same model family as the engine's reading step, so the two may share blind spots.
  Reader two (Codex) is a different model family.
- Readers see one passage at a time, not the whole handbook. A rule that a later page softens can still read as a
  conflict.
- The other rows are a sample, so "conflicts the engine missed" is an estimate for those pools, not a full count.

## Results (Nov 29, 2026): California and Illinois

Both readers' labels are on next: `labels-claude.csv` (reader one: 14 fresh Claude sub-agents) and `labels-codex.csv`
(reader two: Codex Tab 5). Made with `npx tsx scripts/census.ts score` and `npx tsx scripts/census.ts headline`, $0.
The planner and Vedhanth then chose to publish only double-confirmed clear findings: see "What the site shows now".

### The three numbers

| | California | Illinois | Both |
|---|---:|---:|---:|
| Published clear findings today | 344 | 137 | **481** |
| ...that both blind readers call conflict | 293 | 89 | **382** (79%) |
| Handbooks with a clear finding today (the headline) | 101 | 44 | **145** |
| Handbooks that would still have one under "the engine and both readers say conflict" | 76 | 30 | **106** |

The last line was first given as 78 / 32 / 110. That first count turned only each unconfirmed row's lead sentence into
"possible", and on 4 pages a second clear sentence the readers never judged kept the page clear. The build step below
makes the whole page possible; 106 is the right count (docs/COUNTS.md, "Two blind readers").

## What the site shows now (Nov 29, 2026)

Decided by the planner with Vedhanth (option B): a finding is published as **clear only when the engine says clear AND
both blind census readers say conflict**. It is a step of the public build, not a one-off: `scripts/build-public-data.ts`
reads `bench/census/live/to-label.csv`, `labels-claude.csv`, `labels-codex.csv` and the private key
(`$DATA_DIR/census/KEY-PRIVATE.json`, which matches rows to findings); the join is `engine/census-join.ts`.
- A clear finding whose census row did not get "conflict" from both readers is shown as **possible**, with the note
  "Two separate readers did not both agree this conflicts with the law. Treat it as a maybe." (Spanish on /es). Its
  whole page becomes possible. Nothing is hidden.
- A clear finding with no census row (a document read after Nov 29) stays as the engine decided; the build prints how
  many there are (0 today).
- With a key but a missing label file the build stops rather than publish unchecked findings. Without a key (a test
  folder) the step is skipped.

| | California | Illinois | Both |
|---|---:|---:|---:|
| Handbooks with a clear finding (the headline) | 101 → **76** | 44 → **30** | 145 → **106** |
| Clear findings | 344 → **293** | 137 → **89** | 481 → **382** |
| Clear findings now shown as possible | 51 | 48 | **99** |
| Handbooks read | 1,294 | 388 | **1,682** (unchanged) |

The readers are two AI readers (Claude sub-agents and Codex) that worked separately and did not see the engine's answer.
They are not people or legal experts; say "confirmed by two separate AI readers who did not see the engine's answer".

### How often the two readers agree

- 452 of 550 rows (82.2%), Cohen's kappa 0.69.
- Reader one: 190 conflict, 297 no conflict, 63 cannot tell. Reader two: 159, 319, 72.
- Where they differ, it is mostly one reader saying "cannot tell" (77 of 98 rows). They said opposite things
  (conflict against no conflict) on 21 rows: reader one conflict / reader two no conflict on 17, the other way on 4.
- Agreement is high on the engine's "none" rows (CA recess 0.94) and lower on its clear rows (0.70–0.86). The kappa on
  clear rows is low (0.24–0.28) because nearly all of them get "conflict", so chance agreement is already high.

### The tables (score output)

Readers agree on 452 of 550 rows (82.2%), Cohen's kappa 0.69.
Published clear findings: 481; both readers say conflict on 382.

#### By engine kind

| State | Rule | Engine | Rows | Findings | Both readers: conflict | One reader | Neither | Any "cannot tell" | Agree | Kappa |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CA | defiance-suspension | clear | 27 | 84 | 17 | 8 | 2 | 5 | 0.70 | 0.24 |
| CA | defiance-suspension | possible | 19 | 204 | 5 | 7 | 7 | 8 | 0.53 | 0.30 |
| CA | defiance-suspension | none | 62 | 0 | 1 | 6 | 55 | 24 | 0.63 | 0.18 |
| CA | recess-punishment | clear | 84 | 260 | 69 | 12 | 3 | 13 | 0.86 | 0.28 |
| CA | recess-punishment | possible | 25 | 34 | 11 | 5 | 9 | 11 | 0.72 | 0.52 |
| CA | recess-punishment | none | 227 | 0 | 7 | 5 | 215 | 20 | 0.94 | 0.67 |
| IL | il-recess | clear | 48 | 137 | 32 | 10 | 6 | 12 | 0.71 | 0.24 |
| IL | il-recess | possible | 4 | 5 | 2 | 1 | 1 | 2 | 0.50 | 0.11 |
| IL | il-recess | none | 54 | 0 | 3 | 1 | 50 | 11 | 0.83 | 0.48 |

#### Four ways of deciding

| Way of deciding | State | Rule | Rows run | Clear calls | Published findings in them | Both readers: conflict | One reader | Neither | Any "cannot tell" | Missed (both readers: conflict) | Missed (one reader) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's decision | CA | defiance-suspension | 108 | 27 | 84 | 17 | 8 | 2 | 5 | 6 | 13 |
| today's decision | CA | recess-punishment | 336 | 84 | 260 | 69 | 12 | 3 | 13 | 18 | 10 |
| today's decision | IL | il-recess | 106 | 48 | 137 | 32 | 10 | 6 | 12 | 5 | 2 |

#### Clear rows without "conflict" from both readers (41 rows, 99 findings)

| Row | State | Rule | Findings | Passage | Reader one (Claude) | Reader two (Codex) |
|---|---|---|---|---|---|---|
| c4uief | CA | recess-punishment | 37683386039259:4d796720d914c4ce:recess-punishment:p24 | classroom where the student may be required to complete a reflection slip while separated from the group. The student will be expected to try to earn the right to rejoin the group. If unable to correct their behavior, a reflection slip will be required at the next recess. The student will bring this paper home for the parents' review and signature and then | conflict: If unable to correct their behavior, a reflection slip will be required at the next recess. | cannot tell: separated from the group. The student will be expected to try to earn the right to rejoin the group. |
| c90lvt | CA | recess-punishment | 52716546053672:34fe2a02ef00f770:recess-punishment:p11 | consequences can include but are not limited to verbal warnings, chats with staff or administration, campus clean up during recess and/or lunch, writing “Raider Rethinks” or “incident reports” in the office, after or before school time outs, working in the cafeteria, repairing what they damaged, recess detention, or other | conflict: recess detention | cannot tell: campus clean up during recess |
| cxzn7f | IL | il-recess | 070161720022001:2e08acd381a823ee:il-recess:p67 | served as assigned, the student will receive positive support center placement. At the discretion of the issuer, the teacher may assign an alternative consequence to be served with them when the student is not in class (before school, lunch, recess). If the alternative time is not honored, the student will still receive a | conflict: the teacher may assign an alternative consequence to be served with them when the student is not in class (before school, lunch, recess) | cannot tell: when the student is not in class (before school, lunch, recess) |
| c8pyk7 | CA | recess-punishment | 43695266047542:7933698ab48b7544:recess-punishment:p14 | ★ Eat snacks at the lunch table area only; this keeps trash and food off our play areas. ★ Keep body to self - no grabbing, pushing, shoving, or kicking ○ Overly aggressive behavior may result in injuries, time-outs from games or play, restrictions on recess activities, or disciplinary measures. | cannot tell: Overly aggressive behavior may result in injuries, time-outs from games or play, restrictions on recess activities, or disciplinary measures. | cannot tell: Overly aggressive behavior may result in injuries, time-outs from games or play, restrictions on recess activities, or disciplinary measures. |
| cp2hui | CA | defiance-suspension | 56725530101378:51aa2246df6189c2:defiance-suspension:p4, 56725530110502:51aa2246df6189c2:defiance-suspension:p4, 56725536055396:51aa2246df6189c2:defiance-suspension:p4, 56725536055404:51aa2246df6189c2:defiance-suspension:p4, 56725536055412:51aa2246df6189c2:defiance-suspension:p4, 56725536055438:51aa2246df6189c2:defiance-suspension:p4, 56725536055461:51aa2246df6189c2:defiance-suspension:p4, 56725536055990:51aa2246df6189c2:defiance-suspension:p4, 56725536096838:51aa2246df6189c2:defiance-suspension:p4, 56725536112171:51aa2246df6189c2:defiance-suspension:p4, 56725536120117:51aa2246df6189c2:defiance-suspension:p4 | find ways to correct the behavior(s). Behavior Slips / Incident Reports are used for less serious behaviors, however, if a child exhibits disruptive behavior on a continuous basis, alternative actions such as a behavior contract, written warnings or suspensions may occur. Behavior Contracts A behavior contract is a written agreement focusing on specific changes a child needs to | conflict: if a child exhibits disruptive behavior on a continuous basis, alternative actions such as a behavior contract, written warnings or suspensions may occur. | cannot tell: alternative actions such as a behavior contract, written warnings or suspensions may occur. |
| co14q4 | IL | il-recess | 480723230262003:77f847d73707b408:il-recess:p27, 480723230262006:77f847d73707b408:il-recess:p27 | circumstances as authorized by the reciprocal reporting agreement between the District and local law enforcement agencies 15. Other disciplinary action as deemed appropriate by the Administration. Lunch/Recess/After School Detention Lunch detentions may be assigned by the teachers or the Administration. The detentions assigned by the teacher are | conflict: Lunch/Recess/After School Detention | cannot tell: Lunch detentions may be assigned by the teachers or the Administration. |
| cos4tx | CA | recess-punishment | 52716546053672:34fe2a02ef00f770:recess-punishment:p12 | 4. Parents are notified via a personal call or an automatic call or Parent Square notification after 5pm. 5. Parent/guardian acknowledges receipt by signing the pink copy and returns it to school with the student. 6. Students will usually receive three recess detentions per pink slip. The most common recess detention is | conflict: Students will usually receive three recess detentions per pink slip. | cannot tell: Students will usually receive three recess detentions per pink slip. |
| ceztdd | CA | recess-punishment | 30665300134221:4264a51178d36e19:recess-punishment:p24 | ● Community service or other restorative practices ● Time out (constructive time) in office ● Restricted activity options during events, free choice, recess, lunch ● Referral to SST process ● Suspension per Kinetic Academy’s Charter’s Suspension Policies and Ed Code regulations ● Expulsion per Kinetic Academy’s Charter’s Suspension Policies | cannot tell: Restricted activity options during events, free choice, recess, lunch | cannot tell: Restricted activity options during events, free choice, recess, lunch |
| cwd42v | CA | recess-punishment | 04614240118042:e4f7d14e181b3759:recess-punishment:p29 |  Review of “social stories”; role play appropriate behavior  Referral to office for problem solving  The student is asked to write a note of apology or corrective behaviors  The student may be asked to participate in community service at recess Level 2 Infractions & Consequence Examples: | conflict: The student may be asked to participate in community service at recess | no conflict: The student may be asked to participate in community service at recess |
| c5lxeu | IL | il-recess | 470712690042002:c05d5a5313fde87a:il-recess:p20 | to promote positive behavior in all students and to keep parents notified of any challenges. 5-8 Discipline Guidelines: 1. Warning, student's name on clipboard. 2. One check, student spends lunch and noon recess in detention. 3. Two checks, student spends lunch and noon recess in detention plus 1/2 hour after school. | conflict: 5-8 Discipline Guidelines: 1. Warning, student's name on clipboard. 2. One check, student spends lunch and noon recess in detention. | no conflict: 5-8 Discipline Guidelines |
| cu9g8a | CA | defiance-suspension | 19650946023527:60d11e550fe0a232:defiance-suspension:p32 | ● Weapons: Possessing or using a weapon or dangerous object on school property or at school-sponsored events. This list is not exhaustive, and other disruptive behaviors may result in suspension. Suspension Types 1. In-School Suspension (ISS): In-School Suspension is a temporary removal from the student’s regular classes while still providing access to educational materials and work. | conflict: This list is not exhaustive, and other disruptive behaviors may result in suspension. | no conflict: none |
| cyzs8o | IL | il-recess | 010011720222004:d5bcc14e090c121d:il-recess:p34, 010011720222006:d5bcc14e090c121d:il-recess:p34, 010011720222009:d5bcc14e090c121d:il-recess:p34, 010011720222016:d5bcc14e090c121d:il-recess:p34, 010011720222017:d5bcc14e090c121d:il-recess:p34, 010011720223004:d5bcc14e090c121d:il-recess:p34, 010011720223005:d5bcc14e090c121d:il-recess:p34 | parents/guardians Check-In/Check-Out (CICO) Change in Environment Individualized Instruction-SEL Alternate Recess (PK-5) Loss of Privileges Verbal Apology Removal from Classroom Bus Suspension Financial Restitution Parent/Guardian Contact Referral to outside agency or school district Individualized Support Plan Home Visit Restorative Conference with peers and/or staff Other: determined by staff & documented in | cannot tell: Alternate Recess (PK-5) | no conflict: Loss of Privileges |
| c28r47 | CA | defiance-suspension | 39103973930476:ed2876ca970628e9:defiance-suspension:p26 | impairs the teaching process and discipline in the elementary and secondary schools, and such use is prohibited.” Disruptive/Harmful Behavior The following behaviors are considered to be harmful and/or disruptive and will result in disciplinary action including but not limited to Venture Forward, suspension, expulsion, and/or notification of the appropriate law enforcement may be recommended for the more | cannot tell: The following behaviors are considered to be harmful and/or disruptive and will result in disciplinary action including but not limited to Venture Forward, suspension, expulsion | cannot tell: will result in disciplinary action including but not limited to Venture Forward, suspension, expulsion |
| c1f1sw | IL | il-recess | 480723230262002:add2af50b9f265a6:il-recess:p4, 480723230262003:add2af50b9f265a6:il-recess:p4, 480723230262004:add2af50b9f265a6:il-recess:p4, 480723230262005:add2af50b9f265a6:il-recess:p4, 480723230262006:add2af50b9f265a6:il-recess:p4, 480723230262002:be7f3071c559a4a2:il-recess:p4, 480723230262003:be7f3071c559a4a2:il-recess:p4, 480723230262004:be7f3071c559a4a2:il-recess:p4, 480723230262005:be7f3071c559a4a2:il-recess:p4, 480723230262006:be7f3071c559a4a2:il-recess:p4 | Prohibited Student Conduct 35 Disciplinary Measures 37 Corporal Punishment 38 Lunch/Recess/After School Detention 38 In-School Suspension 38 Out-of-School Suspension 38 Expulsion 39 4 | conflict: Lunch/Recess/After School Detention | no conflict: none |
| c05upr | IL | il-recess | 350501240021001:a430b90d0061acdb:il-recess:p19, 350501240022003:a430b90d0061acdb:il-recess:p19 | Students are responsible for good table manners in the lunchroom. They are responsible for disposing and recycling their trash from their immediate seating area and under the table. Misbehavior in the lunchroom may result in, but is not limited to, loss of cafeteria privileges, assignment to an alternative site for lunch and/or recess, assigned seats, or any combination of | cannot tell: assignment to an alternative site for lunch and/or recess | cannot tell: alternative site for lunch and/or recess |
| cn3rjh | IL | il-recess | 470522200022001:b7f454d0e3beb8aa:il-recess:p38 | aware. ● I/we understand that I will need to provide a doctor's note if my child is out of school more than 3 days. ● I/we understand that if a student misses school that they might have to use recess to make up the work, quiz, test, etc. | cannot tell: if a student misses school that they might have to use recess to make up the work | conflict: if a student misses school that they might have to use recess to make up the work, quiz, test, etc. |
| cdin73 | CA | recess-punishment | 44697576049571:9672d1c08f0bca52:recess-punishment:p17 | Suspension: A student may be suspended from school for a period of time (up to five school days) for offenses listed under Ed Code Section 48900. It is the goal of Happy Valley to offer alternative means of correction before a formal suspension. These include (but are not limited to) conferences, counseling, recess restriction, in-school suspension, and/or student student teams. | cannot tell: recess restriction | conflict: recess restriction |
| cjodbt | CA | defiance-suspension | 24102492430171:d10a0acd1e113210:defiance-suspension:p56, 24102492430163:311b63f90e4eff48:defiance-suspension:p56, 24102492430148:cdf7852bcabe3fa2:defiance-suspension:p55 | MCOE staff shall not suspend any student for disruption or willful defiance; unless the suspension is warranted by documented repetitive behavior of the student or the disruption or willful defiance occurred in conjunction with another violation for which the student may be suspended. Due Process | conflict: unless the suspension is warranted by documented repetitive behavior of the student | no conflict: MCOE staff shall not suspend any student for disruption or willful defiance; |
| cowjg9 | IL | il-recess | 090101370022001:e8e93930035f0af8:il-recess:p24, 090101370022002:e8e93930035f0af8:il-recess:p24, 090101370022006:e8e93930035f0af8:il-recess:p24, 090101370022007:e8e93930035f0af8:il-recess:p24, 090101370023003:e8e93930035f0af8:il-recess:p24 | indicated by the student’s behavior and situation. Non-exclusionary discipline will be used to the greatest extent possible. Disciplinary measures are a range of options that will not always be applicable in every case. The following is a list of potential disciplinary measures: Lunch (K-8) or Recess (K-5) Restriction | cannot tell: Lunch (K-8) or Recess (K-5) Restriction | conflict: Lunch (K-8) or Recess (K-5) Restriction |
| cc2bly | CA | recess-punishment | 01100176002000:57d998abd3dddd2b:recess-punishment:p20 | Key of Possible Consequences Level 0: Managed by teachers in the classroom (reflection, loss of privilege for the day, parent phone call, etc.) Level 1: Office referral, one or multiple lunch/recess detentions, parent phone call or meeting Level 2: In-School Suspension (ISS) or Alternative Placement (Alt-P) given the severity of the offense, | conflict: Level 1: Office referral, one or multiple lunch/recess detentions, parent phone call or meeting | cannot tell: one or multiple lunch/recess detentions |
| cfvyj3 | IL | il-recess | 480723230262002:be7f3071c559a4a2:il-recess:p37, 480723230262003:be7f3071c559a4a2:il-recess:p37, 480723230262004:be7f3071c559a4a2:il-recess:p37, 480723230262005:be7f3071c559a4a2:il-recess:p37, 480723230262006:be7f3071c559a4a2:il-recess:p37 | Corporal punishment is illegal and will not be used. Corporal punishment means a discipline method in which a person deliberately inflicts pain upon a student in response to the student’s unacceptable behavior or inappropriate language, with an aim to halt the offense, prevent its recurrence, or set an example for others. Lunch/Recess/After School Detention | conflict: Lunch/Recess/After School Detention | cannot tell: Lunch/Recess/After School Detention |
| cmacez | CA | recess-punishment | 01611430141655:8c69e02bafec65d5:recess-punishment:p67, 01611436090187:8c69e02bafec65d5:recess-punishment:p67, 01611436090195:8c69e02bafec65d5:recess-punishment:p67, 01611436090211:8c69e02bafec65d5:recess-punishment:p67, 01611436090252:8c69e02bafec65d5:recess-punishment:p67, 01611436090278:8c69e02bafec65d5:recess-punishment:p67, 01611436090286:8c69e02bafec65d5:recess-punishment:p67, 01611436090302:8c69e02bafec65d5:recess-punishment:p67, 01611436090310:8c69e02bafec65d5:recess-punishment:p67, 01611436090328:8c69e02bafec65d5:recess-punishment:p67, 01611436097729:8c69e02bafec65d5:recess-punishment:p67, 01611436105316:8c69e02bafec65d5:recess-punishment:p67 | consequence is assigned, and a maximum of 20 minutes of restriction per day should be adhered to in all uses. 8. Recess restriction for students with exceptional needs must be implemented consistent with the educational goals and accommodations in their IEP, 504 plan, or individualized Positive Behavior Intervention | conflict: a maximum of 20 minutes of restriction per day should be adhered to in all uses | cannot tell: a maximum of 20 minutes of restriction per day should be adhered to in all uses. |
| cjqek0 | IL | il-recess | 050160740022003:129eba31fe215909:il-recess:p50, 050160740022004:129eba31fe215909:il-recess:p50 | Parent communication - email, phone, note Temporary removal from classroom Lunch/Recess/After-school detention Academic/extracurricular eligibility considerationOffice-directed consequences for Level II Infractions may include, but are not limited to the following: Parent communication - email, phone Lunch/Recess/After-school office- directed detention Academic/extracurricular eligibility considerationOffice-directed consequences for Level III | conflict: Lunch/Recess/After-school detention | cannot tell: Lunch/Recess/After-school detention |
| colvbg | IL | il-recess | 350501500022001:09ab5d35b1fecf45:il-recess:p54 | detainment is held, unless other arrangements have been made between the teacher and parent. DETENTIONS - Detentions are held after school or during lunch periods Monday through Friday. Alternate recess will be put in place for those serving a lunch detention. While serving a detention, each student is expected to work quietly on schoolwork. | cannot tell: Alternate recess will be put in place for those serving a lunch detention. | no conflict: Alternate recess will be put in place for those serving a lunch detention. |
| c2erln | CA | recess-punishment | 37684520128223:252cdda36c92bdfe:recess-punishment:p50 | up Detention No show to Detention (Recess/After School) Detention reassigned plus additional detention assigned Parent/guardian contact Detention reassigned plus additional detention assigned Parent/guardian conference STOP* STOP* Student Support Team Referral/ Behavior Support Plan Tardy to class / Inappropriate location Warning Warning Parent/guardian contact Detention Parent/guardian | conflict: No show to Detention (Recess/After School) | cannot tell: Detention (Recess/After School) |
| cxrt5k | IL | il-recess | 170540920042001:38186d725f89c5ff:il-recess:p44 | Kindergarten - 5th Grade 1st Mistake - Warning (recorded in each respective classroom) 2nd Mistake - Potential of loss of “free time” minutes. Students will receive all required “free play” minutes required daily. 3rd Mistake - Lunch Detention 4th Mistake - Half hour or One Hour Detention immediately after school | cannot tell: Potential of loss of “free time” minutes. Students will receive all required “free play” minutes required daily. | no conflict: Students will receive all required “free play” minutes required daily. |
| cextni | CA | defiance-suspension | 04100416069256:76684dcece3e6295:defiance-suspension:p8, 04100410139493:2cf215dd67322a53:defiance-suspension:p9 | While the program’s main objective is to keep students in school, suspension is sometimes considered for serious incidents or cases involving severe behavior. When a student is exhibiting behavior that is unsafe for them or others, or when their behavior significantly disrupts the learning of other students, suspension may be considered. | cannot tell: when their behavior significantly disrupts the learning of other students, suspension may be considered. | cannot tell: when their behavior significantly disrupts the learning of other students, suspension may be considered |
| cusms8 | CA | defiance-suspension | 37683386040166:7afb391794dd25ca:defiance-suspension:p9 | • All games are played by Silver Gate School rules. Consequences: Hurting of another student or staff member, defiance, or property damage will be reported to the principal and consequences will be determined and may include suspension or expulsion. In these cases, a parent will be | conflict: defiance, or property damage will be reported to the principal and consequences will be determined and may include suspension or expulsion | cannot tell: defiance, or property damage will be reported to the principal and consequences will be determined and may include suspension or expulsion |
| cytq2d | CA | recess-punishment | 06615986057152:17e93a1a99fe2c63:recess-punishment:p17 | lead to a requirement to pay for that damage as part of the consequence. Parent notification Recess restrictions/modifications Administrator/Student conference Counselor/Student conference Counseling (individual or group) Student Study Team (SST) Behavior Plan/Contract Referral to Community/District/School- Based Services Peer Group Buddy Room Modified Day or Schedule | cannot tell: Recess restrictions/modifications | cannot tell: Recess restrictions/modifications |
| ct6pbr | CA | defiance-suspension | 33672070101170:24fe5c4dd0296b9c:defiance-suspension:p41 | √ 3rd Offense: Confiscation of device. Parent/ Guardian contacted to pick up the device. √ Suspension for defiance EC § 48901.5, 48900 (k). 14. SEXUAL HARASSMENT EC § 48900.2 PC 212.5 Grades 4 to 12 Committed acts of sexual harassment: Unwanted sexual advances; sexual favors; sexual | conflict: Suspension for defiance EC § 48901.5, 48900 (k). | no conflict: none |
| ctun66 | CA | recess-punishment | 37683386039283:d754fb4f04350c53:recess-punishment:p32 | ● Conference with child and teacher; ● Brain Break in the room; ● Classroom discipline consequences occur; ● The child may be sent to the “fence” area during recess/lunch playtime for a “time out”. (Fence areas are designated areas on the perimeter of our playground.) Students at the fence may | conflict: The child may be sent to the “fence” area during recess/lunch playtime for a “time out”. | cannot tell: The child may be sent to the “fence” area during recess/lunch playtime for a “time out”. |
| c4zcfl | CA | recess-punishment | 51714236053318:866335e4950f04e0:recess-punishment:p7 | High expectations for student behavior, effective classroom management, and parent/guardian involvement can minimize student misconduct. A continually disruptive student may be assigned to alternative programs or removed from school. Students on interdistrict agreements may have their agreements revoked. Also, if a child is involved in a fight or is causing ongoing disruption, the parent(s)/guardian(s) may be required to spend one full day at school with the child. A teacher may also direct a student’s recess time when he or she believes that this action is the most effective way to bring about improved behavior, subject to the following conditions: | conflict: A teacher may also direct a student’s recess time when he or she believes that this action is the most effective way to bring about improved behavior | cannot tell: A teacher may also direct a student’s recess time when he or she believes that this action is the most effective way to bring about improved behavior, subject to the following conditions: |
| cuovy7 | IL | il-recess | 34049900025201C:13399a0250367603:il-recess:p19 | A 5-8 student will be placed on Academic Warning Status when they fail 2 or more subjects during any trimester. Once on academic warning, teams will work in cooperation with the student and parents/guardians to implement an appropriate intervention plan to help insure future academic success. Students on academic warning will stay in for academic recess. In | cannot tell: Students on academic warning will stay in for academic recess. | no conflict: Students on academic warning will stay in for academic recess. |
| cxgilv | CA | defiance-suspension | 10767781030774:f086b6d4bdb43bc5:defiance-suspension:p27 | School *Depending on the severity of infraction, student may immediately move to 2nd Step. 2nd Step- 1-5 Days Home Suspension, Possible Recommendation for Alternative Placement Defiance/Disrespectful 1st Step-(Tier I) - 1-2 Days O.U.C. Intervention Agreement 2nd Step-(Tier II) 1-5 Days O.U.C, Intervention Agreement 3rd Step-(Tier III) 1-5 Days O.U.C, Counseling, Restitution | cannot tell: Defiance/Disrespectful 1st Step-(Tier I) - 1-2 Days O.U.C. | conflict: Defiance/Disrespectful 1st Step-(Tier I) - 1-2 Days O.U.C. Intervention Agreement 2nd Step-(Tier II) 1-5 Days O.U.C, Intervention Agreement 3rd Step-(Tier III) 1-5 Days O.U.C, Counseling, Restitution |
| cm42ju | CA | recess-punishment | 37682960102822:86ad951cf54ef34e:recess-punishment:p19 | will occur - depending on the severity of the infraction. ● Loss of device for day ● Call home ● Letter of Apology and/or Recess Reflection ● Visit to the principal’s office ● Suspend from school ( multiple infractions or if used to threaten or hurt someone) | conflict: Letter of Apology and/or Recess Reflection | no conflict: none |
| c7r6wz | CA | defiance-suspension | 19647330111518:4d27e8256ab0e292:defiance-suspension:p94 | ● Restorative conference ● Parent conference ● Saturday School ● In School Suspension ● Out of School Suspension, when warranted by the severity of the behavior or repeated acts of defiance Repeated refusal to follow the Yondr policy will be addressed as both a technology violation and an act of defiance | conflict: Out of School Suspension, when warranted by the severity of the behavior or repeated acts of defiance | no conflict: none |
| c0mj5z | CA | recess-punishment | 07617136003792:0d385873307e3c86:recess-punishment:p10 | occurs, there is intent to repeatedly harm, dominate, exclude, or otherwise cause the victim distress. Depending on the severity and frequency of incidents, consequences may include but are not limited to the following: warning, verbal or written apology, parent contact by student, teacher, and/or principal, restriction from playground at recess or at lunch, restricted participation in special | conflict: restriction from playground at recess or at lunch | cannot tell: restriction from playground at recess or at lunch |
| c2n6c6 | IL | il-recess | 470522200022001:b7f454d0e3beb8aa:il-recess:p12 | parent/guardian that fully explains the reason(s) for the absence, UNLESS the office has received prior notification. Students will have the amount of days out due to illness to complete their missing work. They may have to stay in for recess to make up quizzes, tests, and additional assignmetns. | no conflict: They may have to stay in for recess to make up quizzes, tests, and additional assignmetns. | conflict: They may have to stay in for recess to make up quizzes, tests, and additional assignmetns. |
| c173mv | IL | il-recess | 050160570022002:c4f3933165c99973:il-recess:p75, 050160570022005:c4f3933165c99973:il-recess:p75, 050160570022008:c4f3933165c99973:il-recess:p75, 050160570022002:c4f3933165c99973:il-recess:p76, 050160570022005:c4f3933165c99973:il-recess:p76, 050160570022008:c4f3933165c99973:il-recess:p76 | cause of behavior, and strategy to prevent recurrence ● Detention – lunch, recess (6-8 only), before school, after school, or Saturday ● Restitution/Community Service (With-in school) ● Alternate Assignment ● Loss of the use of technology equipment ● Removal from activity, assembly, event, etc Responsible Use | no conflict: recess (6-8 only) | no conflict: Detention – lunch, recess (6-8 only) |
| ceigao | IL | il-recess | 15016299025229C:b6cd41e3695c15d1:il-recess:p28, 15016299025229C:b6cd41e3695c15d1:il-recess:p29 | 3. Loss of Privilege: Privileges are opportunities to learn to be reliable, to take responsibility for following the rules when acting autonomously. If you are not responsible, you lose a privilege. Loss of privilege does not include removal from academic learning or recess except for situations where this is a logical consequence. | conflict: Loss of privilege does not include removal from academic learning or recess except for situations where this is a logical consequence. | cannot tell: except for situations where this is a logical consequence. |
| c10v8v | CA | defiance-suspension | 19647336120471:cbe1b917d87cf539:defiance-suspension:p37, 19647336120471:00b02ba029204e46:defiance-suspension:p35, 19647336120471:a3e64867e8684819:defiance-suspension:p30 | students from harassing, intimidating, and bullying others. When students make choices that disrupt the learning environment or pose a danger to themselves or others, PUENTE utilizes a progressive disciplinary plan that is cumulative in nature. Behaviors such as fighting, severe disruptions in the classroom, threats, and possession of illegal substances or weapons may result in suspension or | conflict: Behaviors such as fighting, severe disruptions in the classroom, threats, and possession of illegal substances or weapons may result in suspension | no conflict: none |


"Missed" counts rows the engine did not call clear where the readers found a conflict. Across the 391 other rows,
both readers say conflict on 29 (CA defiance 6, CA recess 18, IL 5). Those are passages the site shows as possible
(18 of the 29) or does not show at all (11).

**Logic check version 1, the BOTH rule and logic version 2** are not in the table yet:
`bench/census/live/logic-v1.jsonl` and `logic-v2.jsonl` (the lead's census run) are not on next. When they are,
`score` adds their rows by itself.

## Minnesota and Oklahoma (draft states, not on the site)

The guides (`bench/census/mn/GUIDE.md`, `bench/census/ok/GUIDE.md`) went on next before any label. The official law
words were read on Nov 29, 2026: Minnesota Statutes § 121A.611 from the Revisor, and Oklahoma SB 1481 as enrolled
(approved Apr 22, 2026; it covers school year 2026-27 onward). Each state had two readers:
- reader one: 3 fresh Claude sub-agents;
- reader two: Codex Tab 5.

Today's decision comes from `$DATA_DIR/states/<mn|ok>/findings.jsonl`, matched by handbook link and page. Every row's
handbook is one the engine read. Both states' cards are drafts, so none of these findings is published.

| | Clear findings (draft) | Both readers say conflict | Rows the engine missed (both readers: conflict) | Readers agree | Kappa |
|---|---:|---:|---:|---:|---:|
| Minnesota (52 rows) | 17 (13 rows) | 14 (10 rows) | 0 of 39 | 94.2% | 0.85 |
| Oklahoma (28 rows) | 11 (7 rows) | 6 (5 rows) | 0 of 21 | 89.3% | 0.74 |

### Minnesota (Minn. Stat. § 121A.611)

Readers agree on 49 of 52 rows (94.2%), Cohen's kappa 0.85.
Clear findings (today's decision; draft states are not published): 17; both readers say conflict on 14.

#### By engine kind

| State | Rule | Engine | Rows | Findings | Both readers: conflict | One reader | Neither | Any "cannot tell" | Agree | Kappa |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| MN | mn-recess | clear | 13 | 17 | 10 | 2 | 1 | 3 | 0.77 | 0.17 |
| MN | mn-recess | none | 39 | 0 | 0 | 0 | 39 | 0 | 1.00 | 1.00 |

#### Four ways of deciding

| Way of deciding | State | Rule | Rows run | Clear calls | Published findings in them | Both readers: conflict | One reader | Neither | Any "cannot tell" | Missed (both readers: conflict) | Missed (one reader) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's decision | MN | mn-recess | 52 | 13 | 17 | 10 | 2 | 1 | 3 | 0 | 0 |

#### Clear rows without "conflict" from both readers (3 rows, 3 findings)

| Row | State | Rule | Findings | Passage | Reader one (Claude) | Reader two (Codex) |
|---|---|---|---|---|---|---|
| 24724829d7af | MN | mn-recess | 06000100100000:93df97531eeb91be:mn-recess:p28 | The student has had 4 or more before-school, recess, or after-school detentions. | cannot tell: The student has had 4 or more before-school, recess, or after-school detentions. | no conflict: The student has had 4 or more before-school, recess, or after-school detentions. |
| 5987e91f6370 | MN | mn-recess | 02790168200000:c50a3ad567ada1a8:mn-recess:p12 | Consequence for referral results in student being unable to participate in some type of privilege. Also known as recess detention. | conflict: Consequence for referral results in student being unable to participate in some type of privilege. Also known as recess detention. | cannot tell: Consequence for referral results in student being unable to participate in some type of privilege. Also known as recess detention. |
| 02fc15ba1d8c | MN | mn-recess | 41370701000000:a95bad04b05a37cf:mn-recess:p27 | Loss of 1+ recesses ● 1+ Lunch detentions ● Restitution ● Mandatory: o Office visit o Home contact o Parent conference | conflict: Loss of 1+ recesses | cannot tell: Loss of 1+ recesses |

### Oklahoma (70 O.S. § 11-103.9(D), SB 1481)

Readers agree on 25 of 28 rows (89.3%), Cohen's kappa 0.74.
Clear findings (today's decision; draft states are not published): 11; both readers say conflict on 6.

#### By engine kind

| State | Rule | Engine | Rows | Findings | Both readers: conflict | One reader | Neither | Any "cannot tell" | Agree | Kappa |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| OK | ok-recess | clear | 7 | 11 | 5 | 2 | 0 | 2 | 0.71 | -0.17 |
| OK | ok-recess | none | 21 | 0 | 0 | 0 | 21 | 1 | 0.95 | 0.00 |

#### Four ways of deciding

| Way of deciding | State | Rule | Rows run | Clear calls | Published findings in them | Both readers: conflict | One reader | Neither | Any "cannot tell" | Missed (both readers: conflict) | Missed (one reader) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's decision | OK | ok-recess | 28 | 7 | 11 | 5 | 2 | 0 | 2 | 0 | 0 |

#### Clear rows without "conflict" from both readers (2 rows, 5 findings)

| Row | State | Rule | Findings | Passage | Reader one (Claude) | Reader two (Codex) |
|---|---|---|---|---|---|---|
| 9cbaa80945d0 | OK | ok-recess | 58-I023:120:ae75279e703642a6:ok-recess:p16, 58-I023:130:ae75279e703642a6:ok-recess:p16, 58-I023:135:ae75279e703642a6:ok-recess:p16, 58-I023:140:ae75279e703642a6:ok-recess:p16 | Loss of special classes, or activities. REMOVE , or recess (all or part) | cannot tell: REMOVE , or recess (all or part) | conflict: REMOVE , or recess (all or part) |
| 39fb34f82181 | OK | ok-recess | 44-I001:105:d6d88efc3dd4c572:ok-recess:p11 | Consequences for Level I behavior may include: (not in sequential order) Warning Alternate recess activity | conflict: Alternate recess activity | cannot tell: Alternate recess activity |

