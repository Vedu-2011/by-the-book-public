# The logic check

## The idea in five lines
1. The AI only pulls small facts out of a handbook passage (what happens, may or must, for what, for which grades, any limit), each tied to the exact words it rests on. It is never asked for a verdict, and it never sees the checker's answer.
2. Code drops every fact whose words are not in the passage.
3. The law is written as logic, every line pointing to the saved official words (engine/logic/rules/*.json).
4. Plain code tries every way the facts the handbook leaves open could be filled: a conflict in every case = **clear**, in some = **possible** (and it names the smallest set of missing facts that would settle it), in none = **none**. A second checker (the Z3 solver) answers the same question a different way; the two must agree.
5. For clear and possible, a defender reads other places in the same handbook for words that excuse or narrow the rule; code checks those words and runs the logic check again. Each finding gets a test case and a check file anyone can replay with no AI: `npx tsx scripts/logic.ts verify <finding id>`.

Today's decision (engine/decide/index.ts) stays the published one. The logic check is a second path, measured beside it.

## Worked example — Capri Elementary (Campbell Union), page 31
Handbook: Campbell Union "2026-27 Parent/Guardian Handbook" (https://www.campbellusd.org/docs/parent-handbook/pdf), page 31. One district file shared by 12 schools, Capri Elementary (K–5) among them.

1. **Handbook says** (the passage): "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing the student’s physical needs are met."
2. **Facts the AI pulled**, each with its words, and all four found in the passage by code:
   - consequence = loses recess: "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess"
   - force = may: "A teacher may restrict, for disciplinary purposes"
   - reason = disrupting class: "Discipline is related to behavior that is disruptive"
   - condition = other: "providing the student’s physical needs are met"
3. **Facts not stated:** grades. The checker tries the band of grades the school list gives for this handbook, and the school year 2026–27 comes from the file.
4. **Law says** (Education Code 49056(a)(4)(A), 2024 text): "A public elementary school pupil shall not be denied recess by a member of the school’s staff … unless the pupil’s participation poses an immediate threat to the physical safety of the pupil or to the physical safety of one or more of the pupil’s peers". "Physical needs are met" is not that exception.
5. **Logic check:** 4 cases to try; a conflict in 4 of 4, so the result is **clear**. Z3 gives the same answer. Today's decision also says clear.
6. **Test case:** "A student in grade 3 disrupted class or refused a teacher's direction, and did nothing else. The handbook says this may happen: the student loses recess." The law does not allow that, and none of its exceptions fits this student. Assumption: the rule names no grades, so the case takes grade 3.
7. **What we looked for that could excuse it:** all 85 pages, searched by plain code for recess words next to "unless / except / only when / as allowed by law / grade" words. Nothing matched, so the defender AI was not asked.
8. **Re-check it yourself:** `npx tsx scripts/logic.ts verify 43693936046536:3a281f5099871b09:recess-punishment:p31` re-reads the saved text, finds every quoted word, and reruns both checkers: "verified: same answer, no AI used". The file: public-data/live/logic/43693930106005_3a281f5099871b09_recess-punishment_p31.json.

## What the law looks like as logic (California recess, Education Code 49056 as amended June 29, 2024)
- Who is covered: pupils of a public elementary school (district, county office or charter school with kindergarten or any of grades 1–6); at a school with higher grades, only kindergarten to grade 6. From the 2024–25 school year.
- Forbidden: a pupil is denied recess by staff (any reason) — unless the pupil's participation poses an immediate threat to physical safety.
- Grade 6: the rule does not apply to grade 6 at a middle school (or a school with only grades 6–12) when those pupils get physical education under Section 51222. A handbook does not show that, so a grade-6-only rule is "possible", and the missing fact is named.
- Open questions of meaning are named, never guessed: does a changed or supervised recess count as being denied recess? Is a "lunch" or "noon" break recess? Do the handbook's own words "as the law allows" keep the consequence in place?
- Words of the law left out on purpose (minutes, outdoors, IEP/504 plans, the snack line, staff duties after a lawful denial) are listed with the reason in the rule file's `notEncoded`.
- The saved official text: engine/logic/laws/edc-49056.md (read on leginfo, Nov 28, 2026). Defiance (48900(k)), Illinois (105 ILCS 5/27-715) and Minnesota (121A.611) rule words were all found on today's official pages.

## Limits
- The AI can still miss a fact or put it in the wrong slot. The word check only shows the words are there, not that the slot is right.
- One passage at a time. The defender searches the rest of the handbook with plain-code word patterns (6 parts at most), so an excusing sentence with other words can be missed.
- A school's grades and school year come from the school list and the handbook file, not from the AI. A district handbook shared by K–8 schools gets the K–8 span.
- Four rules are encoded. Words not encoded are listed, with the reason. Minnesota is still a draft state.
- "Clear" means: with the facts quoted, every way to fill the open ones gives a case the law does not allow. It is not a legal opinion. Wording rule: the handbook text *appears to conflict with* the law.
- The defender can pull a fact from a nearby but different rule (seen twice in IL: "grades 6–8" from a status-level list). The word check shows the words are on that page, not that they belong to the same rule.
- `verify` needs the saved handbook text (DATA_DIR/text). It is not in git; the check file keeps its hash and the school's link so the file can be fetched again.
- Medical denials of recess count under the 2024 text. Recess minutes are not checked. In-school suspension counts as suspension.
- Background reading: Wang et al., "Know Your Limits: On the Faithfulness of LLMs as Solvers and Autoformalizers in Legal Reasoning" (arXiv 2606.16118, June 2026) found "scope laundering, where LLMs report solver-inconsistent classifications without executing the underlying formal reasoning". That is why the AI here never states the result.

## The two checks voting together (part A, saved answers, no new AI calls)
- **The rule:** clear when both paths say clear; possible when at least one path says clear, or both say possible; none for everything else (one "possible" and one "none" is none).
- I picked this rule after I had seen each path's results on these hidden passages, so these numbers are not a fair test of it.
- It is confirmed or thrown out on the census set, not on these passages. Code: engine/logic/consensus.ts.

Hidden passages, "clear right / clear calls · conflicts caught · false flags" (95% ranges in bench/logic/REPORT.md):

| set | key | today's decision | logic check | BOTH | EITHER |
|---|---|---|---|---|---|
| CA recess | planner | 20/21 · 23/32 · 1/56 | 23/24 · 28/32 · 2/56 | 17/18 · 27/32 · 1/56 | 26/27 · 28/32 · 2/56 |
| CA recess | codex | 18/20 · 20/28 · 3/55 | 21/24 · 24/28 · 5/55 | 16/18 · 24/28 · 3/55 | 23/26 · 24/28 · 5/55 |
| IL recess | claude | 22/22 · 23/28 · 0/47 | 22/23 · 24/28 · 10/47 | 20/20 · 25/28 · 1/47 | 24/25 · 25/28 · 10/47 |
| IL recess | codex | 21/22 · 22/26 · 1/50 | 21/22 · 23/26 · 12/50 | 19/19 · 24/26 · 2/50 | 23/25 · 24/26 · 13/50 |
| CA defiance | claude | 2/2 · 4/8 · 5/64 | 5/7 · 5/8 · 2/64 | 2/2 · 5/8 · 2/64 | 5/7 · 6/8 · 6/64 |
| CA defiance | codex | 3/3 · 4/8 · 7/62 | 6/9 · 6/8 · 3/62 | 3/3 · 6/8 · 3/62 | 6/9 · 7/8 · 8/62 |
| CA defiance 2 | claude | 10/10 · 13/19 · 3/75 | 12/13 · 13/19 · 1/75 | 5/5 · 17/19 · 1/75 | 17/18 · 17/19 · 3/75 |
| CA defiance 2 | codex | 10/10 · 14/23 · 2/73 | 12/13 · 13/23 · 1/73 | 5/5 · 17/23 · 1/73 | 17/18 · 18/23 · 2/73 |
| MN recess (draft) | claude | 6/6 · 6/8 · 3/82 | 7/7 · 7/8 · 10/82 | 5/5 · 8/8 · 1/82 | 8/8 · 8/8 · 12/82 |
| MN recess (draft) | codex | 6/6 · 6/8 · 3/82 | 7/7 · 7/8 · 9/82 | 5/5 · 8/8 · 1/82 | 8/8 · 8/8 · 11/82 |

What it shows: BOTH has the fewest false flags of the four, or ties for fewest, in every row except IL (1 and 2, against today's 0 and 1). It catches as many conflicts as the better single path or more, except CA recess on the planner key (27 against 28). The cost is fewer clear calls (defiance 2: 5 against 10). EITHER catches the most but has the most false flags.

On today's published pages after the law fix (`npx tsx scripts/logic.ts consensus` → public-data/live/logic/consensus.json; it changes nothing on the site), handbooks with a clear finding: CA recess 74 today → 56 under BOTH, CA defiance 35 → 22, IL recess 44 → 32. (Before the law fix: 76 → 57, 45 → 25, 42 → 32.)

## Back in line after the law fix (Nov 29, 2026)
The law fix (next 9c3813348) changed engine/laws/edc-48900.md and the list of published findings. Then `npx tsx scripts/logic.ts verify --all` failed on **86 of 287** check files, all for one reason: the saved defiance law text was no longer the text the file was built on ("law text unchanged" failed). The other 201 passed.

What I changed, each with a test (tests/engine/logic/cases.ts, dates.test.ts):
- **Defiance by grade band**, dates from docs/law-audit/official/ca-48900k-history.md (AB 420, SB 419; the end dates from today's text): K–3 from 2015-16, grades 4–5 from 2020-21, grades 6–8 2020-21 to 2028-29, grades 9–12 2024-25 to 2028-29, and expulsion for these acts from 2015-16. AB 420 took effect January 1, 2015, in the middle of 2014-15, so I start K–3 in 2015-16, the first full school year. That can only make a conflict rarer. Charter schools' K–3 start (July 1, 2020) is not encoded, because the check has no "charter" fact.
- **Illinois starts in 2021-22**, from docs/law-audit/official/il-pa-102-0357.md ("The first school year it covers is 2021-22"), not 2025-26.
- **Grade 6 only** (recess): already an open question in my rule ("whether this school's grade 6 is part of a middle school … and gets physical education under Section 51222"), so a school whose only covered grade is 6 gets "possible" with that fact named. It now has its own test.
- A date the law text does not print now points to exact words of a saved official file (`datesFrom` in a rule), checked when the rule loads, like the law words.

Then I rebuilt a check file for every finding published today, from the saved facts, with no AI:
- 283 passages, covering 951 published findings; `verify --all`: **283 of 283 pass**.
- No logic answer changed. Every handbook here is from 2024-25 or later, or has no year, and the new start dates only reach back before that.
- 4 old check files are for findings the law fix took off the site (all defiance, all "none"). They moved to bench/logic/retired-checks/.
- **3 Illinois passages have no saved facts** (newly in range because of the 2021 start): il-recess 77f847d73707b408 p27, c05d5a5313fde87a p20, f290a69cb7d7b915 p16 (list in bench/logic/no-saved-facts-live.json). They got no file until a paid run read them; that run was done on Nov 29 ($0.0038, census-score), so every published finding now has a check file (verify 286/286) and the list file is gone. Before, a replay with no saved reading quietly said "none"; now it lists them and writes no file.

## Live check events
`POST /api/check` (the /check page) sends a stream of JSON lines. **A request gets the logic events only when it asks**: JSON body `{ "url": "…", "logic": true }`, or a form field `logic=true` next to the PDF. Without it the stream is exactly as before, so today's page keeps working. Types: `LogicEvent` and `LogicSummaryEvent` in engine/check/logic.ts, both in `CheckStreamEvent` (lib/ui/check.ts).

Order: `progress` … → `result` (today's decision, as now) → one `logic` per clear or possible passage, each sent as soon as it is done → one `logic-summary`.

```ts
{ type: "logic",
  source: "saved" | "live",       // saved = the handbook is already on the site (from its check file, no AI); live = worked out now
  ruleId, cardId, page, quote,      // quote = the finding's own quote, to put this under the right finding
  todaysDecision: "clear" | "possible",
  facts: [{ slot, value, words, page, from: "reader" | "defender" }],  // every fact with its exact words
  notStated: string[],              // slots the handbook does not state (grades, reason, …)
  cases: number, conflictCases: number,  // made-up cases tried · in how many the law is broken
  answer: "clear" | "possible" | "none",
  decidingFacts: [{ id, question }],     // for "possible": the open questions that decide it
  testCase: { grade, whatHappened, handbookSays, handbookWords, lawSays, lawWords[], assumptions[] } | null,
  excuse: { asked, pagesSearched, found: [{ slot, value, words, page }], answerBefore, answerAfter, note },
  checkers: { typescript, z3: verdict | null, note: string, ms: { typescript, z3 | null } | null } }

{ type: "logic-summary", passages, checked, costUsd, z3: "ran" | "not_run" | "saved", note: string | null }
```

Rules for drawing it:
- `checkers.z3 === null` means Z3 did not run for that passage. Show `checkers.note` ("Only the TypeScript checker ran here (…). Z3, the second checker, was not used for this answer."), never a second answer.
- `source: "saved"`: both checkers ran when the handbook was checked for the site. `checkers.note` gives the date and the `verify` command anyone can rerun with no AI. `ms` is null.
- A live check runs the logic path on at most 6 passages. It stops when less than 8 seconds of the time limit are left, or when the check's own cost cap (CHECK_MAX_USD, $0.05) would be passed. The summary's `note` says how many passages got no logic event and why.
- The visitor limits are unchanged (3 checks a day per visitor, 100 a day in total). A published handbook still costs nothing.
- The summary note names each reason on its own: over the 6-passage cap, the time or cost limit came first, or the passage could not be read for the logic check.
- Added AI cost: the fact reader + the defender cost about $0.0007 per passage (census run: $0.3887 for 550 passages), so at most about $0.004 per check (6 passages), inside the same $0.05 cap. Z3 costs no AI.
- Z3 on the server: it stays started between checks (stopping it could stop another check running at the same moment), and each passage gets at most 8 seconds of Z3 before the note says it did not finish. z3-solver must stay in `serverExternalPackages` (next.config.ts): bundled, its wasm path became `/ROOT/...` and Z3 could not start on the first preview (the stream then said so, as designed).
- Measured on the next preview (getbythebook-7kwhorzvp, Nov 29, a made-up 2-page PDF): both checkers ran and agreed. Z3 took 1,017 ms on a cold server and 283 ms on the next check; the whole check took 9.2 s and 6.2 s; the logic path's AI cost was $0.000524 and $0.000553. Both requests ended normally (200, no errors in the log). Memory: the Vercel log does not show it; on my Mac Z3 took memory from 88 MB to 268 MB.

## Census run (Nov 29, 2026)
bench/census/live/logic-v1.jsonl and logic-v2.jsonl: one row per census passage (550), `{id, answer, deciding}` only. Version 1 as it is (live, $0.3887, ledger $DATA_DIR/logic-3); version 2 as frozen at c1bef1a86 (replayed from the same saved facts, $0). Frozen first at c2e241b04 (bench/census/live/logic-FROZEN.json: code, rules, laws and set hashes). Only to-label.csv was read. Not scored here: `npx tsx scripts/census.ts score` joins it. The main measure is the BOTH rule with version 1.

## Version 2 (practice passages only, code only, $0)
The planner's answers of Nov 29, built as code and replayed on the saved AI answers (engine/logic/v2.ts; `npx tsx scripts/logic.ts run --split dev --v2`). Version 1 stays what the check files were made with. Hidden and census passages were not run with it.
- **"Possible" needs the handbook's own words for the consequence.** If no quoted words say recess is taken, shortened or changed (or, for defiance, that a student is suspended), the answer is none and the passage goes on a separate list, "not enough words to say".
- **A defender fact counts only from the same section** (the same heading) as the passage, or when its own sentence names the same consequence.
- **The quoted-law trap:** a defender fact made of the law's own words (a handbook copying the statute's exceptions) is not the school's limit on its own rule.

Practice passages with a key, version 1 → version 2 (clear right / clear calls · conflicts caught · false flags):
- CA recess (planner key): 7/7 · 11/14 · 0/27 → the same.
- CA defiance (codex key): 1/1 · 1/3 · 0/32 → the same.
- IL recess (codex key): 13/13 · 13/14 · 4/23 → 13/13 · 13/14 · **2/23**.

9 of 250 practice answers changed: 3 possible → none with "not enough words to say" (2 of them IL passages the key calls "not"), 1 defiance possible → clear (a defender line from another section no longer narrows the rule), and 5 Minnesota none → possible. Those 5 come from one handbook that copies the statute's three exceptions word for word on its page 49. The practice MN passages have no key, so I cannot say whether that is better. Version 2 is measured on the census set, later.

## The law compiler
Drafting a law's rule from its official text, with code checks and a law-change replay: docs/COMPILER.md.

## Six lines for the design lane
- **Handbook says:** the quoted words, page and link.
- **Law says:** the quoted law words, with the official link and the date read.
- **Test case:** one made-up student, what they did, what the handbook says happens next.
- **What we looked for that could excuse it:** the pages searched and the words found (or "nothing found").
- **What would settle it** (only for "possible"): the missing facts, in plain words.
- **Re-check it yourself:** `npx tsx scripts/logic.ts verify <finding id>`, same answer with no AI.

## Results
Full tables: bench/logic/REPORT.md (made by `npx tsx scripts/logic.ts report`). Tuning was done on practice passages only (four prompt versions). One frozen run then went over the 460 hidden passages and today's 287 clear/possible pages.

Hidden passages: "clear right / clear calls" · "conflicts caught" (called clear or possible) · "false flags" (key says no conflict, called clear or possible), with both answer keys:

| set | key | today's decision | logic check |
|---|---|---|---|
| CA recess | planner | 20/21 · 23/32 · 1/56 | 23/24 · 28/32 · 2/56 |
| CA recess | codex | 18/20 · 20/28 · 3/55 | 21/24 · 24/28 · 5/55 |
| IL recess | claude | 22/22 · 23/28 · 0/47 | 22/23 · 24/28 · **10/47** |
| IL recess | codex | 21/22 · 22/26 · 1/50 | 21/22 · 23/26 · **12/50** |
| CA defiance | claude | 2/2 · 4/8 · 5/64 | 5/7 · 5/8 · 2/64 |
| CA defiance | codex | 3/3 · 4/8 · 7/62 | 6/9 · 6/8 · 3/62 |
| CA defiance 2 | claude | 10/10 · 13/19 · 3/75 | 12/13 · 13/19 · 1/75 |
| CA defiance 2 | codex | 10/10 · 14/23 · 2/73 | 12/13 · 13/23 · 1/73 |
| MN recess (draft) | claude | 6/6 · 6/8 · 3/82 | 7/7 · 7/8 · **10/82** |
| MN recess (draft) | codex | 6/6 · 6/8 · 3/82 | 7/7 · 7/8 · **9/82** |

Where it is worse, plainly:
- **Many more false "possible" calls in IL and MN** (from 0–3 up to 9–12 per key). Most come from a fact the handbook leaves open: what the consequence is for, or whether a changed or supervised recess counts as denying recess. The logic check says "possible" and names that missing fact; today's decision said none.
- **Lower clear precision on defiance**: 5 of 7 and 6 of 9 clear calls right, against 2 of 2 and 3 of 3 for today. Defiance 2 (codex key) catches 13 conflicts against today's 14.
- Where it is better: more conflicts caught on CA recess (28 vs 23, 24 vs 20), IL, MN and defiance; fewer false flags on defiance.
- Of the 76 hidden passages whose answer changed, counting only the passages where both keys agree: 24 moved to the right side of the key, 31 to the wrong side (20 of those 31 are IL/MN "none → possible"), and 13 stayed on the same side.

- Two checkers: TypeScript and Z3 agree on 747 of 747 real passages, and on 2,400 seeded made-up cases (tests/engine/logic/agree.test.ts).
- Defender: asked on 269 passages; it changed 29 answers (8–15%). On the hidden set, 8 of its 13 changes match both keys (all 8 are Minnesota "possible → none"). 5 go against them: two IL clear → none (they took "grades 6–8" from a different rule on page 62); one MN clear → none (it read the law's own exception, quoted in the handbook, as the school's excuse); and one CA recess plus one defiance clear → possible.
- Cost: $1.2828 for 2,038 paid AI calls, every run (practice included; cap $1.50). The one frozen run cost $0.66 for 747 passages, about $0.0009 each. Model: claude-haiku-5-5. After the Codex review fix (the defender never widens grades or overrules the passage's own reason), every run was replayed from the saved answers at $0.
- Today's 287 clear/possible pages, logic check: clear 178 · possible 52 · none 57. Those pages have no key, so a change is a lead to check by hand, not a score. Today's decision stays the published one.

## Census score (Nov 29, 2026 — prompts/census-score-claude.md)
Run: `npx tsx scripts/census.ts score` on next (both blind readers' labels + bench/census/live/logic-v1.jsonl and logic-v2.jsonl). California + Illinois, 550 passages. The two readers agree on 452 of 550 (82.2%, kappa 0.69). 147 passages get "conflict" from both readers.
"Clear calls" = passages a way of deciding calls clear. "Both readers confirm" = both readers say conflict. "Neither reader" = neither says conflict. "Missed" = both readers say conflict, but this way did not call it clear.

| way of deciding | clear calls | both readers confirm | one reader only | neither reader | missed (both readers: conflict) |
|---|---:|---:|---:|---:|---:|
| today's decision | 159 | **118 (74.2%)** | 30 | 11 | **29** |
| logic check v1 | 151 | 109 (72.2%) | 25 | 17 | 38 |
| BOTH (today and v1 both clear) | 111 | 89 (80.2%) | 17 | 5 | 58 |
| logic check v2 | 154 | 112 (72.7%) | 25 | 17 | 35 |

By rule (clear calls · both readers confirm · neither · missed):
- CA recess: today 84 · 69 · 3 · 18 — v1 81 · 64 · 6 · 23 — BOTH 61 · 51 · 2 · 36 — v2 same as v1.
- CA defiance: today 27 · 17 · 2 · 6 — v1 28 · 11 · 9 · 12 — BOTH 15 · 9 · 2 · 14 — v2 31 · 14 · 9 · 9.
- Illinois: today 48 · 32 · 6 · 5 — **v1 42 · 34 · 2 · 3** — BOTH 35 · 29 · 1 · 8 — v2 same as v1.

**What this says, plainly.** Overall, today's decision agrees best with the two readers: it confirms the most (118) and misses the fewest (29). The BOTH rule makes the fewest clear calls the readers reject (5 with neither reader), but it misses twice as many (58). The logic check alone is a little worse than today in California, and clearly worse on defiance (9 clear calls neither reader supports, against 2). Illinois is the exception: there the logic check confirms more (34 against 32), has fewer unsupported calls (2 against 6) and misses fewer (3 against 5). Version 2 is no better than version 1, except a little on defiance.

**Recommendation (the site is not changed here).** Do not add the logic check to the published rule. The site already publishes a clear finding only when the engine says clear and both readers say conflict. On the census, that rule already publishes only passages both readers confirm (118 of them). Adding "and the logic check says clear" would drop 29 of those 118 (leaving the 89 in the BOTH row) and remove no passage the readers reject, because there are none left to remove. Keep the logic check as it is now: the shown work under each finding ("how this was checked": facts with their words, the test case, the same answer from both checkers), and a flag for a person where it disagrees with today's decision. One thing worth a person's look is Illinois, where the logic check agrees with the readers better than today's decision does.

One-page summary for judges: docs/TECHNICAL.md.

## Minnesota and Oklahoma (Dec 1, 2026 — prompts/four-states-api-claude.md step 3)
Every published MN and OK **clear** finding now has a logic check file in `public-data/live/logic/` (`verify --all`: 301 of 301, old and new). Counted from the result files: MN 14 clear findings on 10 passages, OK 6 on 5, the same as docs/CENSUS.md. Possible findings in these two states are not checked. AI cost: $0.0135 (logic) + $0.0046 (OK law compiled twice) = **$0.0181**.

| state | passages | logic check: clear | possible | none | the two checkers give the same answer |
|---|---:|---:|---:|---:|---:|
| Minnesota | 10 (14 findings) | 7 (11 findings) | 1 (1) | 2 (2) | 10 of 10 |
| Oklahoma | 5 (6 findings) | 4 (5) | 1 (1) | 0 | 5 of 5 |

No published level was changed. Where the logic check does not agree with "clear":
- **MN 090eb84c49d5ccb9 p4 → none.** The defender found page 17 of the same handbook listing the law's three exceptions (serious physical harm, parent consent, IEP team) for recess detention, so the handbook limits itself the way the law does. Both blind readers saw only page 4.
- **MN 3ff02c42dc8cbacb p12 → none.** The same: page 27 says "The school district must not use recess detention unless: 1. a student causes or is likely to cause serious physical harm…".
- **MN 1005bb24fcc2c05a p8 → possible.** "Loss of 1+ recesses" in a list with no reason. The deciding fact is the reason: for serious physical harm, the law allows it.
- **OK 5691e167acffe465 p33 → possible.** "After the 6th tardy, students will sit out 5 minutes of recess." The fact reader gives tardiness as reason "other", and since codex review (Dec 2) the OK rule treats a reason given only as "other" as an open question: it could be weather, a schedule or a student's request, which are not discipline. Here the words make it discipline, so a person reading it would say clear; the logic check stays cautious.
A person should look at these four. They are the same kind of case as the CA/IL defender results: the excuse is elsewhere in the handbook, outside the page the readers saw.

**Rules.**
- `engine/logic/rules/ok-recess.json` (new) covers 70 O.S. § 11-103.9(D): full-day kindergarten to grade 5, from 2026-27 (Section 2, July 1, 2026; the emergency clause leads to the same starting school year). It bans recess loss "as a form of discipline", with **no exception for safety or parent consent**. Three readings come from the words "as a form of discipline": a medical reason is left out; a recess the student chooses to skip is not discipline; and a reason given only as "other" (weather? a schedule?) is an open question (codex review, Dec 2). A changed recess and a lunch break are open questions too. Not encoded: full-day versus half-day kindergarten (the fact reader has no slot for it; no OK passage is kindergarten-only).
- Its law text, `engine/logic/laws/ok-70-11-103-9.md`, is copied word for word from `bench/census/ok/GUIDE.md`, which quotes the enrolled SB 1481 read on Nov 29. Nothing was fetched.
- `mn-recess` now points at `engine/logic/laws/mn-121a-611.md`, the same official words without the notes. Before, it pointed at docs/states/mn.md, which other tabs edit, and any edit there would have broken every MN check file's law hash. No MN check file existed yet, so nothing was lost.
- The defender's topic words are now typed by rule id: a rule without them fails typecheck. The OK run stopped once on exactly that, after $0.0111; the rerun reused those saved calls.

**CA/IL files in the same run.**
- 49 CA/IL check files changed only `todaysDecision` (clear → possible). They were built before the two-readers rule (claude-d, Nov 29) and now match the published levels. No logic answer changed in them.
- Two passages were read again because their shortlisted text changed: CA 7933698ab48b7544 p14 (still clear) and IL 77f847d73707b408 p27 (possible → none).
- `consensus.json` is rebuilt from today's levels: CA recess today 60 / both 47, CA defiance 20 / 11, IL 30 / 28.
