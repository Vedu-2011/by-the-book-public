# How By the Book works (two-minute read)

By the Book reads school handbooks and shows where handbook text appears to conflict with a state law: the exact quote, the page, the school's own file, the date it was read, and the law text with its link. AI reads; plain code decides and checks.

```mermaid
flowchart LR
  A["1. Find the handbook<br/>(district site → PDF/page)"] --> B["2. Shortlist with code<br/>(word search, no AI)"]
  B --> C["3. AI pulls facts<br/>with quoted words"]
  C --> D["4. Code checks every word<br/>is really in the handbook"]
  D --> E["5. Law as logic<br/>two checkers: TypeScript + Z3"]
  E --> F["6. Census<br/>two blind readers re-read every finding"]
  F --> G["Published finding<br/>(quote · page · file · date · law)"]
```

## The six steps
1. **Find the handbook.** `pipeline/find`, `pipeline/fetch`, `pipeline/text` follow each district's website to its handbook file and save the text page by page. 7,680 school result files listing 5,475 handbook documents (`public-data/live/results/`).
2. **Shortlist with code.** `engine/retrieve` picks the passages that mention the topic (recess, suspension) by word search. No AI. A page the search misses is never sent to the AI.
3. **AI pulls facts, with quoted words.** `engine/reader` asks Claude Haiku (claude-haiku-5-5) for small facts ("the consequence is losing recess", "it is for misbehavior"). Every fact must come with the handbook's own words.
4. **Code checks every word.** A fact whose words are not in the handbook text, exactly, is thrown out (`quoteInText` in `engine/bench/baseline.ts`). The AI cannot add words that are not on the page.
5. **Law as logic, two checkers.** Each law is written as rules (`engine/logic/rules/*.json`). Every rule line points to official law words, and every date has an official source. Plain TypeScript tries every made-up case the open facts allow (grade, reason, school year) and counts how many the law does not allow. Z3, a separate solver, answers the same question. A "possible" answer names the fact that decides it, and each answer comes with a test case. A defender step then searches the rest of the handbook for an excuse (an exception, a grade heading) before the answer stands.
6. **Census by two blind readers.** Every published passage, mixed with passages the engine did not flag, was re-read by two separate AI readers (Claude and Codex). They saw only the passage, the law words and a guide, never the engine's answer (`docs/CENSUS.md`). The site publishes a clear finding only when the engine says clear and both readers say conflict.

## The real numbers (and where each comes from)
| What | Number | File |
|---|---|---|
| Clear findings today / both blind readers say conflict | 481 / 382 (79%) | `docs/CENSUS.md` |
| Handbooks with a clear finding, now under "engine + both readers" | 145 → 110 | `docs/CENSUS.md` |
| The two readers agree with each other | 452 of 550 passages (82.2%, kappa 0.69) | `docs/CENSUS.md` |
| Logic check files, one per published passage; the two checkers give the same answer | 286 of 286 | `public-data/live/logic/`; rerun with no AI: `npx tsx scripts/logic.ts verify --all` |
| Clear calls both readers confirm: today's decision vs the logic check | 118 of 159 vs 109 of 151 | `docs/LOGIC.md` "Census score" |
| Live check (/check): Z3 time on Vercel, cold / warm server | 1.0 s / 0.3 s | `docs/LOGIC.md` "Live check events" |
| Added AI cost of the logic check per live check | about $0.004 at most | `docs/LOGIC.md` |

## What fails, plainly
- **Trap tests: 30 of 32 pass.** The 2 that fail are exceptions printed on a different page from the rule: the engine still says clear where "possible" is right (`docs/TRAPS.md`, `public-data/live/trap.json`).
- **Law compiler: 1 of 11.** When AI turns a law's text into rules, two drafts gave the same answer in every case for only 1 of 11 laws. A five-draft vote did not get closer to the rules written without the compiler (`docs/COMPILER.md`, `bench/compiler/round2/REPORT.md`). So the published rules do not come from the compiler. Claude Code and Codex, two AI coding assistants, wrote them from the law text, and tests check them. The compiler only lists the cases a person must look at.
- **Illinois: false "possible".** On the hidden Illinois passages (labeled by Claude, an AI), the logic check calls 10 of 47 no-conflict passages clear or possible. Today's decision calls 0 of 47 (`bench/logic/REPORT.md`). That is one reason the logic check is shown as work under each finding and is not used to publish one.
- **The readers are AI too.** They disagree on 98 of 550 passages, mostly where one says "cannot tell". One reader is the same model family as the engine, so they may share blind spots. No person has checked the published findings one by one.

Wording on the site follows one rule: handbook text "appears to conflict with" a law, always with the quote and the law text side by side.
