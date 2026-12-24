# EVAL — re-check the accuracy test yourself, with no API key

Two commands. Both read only files saved in this repo. Neither calls an AI, needs an API key, or touches the network.

```bash
npm install
npm run eval        # 15 real hidden-test cases, one table (about 5 seconds)
npm run reproduce   # rebuilds every published accuracy and comparison number (about 1 minute)
```

## `npm run eval` — 15 real cases you can read

**What it checks.** 15 real handbook passages from the hidden (frozen) test sets: 5 for California recess (Ed. Code § 49056), 5 for California willful defiance (§ 48900(k)) and 5 for Illinois recess (105 ILCS 5/27-715(e)). For each one it prints the start of the handbook text, its page, what both AI answer keys say, what the engine said, and the result.

**Inputs (all saved in the repo):**

| Input | File |
|---|---|
| Passage text and page | `bench/to-label.csv`, `bench/defiance2/to-label.csv`, `bench/il/to-label.csv` |
| Which passages are hidden | `split.json` in the same folders (`frozen` list) |
| Answer keys (Claude / planner and Codex, both AI) | `labels-*.csv` in the same folders |
| The engine's saved call per passage | `bench/reproduce/engine-answers.json` |

**How the 15 are picked (not by result).** From each law's hidden set, keep the passages where both keys give the same answer ("conflict" or "not"), sort them by passage ID (a hash, so the order is effectively random), then take the first 3 conflicts and the first 2 clean passages. The engine's answer is never used to pick. That is why the sample includes misses.

**Results.** `right` = clear on a conflict, or no finding on a clean passage. `missed` = no finding on a conflict. `false alarm` = clear on a clean passage. `worth a look` = the engine flagged it for a person but did not publish it as clear. The last line repeats the count over every hidden passage where both keys agree, so the sample can't mislead.

**Expected output (Dec 22, 2026):**

```
These 15: 8 right · 4 missed · 0 false alarm · 3 worth a look.
All 240 hidden passages where both keys agree: 212 right · 18 missed · 1 false alarm · 9 worth a look.
```

The engine is built to miss rather than over-call: across those 240 passages it made 1 false alarm and 18 misses. The keys are AI, not lawyers.

Full table from that run:

| # | Law | Passage (page) | Handbook text (start) | Both keys say | Engine said | Result |
|---:|---|---|---|---|---|---|
| 1 | CA recess (Ed. Code 49056) | 0971cdb273688ed2 (p. 29) | school office, they are aware that a phone call may be made to their parent/legal guardia… | conflict | none | missed |
| 2 | CA recess (Ed. Code 49056) | 1a4b57ebc0e3f250 (p. 27) | when appropriate. WRITTEN NOTICES ARE TO BE SIGNED BY THE PARENT AND RETURNED THE FOLLOWI… | conflict | clear | right |
| 3 | CA recess (Ed. Code 49056) | 26bcd4b7d5ebb48d (p. 19) | If a student is sent to the school office, they know a phone call may be made to their pa… | conflict | none | missed |
| 4 | CA recess (Ed. Code 49056) | 006fdda1271ec79b (p. 3) | Students may possess cell phones under specific conditions. Cell phones must be turned of… | not | none | right |
| 5 | CA recess (Ed. Code 49056) | 00f35f9f45cd0f1a (p. 20) | teaching and/or learning. 3. Students shall wear footwear appropriate for school activiti… | not | none | right |
| 6 | CA defiance (48900(k)) | 1fadecb1243e0dbf (p. 46) | ▶ Substitute (guest) teachers All students must treat guest teachers with respect. Studen… | conflict | possible | worth a look |
| 7 | CA defiance (48900(k)) | 2e2f9a5f11aec7bf (p. 38) | conduct on and around the bus is the responsibility of the school bus driver (Title 5, Ca… | conflict | possible | worth a look |
| 8 | CA defiance (48900(k)) | 2f2b05d1e5d22839 (p. 21) | Students may be suspended at the discretion of the principal, or the principal’s designee… | conflict | none | missed |
| 9 | CA defiance (48900(k)) | 00681929b1d9c701 (p. 21) | SST, 1-5 day suspension Parent/guardian contact, Counseling, Restorative Conversation, Be… | not | possible | worth a look |
| 10 | CA defiance (48900(k)) | 0674f475e304e423 (p. 87) | will be disruptive to the education process; or 2) the scholar poses a threat or danger t… | not | none | right |
| 11 | IL recess (27-715(e)) | 0422e4a203f66dbf (p. 42) | If the student is on Tier 3 and comes to school with 1 incomplete (not ready to be turned… | conflict | none | missed |
| 12 | IL recess (27-715(e)) | 096f36e20680dc2c (p. 32) | ● Repeated verbal reminders to group and/or individuals ● Specific table assignments ● Lu… | conflict | clear | right |
| 13 | IL recess (27-715(e)) | 1049546ae5b286a2 (p. 30) | Restorative Process Parent Contact Parent Contact Loss of privileges, including lunch and… | conflict | clear | right |
| 14 | IL recess (27-715(e)) | 1020cf27b68ce2fb (p. 5) | family. This handbook answers many common questions. Please review this information with … | not | none | right |
| 15 | IL recess (27-715(e)) | 15522bfa752cb34f (p. 25) | Parents/guardians may request in writing that their child be excused from physical educat… | not | none | right |

## `npm run reproduce` — every published accuracy number

Rebuilds, from the same saved answers, the scores in `public-data/live/bench.json` (California recess, 266 scored rows across 3 keys), `bench-defiance-suspension.json` (154), `states/il/bench.json` (120), the plain-AI comparison and whole-handbook rounds in `baseline.json`, the repealed-law finder totals in `deadlaw.json`, the 32 synthetic trap cases in `trap.json`, and the headline numbers in the README and every `docs/DEVPOST*.md`. It prints one PASS/FAIL row per check and exits non-zero on any FAIL. On Dec 22, 2026 all 10 rows passed (the trap check passes because its saved result, 30 of 32 traps caught, is rebuilt exactly; the 2 failing traps are listed in `trap.json`).

## What these do not check

- The coverage table (`calls.json`): it needs the full local handbook data, so it is a published snapshot.
- New handbooks: reading a new file needs the AI reader and an API key (`/check` on the live site does this).
- Minnesota and Oklahoma: hidden census test on Dec 23 (`public-data/live/states/{mn,ok}/bench.json`). Minnesota passed (12 of 12 · 10 of 10). Oklahoma did not: 7 of 7 · 6 of 6 right, but only 6 clear calls both keys decided (need 10).
