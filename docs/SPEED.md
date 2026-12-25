# How long By the Book takes per handbook

## The plan (written and committed before any timing, Dec 24, 2026)

**Question:** once a handbook's text is saved, how many seconds does the engine need to read it?

**Machine:** Mac mini (Macmini9,1, Apple M1, 8 cores, 16 GB), macOS 26.4.1, Node 25.9.0. Other builds run on it at the
same time, so I write the load average down next to every handbook. The run starts at the first check, one every 5 minutes,
where the 1-minute load is under 16. If that has not happened after 3 hours, it starts anyway.

**Sample:** 30 California handbooks, drawn by `npx tsx scripts/measure-speed.ts pick` with the fixed seed
`speed-2026-12-24`. The list is `data/bench/speed/sample.json`. It does not change after this commit.

- The pool is the 73 California handbooks from the round 3 test (`data/bench/whole-handbook-v2`). They are already used up
  for scoring, so timing them cannot touch the unseen test set.
- This pool is not a plain cross-section of the site: every handbook in it says "recess" or has a clear finding, and more
  of them have a finding than usual. I expect that to make the time longer than for a typical handbook, but I did not check.
- The first plan was 15 California and 15 Illinois handbooks. The full Illinois text is not on this Mac. The short
  Illinois copy that is here gave the passage finder a different number of passages in 111 of 327 California handbooks
  where I could compare the two copies, so a time from it would not be fair. **Illinois is not timed.**

**What is timed**, one handbook after another and one passage after another, like the real batch run:

1. *Code:* the handbook check, the passage finder and the code rules (`engine/handbook`, `engine/retrieve`, `engine/decide`).
2. *AI reader:* every reader call (claude-haiku-5-5), made fresh. Each handbook gets a new empty answers folder, so no saved
   answer can be used. This time includes the engine's token count request before each call, any retry, and saving the answer.

The time per handbook is 1 + 2, for both California laws the site checks (recess and defiance).

**What is left out:** finding and downloading the PDF, getting the text out of it, loading the saved text from disk, matching the
handbook to its schools, removing repeat findings at the end, the two extra blind AI readers a published clear finding needs, and building the site.

**Rules:**

- One run. No handbook is timed twice or dropped, except that a handbook cut off by a stop starts over from its first page.
- A failed AI call (dropped connection, timeout, rate limit, server error) is counted and its handbook stays in, with the time
  it took. A money, key or bad-request error stops the run instead, so it can't pass as a fast handbook.
- A handbook with no passage to read stays in. Its time is only the code.
- Reported: median, 95th percentile (nearest rank: the 29th of 30), slowest, calls and dollars per handbook, failed calls.
- Spending stops before $0.10.
- No findings, saved answers, database or live site are written. The reader's answers from this run are not used or published.
- This is not compared with plain AI. That was timed on other handbooks on another day.

**Added before any real timing, Dec 24, 2026:** I tried the script once against a pretend AI on this Mac (no real calls, $0;
those times are thrown away). It showed that 14 of the 30 handbooks have no passage to send, so their time is only the code.
Because that pulls the median down, I will also report the same three times for only the handbooks that needed the AI.

**Also added before any real timing, Dec 24, 2026, 11:45 PM PT:** at 11:36 PM the load was under 16 (10.4), but another project
was using the shared paid-AI lock, and only one paid job may run at a time. So the run starts at the first check where the load
is under 16 *and* the lock is free. If the lock is what holds it up, the 3 hours may run longer.

## The result (one run, Dec 25, 2026, 12:26 AM PT)

| Seconds per handbook | Median | 95th percentile | Slowest |
|---|---:|---:|---:|
| **All 30 handbooks** | **1.09** | **10.01** | **11.61** |
| Code only (finder and rules) | 0.008 | 0.037 | 0.052 |
| AI reader only | 1.08 | 9.97 | 11.60 |
| Only the 16 handbooks that needed the AI | 3.23 | 11.61 | 11.61 |

- **Calls:** 36 in all, 1.2 per handbook (0 to 8). 14 handbooks needed none. Failed calls: 0. Answers in the wrong shape: 0.
- **Cost:** $0.0086 in all, $0.0003 per handbook. This is one clean pass. The $0.0017 in the write-up is my real reading bill
  for all 1,682 California and Illinois handbooks, with every law and re-ask, so it stays the number I use for cost.
- **Load:** 15.5 at the check that started the run, then 14.9 to 24.9 at the start of each handbook. The Mac was busy, so the
  code part may be faster on a quiet one. Nearly all the time is waiting for the AI's answers.
- With only 16 handbooks in the last row, its 95th percentile is the slowest one.
- 30 handbooks is a small sample, from one state, timed in one run of about a minute. The 95th percentile rests on the two slowest.

**Where it is saved:** `data/bench/speed/results.jsonl` (one row per handbook), `summary.json` (made from it),
`ai-ledger.jsonl` (every call's tokens and cost), `load-checks.txt` (the load at each check from 11:01 PM while waiting). `npx tsx scripts/measure-speed.ts summary --check` rebuilds the summary and
compares; I also worked out the same numbers with a separate Python script.
