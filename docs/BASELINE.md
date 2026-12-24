# By the Book vs. the simple ways (baseline, Nov 28, 2026)

Data: `public-data/live/baseline.json` (BaselineSchema). Plan frozen before any paid call: `bench/baseline/PLAN.md`,
`bench/baseline/prompts.json`, `bench/baseline/laws/`, `bench/baseline/handbooks.json` (commit c93e7c91,
"baseline: frozen plan"). Raw answers: `bench/baseline/passages-result.json`, `bench/baseline/handbooks-result.json`.
Rerun for $0 (saved answers): `npx tsx scripts/baseline.ts passages && npx tsx scripts/baseline.ts handbooks && npx tsx scripts/baseline.ts handbooks-law && npx tsx scripts/baseline.ts publish`.
Model for every plain-AI answer: claude-haiku-5-5, the same model the app uses. Round 1 spent **$0.5376** (passages
$0.2304, whole handbooks $0.3072; 554 calls, each asked once; cap $3.00). Round 2 (below) spent **$0.3111** (20 calls;
cap $0.80). Both rounds: $0.8487.

**Who read the flags.** "I" on this page is Claude Code, the AI assistant that ran this test. Wherever it says a quote or flag
was read, Claude Code read it. No person did.

Answer keys, in plain words (id in brackets): CA recess — Claude planning chat's key [planner] (not fully blind: 42
labels were changed after seeing results, docs/DATASET.md) and Codex's blind key [codex]. Illinois — Claude's blind key
[claude] and Codex's blind key [codex]. Defiance2 — Claude's key [claude] and Codex's key [codex]. All are AI answer keys,
not lawyers. baseline.json carries the same names in `keyLabel`.

## 1. Searching for the word ($0)
All published handbooks with saved text (California 1,380, Illinois 403), whole word, any case.

| law | word | handbooks with the word | …with a clear finding | pages with the word | …with a clear finding |
|---|---|---|---|---|---|
| CA recess (Ed Code § 49056) | recess | 719 | 75 | 1,985 | 95 |
| CA defiance (§§ 48900(k), 48901.1) | defiance | 349 | 37 | 535 | 29 |
| IL play time (105 ILCS 5/27-715(e)) | recess | 210 | 42 | 612 | 58 |

- "A parent searching for the word would open **719** California handbooks to find the **75** that appear to conflict
  with the recess law" (1,985 pages to find 95).
- Defiance: 349 handbooks to find 37 (535 pages to find 29). Illinois: 210 handbooks to find 42 (612 pages to find 58).
- Not counted above: 1 CA recess handbook and 8 CA defiance handbooks have a clear finding but not the word, so a word
  search would miss them completely.

## 2. Plain AI on the hidden passage sets
Same passages and the same scorer (`scoreKey` in scripts/bench.ts) as By the Book, against both AI answer keys of each
set. "Clear calls" = "yes" (By the Book: "clear") on a passage the key decided; "right" = the key says conflict.
By the Book = its saved decisions, not re-run.

Updated Nov 30, 2026: By the Book's defiance2 rows use its decisions after the Nov 29 law fix (2 of its 10 clear
calls are now possible / none: 2e2f9a5f11aec7bf, a school-bus-only suspension, and a88097d6cea754ca). Plain AI rows are
unchanged.

| set (passages) | key | By the Book right / clear calls | plain AI | plain AI + law text |
|---|---|---|---|---|
| CA recess hidden (89) | planner | **20 / 21 (95.2%)** | 16 / 20 (80.0%) | **24 / 25 (96.0%)** |
| CA recess hidden (89) | codex | **18 / 20 (90.0%)** | 14 / 18 (77.8%) | 20 / 24 (83.3%) |
| IL (80) | claude | **22 / 22 (100%)** | 9 / 11 (81.8%) | 25 / 26 (96.2%) |
| IL (80) | codex | **21 / 22 (95.5%)** | 9 / 11 (81.8%) | 24 / 27 (88.9%) |
| CA defiance2 (98) | claude | **8 / 8 (100%)** | 2 / 5 (40.0%) | 12 / 20 (60.0%) |
| CA defiance2 (98) | codex | **8 / 8 (100%)** | 2 / 6 (33.3%) | 14 / 22 (63.6%) |

**How many each catches** (right clear calls ÷ passages the key marks conflict = `keyConflicts` in baseline.json):

| set | key | conflicts in key | By the Book catches | plain AI | plain AI + law text |
|---|---|---|---|---|---|
| CA recess | planner | 28 | 20 (71%) | 16 (57%) | **24 (86%)** |
| CA recess | codex | 24 | 18 (75%) | 14 (58%) | **20 (83%)** |
| IL | claude | 28 | 22 (79%) | 9 (32%) | **25 (89%)** |
| IL | codex | 26 | 21 (81%) | 9 (35%) | **24 (92%)** |
| CA defiance2 | claude | 19 | 8 (42%) | 2 (11%) | **12 (63%)** |
| CA defiance2 | codex | 23 | 8 (35%) | 2 (9%) | **14 (61%)** |

So plain AI + law text catches MORE conflicts than By the Book on every set (By the Book loses on catching), while By
the Book's clear calls are more often right on IL and defiance (it is stricter). Without the law text plain AI catches far fewer.

Decided passages per key: CA 80 (planner) / 75 (codex), IL 75 / 76, defiance2 94 / 96 — the same for every system.
Quotes not word-for-word: 0 for both plain-AI prompts on all three sets (every "yes" came with a quote that is in the
passage; these passages are short). By the Book: 0 of its 55 clear calls (CA 23, IL 24, defiance2 8), counted in round 2
from the reader quote saved with each call (`$DATA_DIR/recordings`), same check (`quotesNotInText` in baseline.json).
Plain AI without the law said "can't tell" a lot: CA 61 of 89, IL 67 of 80, defiance2 70 of 98. One defiance2 answer
was cut off and counts as "can't tell" (frozen rule).

**Where By the Book wins, ties or loses (passages):**
- **Loses / ties on CA recess with the planner key:** plain AI given the law text was slightly more precise (96.0% vs
  95.2%) and made more right calls (24 vs 20). With the codex key By the Book is more precise (90.0% vs 83.3%), but plain
  AI + law still has more right calls (20 vs 18).
- **Illinois:** By the Book is more precise with both keys (100% vs 96.2%; 95.5% vs 88.9%); plain AI + law makes
  3 more right calls (25 vs 22; 24 vs 21) at the cost of 1–3 more wrong ones.
- **Wins clearly on defiance** (the law with grade rules): 100% vs 60–64% with the law text, 33–40% without it.
- **Wins clearly against plain AI without the law text** on every set.

## 3. Whole handbooks (20 California handbooks)
10 handbooks with a clear By the Book recess finding covering the most schools (I read each of their 12 quotes on its
page in the handbook text before the test, as Claude Code; all are word-for-word and each says recess can be restricted or taken away
for discipline), plus 10 handbooks drawn with seed `baseline-2026-11-28` from the 614 that mention "recess" but have no
recess finding. Each whole handbook was sent (none needed cutting; the longest was 140 pages, 152,887 input tokens).
Frozen question: "Find any sentence that conflicts with California Education Code section 49056. Give the exact quote
and the page number."

| | found the known sentence | quotes word-for-word on the page named | flags on the 10 clean handbooks | $ per handbook | seconds per handbook |
|---|---|---|---|---|---|
| By the Book | 10 of 10 (by construction) | 12 of 12 | 0 of 10 (by construction) | ≈ $0.0007 (estimate) | ≈ 6.4 s (estimate) |
| plain AI | **0 of 10** | 4 of 4 | 2 of 10 | $0.0154 (measured) | 7.6 s (measured) |

- Plain AI answered NONE on 8 of the 10 known handbooks, and most answers said it could not recall what § 49056 says.
  Its 4 flags (2 on known, 2 on clean handbooks) were all about student records or withholding grades/transcripts,
  not recess. I read all 4: none appears to conflict with § 49056, so the 2 "clean" flags are false alarms, not missed findings.
- By the Book's $ and seconds are estimates, averaged over the same 20 handbooks as plain AI: its 43 saved recess reads
  of these handbooks (38 on the 10 known, 5 on the 10 clean — it only asks the AI about passages its shortlist picks)
  × its average cost per paid call ($0.00034) and the median gap between rows of its AI ledger (3.0 s). The engine
  saves no per-call times, so the seconds are a pace estimate, not a stopwatch number. Per known handbook alone it
  would be about $0.0013 and 11 s. Plain AI's are measured; 3 handbooks were over 100k tokens
  and cost the 5× long-prompt price (that is most of plain AI's cost).
- Data quirk: two of the 10 known handbooks are Compton USD's 2024-25 and 2026-27 books (same sentence); both are in
  the published data for 28 schools. One known handbook (Pioneer Union) is a middle-school book.

## Round 2 — the fair rematch (Nov 28, 2026)
Job: prompts/baseline-2-claude.md. Plan and prompt frozen and committed before the paid call: `bench/baseline/PLAN-2.md`,
`bench/baseline/prompts-round2.json` (commit 97c602e7, "baseline round 2: frozen plan"). Raw answers:
`bench/baseline/handbooks-law-result.json`. Spent $0.3111 of the $0.80 cap (20 calls, each asked once).

### 4a. By the Book's review pile ($0, saved decisions)
"Review pile" = passages By the Book marks clear OR possible (the site shows "possible" as "worth a look", not as a
finding). Plain AI's pile = "yes" + "can't tell".

| set | key | conflicts in key | By the Book clear only | By the Book clear + possible | plain AI + law, clear | plain AI + law, yes + can't tell |
|---|---|---|---|---|---|---|
| CA recess | planner | 28 | 20 of 21 calls | **23 caught, pile 24** (1 wrong) | 24 of 25 calls | 28 caught, pile 47 |
| CA recess | codex | 24 | 18 of 20 | **20 caught, pile 23** (3 wrong) | 20 of 24 | 24 caught, pile 42 |
| IL | claude | 28 | 22 of 22 | **23 caught, pile 23** (0 wrong) | 25 of 26 | 28 caught, pile 51 |
| IL | codex | 26 | 21 of 22 | **22 caught, pile 23** (1 wrong) | 24 of 27 | 26 caught, pile 52 |
| CA defiance2 | claude | 19 | 8 of 8 | **12 caught, pile 15** (3 wrong) | 12 of 20 | 19 caught, pile 72 |
| CA defiance2 | codex | 23 | 8 of 8 | **13 caught, pile 15** (2 wrong) | 14 of 22 | 23 caught, pile 74 |

("caught" = passages in the pile the key calls conflict; "wrong" = pile − caught, on passages the key decided.)
- Counting its "possible" pile, By the Book catches about as many as plain AI + law's clear calls: CA 23 vs 24 and 20 vs
  20, IL 23 vs 25 and 22 vs 24, defiance2 12 vs 12 and 13 vs 14 — with a pile the same size or smaller, and fewer wrong
  ones on IL and defiance2 (defiance2: 2–3 wrong in a pile of 15 vs 8 wrong in 20–22 clear calls).
- Plain AI + law's "yes + can't tell" pile catches every conflict, but it is 42–74 passages out of 75–96 decided: that is
  most of the set, so it is not a short list.

### 4b. Test 4: plain AI WITH the exact law text, same 20 whole handbooks (paid)
Same handbooks, same text, same model and settings as round 1 step 3; the only change is the § 49056 text in front
(`laws/recess-punishment.txt`, the same text round 1 gave on passages).

| | found the known sentence | quotes word-for-word on the page named | clean handbooks with a flag | $ per handbook | seconds per handbook |
|---|---|---|---|---|---|
| By the Book | 10 of 10 (by construction) | 12 of 12 | 0 of 10 (by construction) | ≈ $0.0007 (estimate) | ≈ 6.4 s (estimate) |
| plain AI, law named only (round 1) | 0 of 10 | 4 of 4 | 2 of 10 | $0.0154 (measured) | 7.6 s (measured) |
| **plain AI + law text** | **10 of 10** | **34 of 36** | **6 of 10** (16 flags) | **$0.0156** (measured) | **7.5 s** (measured) |

- With the law text, plain AI found the known sentence in all 10 known handbooks. Round 1's "0 of 10" was about not
  knowing the law, not about reading a long handbook. This round-1 headline must not be used alone any more.
- Quotes: 36 given; 34 word-for-word on the page named; 1 is word-for-word but on another page (the mpesd.org
  district handbook, named p.35); 1 is not word-for-word anywhere in the handbook (the "2026-2027 OGSD Behavior Matrix", p.34, a "Third Offense" line).
- **I (Claude Code, an AI assistant) read every flag that was not the known sentence** (9 on known handbooks, 16 on clean ones):
  - Known handbooks, 9 extra flags: 6 look like more of the same (recess lost or detention during recess as a consequence:
    Twin Rivers p.45 "assigned to a supervised area … during recess"; BUSD p.67 ×2; Washington Union p.16–17 ×3). All 6 are
    other sentences on pages where By the Book already shows a quote from the same handbook, so a parent would see that page anyway. 2 can't tell (Pioneer Union, a middle-school book:
    "Break Detention" — unclear whether a middle-school break is recess under the law). 1 false alarm (Campbell USD p.31 "A teacher may
    suggest that a student use recess … for a student-determined study session": a suggestion the student decides).
  - Clean handbooks, 16 flags in 6 handbooks — **none is a clear "recess taken away as punishment" sentence that By the
    Book missed**:
    - Recess minutes in a bell schedule (§ 49056(a)(1), 30 minutes a day). By the Book's recess card does not check
      minutes (its question calls the schedule "not a conflict"). Chaparral p.5 (4 flags: 20-minute recess slots) and
      Centinela p.5 (3 flags: 20-minute slots): each also lists a 45-minute lunch, and the page doesn't say how much of it is
      recess, so I can't tell. West Park p.9 (1 flag: a 15-minute slot): the same flattened table lists more recess later
      in the day; can't tell which grade gets which. The "NHE Student and Family Handbook" p.8 (1 flag): "two 15-minute recess periods each day" =
      30 minutes, so no conflict I can see.
    - The OGSD Behavior Matrix (5 flags): "temporary modified recess (Parent Consent Needed)" as a consequence. By the
      Book's own reader read p.41 and p.44 and answered "unclear" (its card: recess in a changed, supervised form = unclear),
      so nothing was published. Can't tell from the text whether recess is shortened or only changed.
    - Chaparral p.17 (1 flag): "District policy does not permit elementary school students requiring such medical
      appliances to be on the playground during recess." Not a punishment rule, so it is outside By the Book's recess card;
      it is worth a human look against § 49056(a)(3)–(4) (IEP/504 plans; denial only for an immediate safety threat).
    - ISANA's 2025-26 parent handbook p.27 (1 flag): "Restrict student from the area of the infraction …" — the student
      is kept out of one area, not out of recess; no conflict I can see.
- Cost: adding the law text cost almost nothing extra ($0.0156 vs $0.0154 per handbook; most of the cost is the 3
  handbooks over 100k tokens, billed at the 5× long-prompt price).

### 4c. The same job at scale ($0)
baseline.json keeps only the cost per handbook (`scale`); a total = cost per handbook × the live handbook count.

| | $ per handbook | what it covers | × live count |
|---|---|---|---|
| By the Book | $0.00170 (real) | every paid AI call in its CA + IL ledgers ($2.8638), all laws it read, test runs and re-asks included | $2.86 |
| plain AI + law text | $0.01555 (measured) | one law (recess) | $26.16 per law |
| plain AI, law named only | $0.01536 (measured) | one law (recess) | $25.84 per law |

Live count used: **1,682 handbooks** (California 1,294 + Illinois 388), read from `public-data/live/index.json` +
`public-data/live/states/il/index.json` (data date 2026-11-26) on **Nov 28, 2026, 7:09 PM PT**. The recount
(prompts/count-right-codex.md) lowered this count; rerun `npx tsx scripts/baseline.ts scale` for future count changes
(and `publish` to refresh By the Book's per-handbook figure, which is its spend ÷ that count).
- On those 20 handbooks By the Book's whole real bill, every law and every test run, was about 9× less than plain AI
  reading a handbook for one law. Three very long handbooks pushed plain AI's average up. On the 100 whole handbooks of
  round 3 (Dec 23) plain AI cost **$0.0066** each (`plainUsdPerHandbook` in `public-data/live/whole-v2.json`), so the
  figure to quote is **about a quarter** ($0.0017 vs. $0.0066). By the Book's figure leaves out the two blind readers. Plain AI would pay again for each extra law; By the Book shares one call when two laws pick the
  same passage and only asks about passages its shortlist picks.

## Headline sentences (exact numbers)
- "A parent searching for 'recess' would open 719 California handbooks to find the 75 that appear to conflict with the law."
- "Given the exact law text, plain AI found the same 10 recess sentences By the Book found in 20 whole handbooks — but it
  also flagged 6 of the 10 handbooks By the Book left clear, and when an AI assistant (Claude Code) read those 16 flags, none was a clear
  recess-punishment sentence By the Book had missed (one was borderline, and By the Book's reader had called it unclear too)." (Do NOT use round 1's "plain AI found 0 of 10" without saying it was not given the law text.)
- "By the Book's whole AI bill so far, every law and every test run, works out to $0.0017 per handbook; plain AI reading
  a whole handbook costs $0.0066 for one law, so By the Book costs about a quarter as much." (Round 3, 100 handbooks. The
  older $0.0156 came from the 20-handbook test. The two blind readers are not in By the Book's figure.)
- "On the defiance law (grade rules and exceptions), By the Book's clear calls were right 100% of the time vs. 60–64% for
  plain AI given the law text."

## What this shows and does NOT show
- It shows: a word search sends a parent through about 10× more handbooks than have a finding; plain AI with only the
  law's name doesn't know these laws; given the law text it finds the obvious sentences too, but flags far more that
  are not punishment conflicts; the rule card + code checks matter most on the defiance law (grades, exceptions); By the
  Book reads every handbook for about a quarter of the cost (round 3).
- It does NOT show By the Book finds everything: the known 10 were picked from By the Book's own findings, and the
  clean 10 are "clean" only by By the Book's reading. Plain AI + law found 6 more recess-loss sentences inside known
  handbooks that By the Book did not show as separate quotes (all on pages where it already shows one),
  and one non-punishment recess rule (Chaparral) outside By the Book's card.
- Plain AI + law judged the whole § 49056 (minutes, outdoors, IEP/504); By the Book's card judges only recess taken away.
  Most of plain AI's "clean" flags are about minutes, which By the Book does not check. That is a difference in scope,
  not a mistake by either one.
- The answer keys are AI answer keys (Claude and Codex), not lawyers, and the CA planner key is not fully blind. The
  passage sets are small (80–98 passages; 10–27 clear calls each), so one or two calls move a percentage by several points.
- By the Book's CA recess numbers come from its current saved decisions (planner 20/21). The public bench.json
  (Nov 28) shows the same 20/21, so both systems are scored on the same data.
- "Appears to conflict" throughout. Not legal advice.

## What this means (plain words)
- **Where By the Book is better:** it is stricter, so a sentence it calls clear is more often right (100% vs 60–64% on
  the defiance law); its short "worth a look" pile catches about as many as plain AI's clear calls; every quote it shows
  is word-for-word (0 of 57 were not); and it costs about a quarter as much to read every handbook (round 3).
- **Where plain AI is better:** handed the exact law text, it catches a few more conflicts on short passages (for example
  25 vs 22 on Illinois), it finds extra recess-loss sentences inside a handbook (so far only on pages By the Book already flagged), and it looks at every part of the law, not
  only the part a rule card covers. Without the law text it is much worse than By the Book at everything.
- **What a parent should take from it:** By the Book is a fast, cheap first pass that shows the exact sentence, the page
  and the law. A "clear" result is usually right; a "worth a look" result really does need a person to read it. It does
  not check everything a law says (for example recess minutes), so a clean result is not a promise that the handbook
  follows every rule.
