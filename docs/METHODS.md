---
title: "By the Book: an open dataset of what school handbooks say about student rules, with measured checks"
subtitle: "Methods note, dataset release 1.0.0 (December 17, 2026); wording corrected December 23, 2026"
author: "By the Book contributors"
---

## Abstract

By the Book reads public school and district handbooks and finds sentences that appear to conflict with a state law about student discipline or play time. This note describes release 1.0.0 of the dataset behind the site. It covers four states and five rules, and holds 872 findings (401 clear, 471 possible) and 6,656 school-by-law rows from 3,951 schools with at least one document we could read. A language model proposes a reading of each short passage; code then decides, and a result is called "clear" only when code checks and two further independent readers agree. We report precision for clear results with 95% Wilson intervals (90% to 100% against the AI answer keys on frozen passages, 6 to 22 clear passages per key; an AI assistant's sample checks of some rules found lower precision (docs/HANDCHECK-*.md), so the AI keys may overstate it), agreement between the two readers (Cohen's kappa 0.69 on 550 California and Illinois passages), and the share of passages where a reader said "can't tell". We list what the data cannot show. A finding says a sentence appears to conflict with a law as we read it; it does not say what a school does, or that anyone is at fault. All files carry a SHA-256, and every number in this note is recomputed from files in the repository.

## 1. Data

**Source.** Each state's public school directory, then the handbook files linked from each school or district website. Each file is saved once, converted to text page by page, and kept as a saved copy so a reader can check a quote against what we read and not against a page that may have changed.

**Laws.** Five rules are in this release, each tied to a statute whose text is stored with the rule and linked on the site:

| State | Rule | Law |
|---|---|---|
| California | recess taken away as punishment | Education Code § 49056 |
| California | suspension for willful defiance | Education Code §§ 48900(k) and 48901.1 |
| Illinois | recess taken away | 105 ILCS 5/27-715(e) |
| Minnesota | recess taken away | Minn. Stat. § 121A.611(c)-(e) |
| Oklahoma | recess taken away | 70 O.S. § 11-103.9(D) |

**Tables.** There are two tables per state (CSV and JSON). *Findings* has one row per school and rule where a sentence appears to conflict (30 columns: the exact quote of at most 60 words, page, law and link, level, reader agreement, saved copy, read date). The *school-by-law panel* has one row per school and law for every school whose handbook we read, including those where nothing was found, so a researcher has a denominator (17 columns). Schools with no handbook found, or with only scanned pages, are not in the panel.

| State | Data date | Findings | Clear | Possible | Panel rows | Schools |
|---|---|---:|---:|---:|---:|---:|
| California | 2026-11-26 | 678 | 292 | 386 | 5,410 | 2,705 |
| Illinois | 2026-11-26 | 136 | 89 | 47 | 720 | 720 |
| Minnesota | 2026-11-28 | 43 | 14 | 29 | 356 | 356 |
| Oklahoma | 2026-11-28 | 15 | 6 | 9 | 170 | 170 |

The findings counts equal those of the public API (`/api/v1/stats`); a test checks this on every build. Only findings that are visible on the site are released, so a finding that has been hidden, or whose rule card is switched off, is not in the files.

## 2. Method

1. **Find passages (code).** Code picks the few passages in each handbook that could matter for a law, using the law's wording and grade range.
2. **Read (AI).** A small language model fills in a short structured form for each passage: does it allow the practice, for which grades, is there an exception.
3. **Decide (code).** Code checks the form. The quote must appear in the saved text of the file; the school's grades and the school year must fit the law; nothing nearby may state the opposite or an exception; the quote may not contain an email address or phone number. If every check passes the result is *clear*. If one cannot be confirmed it is *possible*. If a check fails, nothing is shown.
4. **Second reading (AI, blind).** A *clear* result is published as clear only if two further readers, who were not shown the engine's answer, also say the passage conflicts. When they do not both agree, the finding is kept but demoted to *possible* and marked `readers_disagreed` (51 California findings; 105 across all states). The readers are fresh Claude sub-agents and a second model family; the procedure is in `docs/CENSUS.md`.
5. **An AI assistant checks samples.** Claude Code, an AI assistant, reread samples of the quotes (Section 3). Nobody reads every row.

Fields that are derived and not stored per finding are documented in the codebook. In particular, `reader_agreement` is computed from the rule above: `both_confirmed` for every clear row, `readers_disagreed` for a row demoted by step 4, and `not_second_read` for the possible rows the second readers did not see.

## 3. Validation

Every number in this section is recomputed by `research/validation/validate.ts` from files in the repository, and a test fails if the published table and a fresh recompute differ. Intervals are 95% Wilson intervals. "Can't tell" means a reader or key could not decide the passage; those passages are left out of precision.

**Clear results against answer keys** (frozen passage sets; the recess key labelled "human" is the only one a person made: Vedhanth's labels on California practice passages).

| Rule | Key | Clear precision | Clear recall | Can't tell |
|---|---|---|---:|---:|
| CA recess | planner (AI) | 20/21 = 95% (77–99%) | 71% | 9/89 = 10% |
| CA recess | codex (AI, blind) | 18/20 = 90% (70–97%) | 75% | 14/89 = 16% |
| CA recess | human | 6/6 = 100% (61–100%) | 55% | 7/35 = 20% |
| CA defiance | claude (AI) | 8/8 = 100% (68–100%) | 42% | 4/98 = 4% |
| CA defiance | codex (AI) | 8/8 = 100% (68–100%) | 35% | 2/98 = 2% |
| IL recess | claude (AI) | 22/22 = 100% (85–100%) | 79% | 5/80 = 6% |
| IL recess | codex (AI) | 21/22 = 95% (78–99%) | 81% | 4/80 = 5% |

Precision is, of the passages we called clear, the share the key also says conflict. Recall is, of the passages the key says conflict, the share we called clear. Recall is below precision by design: the checks are built to avoid false alarms, so the counts are floors.

**Agreement between the two readers.**

| Set | Agree | Cohen's kappa | Can't tell (reader 1 / 2) |
|---|---|---:|---|
| California + Illinois, 550 passages | 452 (82%) | 0.69 | 12% / 13% |
| Minnesota, 52 passages | 49 (94%) | 0.85 | 2% / 4% |
| Oklahoma, 28 passages | 25 (89%) | 0.74 | 4% / 7% |

**Samples an AI assistant reread.** Claude Code, an AI assistant and not a person, gave each quote a verdict of real, not real or unclear.

| Sample | Rows | Real | Not real | Unclear | Real, of those decided |
|---|---:|---:|---:|---:|---|
| Illinois play time, 10 strongest clear quotes + 1 | 11 | 9 | 1 | 1 | 90% (60–98%) |
| California willful defiance, 12 hidden-set + 7 practice-set quotes | 19 | 12 | 4 | 3 | 75% (51–90%) |
| California pupil fees (draft rule, not published) | 16 | 5 | 2 | 9 | 71% (36–92%) |
| Minnesota recess (draft, not benchmarked) | 13 | 6 | 2 | 5 | 75% (41–93%) |

**Traps.** Of 32 written trap passages, 30 come out right. The two that fail (`document-exception-later` and `defiance-exception-later`) are cases where an exception appears later in the same document.

## 4. Limits

- **Coverage.** Only handbooks we could find and read are included. Schools with none found, or scanned pages only, are missing and may differ from the rest.
- **Small keys.** The precision intervals rest on 6 to 22 clear passages per key and are wide. Almost every key is another AI reader, and the hand checks were done by an AI assistant too; the only labels from a person are on the 41 California recess practice passages. The readers are not fully independent of the engine or of each other: reader one is from the same Claude family as the engine's reading step, and the second key and second reader share a model family, so shared blind spots would not show up as disagreement.
- **Hand-check samples are not random.** They were picked by the checker, mostly the strongest quotes, and are spot checks. They do not estimate an error rate for the whole dataset.
- **Minnesota** passed its hidden census test on Dec 23 (12 of 12 · 10 of 10 clear calls right, two Claude keys). **Oklahoma** has not passed (only 6 clear calls both keys decided, need 10); its rows are few and should be treated as less certain.
- **Context.** An exception stated on another page can be missed (two trap failures).
- **A snapshot.** Handbooks change. Use the saved copy and the read date.
- **No outcomes.** The data records what handbooks say, not what schools do. A first comparison with state suspension counts is in `docs/SUSPENSION-STUDY.md`; it rests on very few schools and is a draft.
- **No operator confirmation.** Every finding has status `open`; we have not asked a school to confirm or correct anything.

## 5. Ethics and responsible use

The wording rule is part of the method. A finding says *this handbook text appears to conflict with* a named law, and always shows the exact quote, the page, a link to the school's own file, the date it was read, and the law text with its link. It never says that a school broke the law, and it makes no claim about intent or who is responsible. Quotes are capped at 60 words and are masked for email addresses and phone numbers; no names of staff or students are stored. We do not relicense quotes or law text, which stay with their authors. Research that names a school should reread the saved copy first, give the read date, and offer the school a chance to respond. This is not legal advice.

## 6. Reproducing, citing and contacting

The files, the codebook, `MANIFEST.json` and `SHA256SUMS.txt` are at `https://getbythebook.vercel.app/research`; the code is at `github.com/Vedu-2011/by-the-book-public`. Rebuild the files with `npx tsx --conditions=react-server research/dataset/build.ts` and the validation table with `npx tsx research/validation/validate.ts`. Cite as: *By the Book contributors. By the Book research dataset, version 1.0.0. https://getbythebook.vercel.app/research.* Please give the version and the read dates you used.
