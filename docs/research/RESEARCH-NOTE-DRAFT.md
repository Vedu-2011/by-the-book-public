# What school handbooks say about taking away recess: a first look across four states

**DRAFT for discussion. Not peer reviewed. Not legal advice.**
Authors: TBD with collaborators. Draft by Vedhanth, December 23, 2026 (high school student, builder of By the Book).
Version 2 of the draft: adds a test on 100 new whole handbooks (Section 4), recess-only shares and a table by district
locale and size (Section 5), and dataset version 1.2.5 (Section 8).
Every number in this draft has a source line in Appendix A (file → value). Citations marked [VERIFY] have not been
checked against the original yet.

## Title options

1. *What school handbooks say about taking away recess: a first look across four states*
2. *Written rules versus state law: an open dataset of recess-withholding language in 2,062 school handbook files*
3. *Can software check school handbooks against state recess laws? Methods, validation and first results*

## Abstract

Several U.S. states now limit or ban taking recess away from students as a punishment. I found no count of how many
schools still print that practice in their own handbooks. I built a tool, By the Book, that reads public school and
district handbooks and flags sentences that appear to conflict with a state recess or discipline law. An AI model reads
short passages and fills in a form; code then decides. A sentence is published as a "clear" finding only when the code
checks pass and two more AI readers, who did not see the engine's answer, also say it conflicts. Across California,
Illinois, Minnesota and Oklahoma I pulled the text from 2,082 documents, most of them handbooks [N1]. Of the 1,914 distinct handbook files that a recess law
covers, 104 (5.4%, 95% Wilson interval 4.5–6.5%) have at least one clear recess finding [N62]. The share ranges from
3.3% in Minnesota to 8.1% in Illinois [N62].

On hidden California and Illinois test passages, 90–100% of the engine's clear calls matched each AI answer key
[N10–N14]; on practice passages a person's key agreed on 6 of 6 [N15]. When an AI assistant reread samples in the full
files, the share that held up was lower for two laws: 12 of 16 for California willful defiance and 6 of 8 for Minnesota
[N21]. In a new test on 100 whole handbooks, scored where two AI keys agree, 28 of 28 flags were right but only 28 of
44 conflicts were found [N51]. That sample was built from the tool's own findings and those flags had already passed
the two AI readers, so both figures probably flatter it. Minnesota passed a smaller hidden test on Dec 23 (12 of 12 and 10 of 10, two Claude keys, just at the minimum of 10 clear calls); Oklahoma's had too few clear calls (6, need 10).
The hand reread and the hidden test measure different things (whole-file context versus single passages), so the 6 of 8 and 12 of 12 for Minnesota can both hold.
The California and Illinois shares are probably too low; for Oklahoma I cannot say yet. These are
written rules, not what happens on the playground, and every finding
says only that a sentence "appears to conflict" with a law. The data, codebook and checksums are open (version 1.2.5)
[N40].

## 1. Background

**Laws.** Claude Code, an AI assistant and not a person, checked all 50 states and the District of Columbia for a
statute, or a binding state rule, that stops a public school from taking away recess (or play time, or physical
activity) as a punishment. It used official sources: the legislature's code site, the official administrative code, or the state department of education. For a few states whose official rule page would not open on December 28, 2026, it read a public copy instead (Cornell or oregon.public.law). The
result: 7 bans (Hawaii's is department policy, North Carolina's is State Board policy, and West Virginia's is a State Board rule; how North Carolina's is enforced on districts is an open question), 9 limits, 14 states that require recess or a policy but do not
restrict taking it away, 20 with no state law found, and 1 that it could not settle (Alabama) [N30]. Full list with citations
and exact text: `docs/LAWS-RECESS-ALL-STATES.md` and `data/laws/recess-withholding-states.csv`.

The four states in this draft:

| State | Law | What it says, in short |
|---|---|---|
| California | Education Code § 49056 (added by SB 291, 2023) | Limits withholding recess as discipline; it replaced § 44807.5, repealed Jan 1, 2024 |
| Illinois | 105 ILCS 5/27-715(e) (was § 27-6.3; renumbered by P.A. 104-391) | Limits withholding play time |
| Minnesota | Minn. Stat. § 121A.611(c)–(d) | Limits recess detention to narrow cases; no withholding for unfinished schoolwork |
| Oklahoma | 70 O.S. § 11-103.9(D) (SB 1481, 2026) | "No student shall be prohibited from participating in recess as a form of discipline." Full-day K–5, from July 1, 2026 |

I also check one California discipline law, suspension for willful defiance (Education Code §§ 48900(k), 48901.1),
because handbooks list it in the same consequence tables. Links to each official law page are in `docs/SOURCES.md`.

**Health guidance.** The American Academy of Pediatrics 2026 policy statement "The Crucial Role of Recess in School"
(doi:10.1542/peds.2026-077025) describes the benefits of recess and recommends that it not be withheld for academic or
punitive reasons. It is health guidance, not a statute. A committee analysis of SB 291 in the California Assembly
cites a Gallup poll in which 77% [N49] of principals reported taking recess away as punishment [VERIFY: seen in search
results only; open the analysis and the original poll before quoting].

**Gap.** Laws say what schools may not do. Handbooks are where schools tell families what they will do. Others
have read school rules at scale. The ACLU of Texas reviewed the 2022-23 dress codes of 1,178 [N67] of the state's 1,207 [N67]
districts, then compared 2023-24 codes (for some districts, the most recent earlier one) with the state's CROWN Act. Researchers have analyzed the text of about 15,000 [N67]
school handbooks (Brodnax, 2024 talk) and of handbooks from 802 [N67] charter schools (Brown and Malloy, 2025). I have not
found a study that checks handbooks against state recess laws. [VERIFY: a literature search with the collaborators is still
needed.] A UC Nutrition Policy Institute team holds an NIH grant to
study California's recess law using bell schedules (ucanr.edu, linked in `docs/SOURCES.md`); handbook text could be a
second measure next to schedules.

## 2. Data

**Finding schools.** Each state's public school directory gives the list of schools and their websites: the California
Department of Education public school file, the Illinois, Minnesota and Oklahoma state school files. For California,
NCES school and district ids come from the same CDE file (its NCESDist and NCESSchool columns); Illinois and Minnesota
rows carry NCES ids from their state files; Oklahoma's file has none, so its NCES columns are empty [N41]. The crawler
looks on each school's and district's site for a handbook (a student, parent or family handbook, or a code of conduct),
saves the file once, turns it into text page by page, and keeps the saved copy so a quote can be checked against what
I read, not against a page that may have changed later.

**Counts.** Data dates are November 26, 2026 (California, Illinois) and November 28, 2026 (Minnesota, Oklahoma) [N8].

| State | Schools in directory | Documents read as text | Files in the release (distinct) | School × file rows |
|---|---:|---:|---:|---:|
| California | 7,680 | 1,291 | 1,305 | 5,397 |
| Illinois | 2,537 | 388 | 376 | 1,246 |
| Minnesota | 595 | 296 | 283 | 645 |
| Oklahoma | 1,020 | 107 | 98 | 253 |
| **All** | **11,832** | **2,082** | **2,062** | **7,541** |

Sources: N1, N9, N42, N43. "Documents read as text" is the site's count of document groups kept in each state's output; the
release counts byte-identical files, so the two columns differ a little. (Counted from the release files, 122 of the
2,062 have a clear finding, not 120 of 2,082 [N57].) One district handbook is often shared by many
schools: 6,174 of the 7,541 rows are district files and 1,367 are school files [N44].

**A national frame (not yet read for this paper).** For a national view I drew a stratified random sample of 1,000
regular local school districts from the NCES Common Core of Data (12,835 districts with a pre-K to grade 5 school in
the frame; 16 strata of Census
region × locale; fixed seed). 399 of the 1,000 had a handbook I could read [N45, N46]. That sample is described in
`docs/NATIONAL.md`. It asks a simpler question (does the handbook say recess can be taken away?) and is not part of the
results below.

## 3. Method

1. **Rule cards.** Each law is written as a rule card: the official law text with its link, the grades and school
   years it covers, and the exceptions it allows. Cards are checked against the official page before they go live.
2. **Find passages (code).** Code picks the few passages in each handbook that could matter for a law, using the law's
   words and the school's grades. Most of a handbook is never sent to the AI.
3. **AI reads passages.** A small language model (`claude-haiku-5-5`) [N24] fills in a short structured form for each
   passage: does it allow the practice, for which grades, is there an exception.
4. **Code decides.** Code checks the form. The quote must appear word for word in the saved text; the school's grades
   and the handbook's school year must fall under the law; nothing nearby may state the opposite or an exception; the
   quote may not contain an email address or phone number. All checks pass → *clear*. One cannot be confirmed →
   *possible*. A check fails → nothing is shown.
5. **Two blind readers.** Every clear finding was read again, mixed in with other passages (three for each clear one
in California, Minnesota
   and Oklahoma, about one in Illinois) [N48], by two
   AI readers who could not see the engine's answer: fresh Claude sub-agents and Codex (a different model family).
   A finding stays clear only if both say "conflict"; otherwise it is shown as possible with a note.
6. **Blind answer keys.** For accuracy, each law has a fixed set of passages split into practice and hidden (frozen)
   parts. AI answer keys labeled the hidden passages without seeing the engine's answers; for California recess a
   person also labeled practice passages blind. The engine's saved answers are scored afterwards; scoring makes no AI calls.

Cost: all California and Illinois reading, test runs included, cost $2.86 in AI calls, about $0.0017 per handbook [N25,
N26]. That covers the engine only, not the two blind readers or the answer keys.

## 4. Validation

All intervals are 95% Wilson intervals. They treat the items as a simple random sample. That is not quite true here
(handbooks were found, not drawn, and some share a district), and they do not include labeling error. "Can't tell"
labels are left out of precision. Precision = of the passages the
engine called clear, the share the key also calls conflict.

**Accuracy of clear calls (hidden set; the person row is practice passages only).**

| Law | Key | Clear calls right | 95% interval | Recall |
|---|---|---|---|---:|
| CA recess | Claude/planner (AI; not fully blind) | 20 of 21 (95%) | 77–99% | 71% |
| CA recess | Codex (AI, blind) | 18 of 20 (90%) | 70–97% | 75% |
| CA recess | Person (blind; practice set only) | 6 of 6 (100%) | 61–100% | 55% |
| CA defiance | Claude (AI) | 8 of 8 (100%) | 68–100% | 42% |
| CA defiance | Codex (AI) | 8 of 8 (100%) | 68–100% | 35% |
| IL recess | Claude (AI) | 22 of 22 (100%) | 85–100% | 79% |
| IL recess | Codex (AI) | 21 of 22 (95%) | 78–99% | 81% |

Sources: N10–N16. Recall is low on purpose: the checks are built to avoid false alarms, so the counts are probably too
low. The
defiance card has only 8 clear calls on its hidden set, below its own minimum of 10 [N17]. The two answer keys agree
with each other on 84% of CA recess passages (kappa 0.72), 93% of CA
defiance (0.81) and 94% of IL recess (0.88), on 100, 100 and 80 passages [N18].

**The two blind readers.** On 550 California and Illinois passages they agreed 82% of the time (Cohen's kappa 0.69);
on 52 Minnesota passages 94% (0.85); on 28 Oklahoma passages 89% (0.74) [N19]. Of 481 clear findings published before
this step, both readers said conflict on 382 (79%); the number of handbooks with a clear finding in California and
Illinois fell from 145 to 106 [N20].

**Spot checks against the full files (by an AI assistant, not a person).** Claude Code, an AI coding assistant,
downloaded the live files again (all but one Minnesota file, which could not be reached) and read the text around
samples of clear quotes [N21]. The samples were not random, and
all three checks came before the two-reader step:

| Sample | Read | Real | Not real | Unclear | Real, of those decided |
|---|---:|---:|---:|---:|---|
| Illinois: 10 strongest quotes + 1 | 11 | 9 | 1 | 1 | 90% (60–98%) |
| California defiance: 12 hidden-set + 7 practice passages | 19 | 12 | 4 | 3 | 75% (51–90%) |
| Minnesota: strongest quote in each of 13 handbooks | 13 | 6 | 2 | 5 | 75% (41–93%) |

No person has checked the published findings one by one; the release marks every row `checked_by_person = false` [N63].

**Plain AI baseline.** The same model, given the passage and the exact law text but none of the code checks, was
right on 24 of 25 CA recess clear calls (planner key) and 25 of 26 IL recess (Claude key); By the Book was 20 of 21 and
22 of 22 on the same keys. On both laws the 95% intervals overlap [N22]. On 20 whole handbooks, plain AI with the law
found all 10 known handbooks, but 34 of its 36 quotes were on the page it named and it flagged 6 of 10 clean
handbooks; By the Book found 10 of 10, 12 of 12 quotes on the page, and flagged 0 of 10 clean ones [N23]. By the
Book's 10 of 10 and 0 of 10 are true by
construction, because its own findings chose the two groups, and most of plain AI's flags on clean handbooks were about
recess minutes, which By the Book does not check [N64]. In real use, By the Book's cost per handbook (all its laws,
test runs included) was about a ninth of plain AI's
measured cost for one law on those 20 handbooks [N26]; on the 100 handbooks below,
plain AI cost less, $0.0066 each [N56], so the gap depends on the handbooks. By the Book's figure leaves out the two
blind readers. The honest reading: on single passages I found no clear difference in
accuracy. The code checks make the output checkable (exact quote, exact page). The next test looks at whole handbooks.

**Traps.** Of 32 written trap passages, 30 come out right. The two failures are exceptions stated later in the same
document [N27].

**Every agreed hidden passage.** Over all 240 hidden passages where both answer keys agree, the engine was right on
212, missed 18, gave 1 false alarm, and left 9 as "needs a person to check" [N28].

**A new test on 100 whole handbooks.** This compares By the Book's full pipeline (engine, code checks and the two blind
readers) with one pass of plain AI. None of these handbooks was in the accuracy answer keys or the 20-handbook test, and
nothing was tuned on them. They were not new to every step, though: all 29 of By the Book's flagged sentences here had
already passed the
two blind readers, which is why they were published as clear. For 28 the readers saw the same sentence; the other appears
to have been covered by a near-identical sentence from another handbook [N65].

*Design.* A script with a fixed seed picked 100 handbooks, 73 from California and 27 from Illinois. In 23, By the Book
had already published a clear recess finding ("known": every unused handbook that had one); in 77 it had no recess
finding of any level ("clean") [N50]. By the Book's published answers were used as they were. Plain AI
(`claude-haiku-5-5`, the same model the engine uses to read) got the exact law text and the whole handbook. Two AI
answer keys (`claude-sonnet-5-5`, `claude-opus-5-5`), which never saw either system's output, listed the conflicting
sentences on the pages that mention recess or play time, plus any page either system had pointed to (without being told
which). All prompts were frozen before the run. The main result counts a sentence as a conflict only when both keys say
so, and counts only recess taken away as punishment. Flags on a sentence the keys disagree on or are unsure about, or on
another part of the law, count as neither right nor wrong: that leaves out 1 of By the Book's 29 flags and 73 of plain
AI's 147 [N51].

| Measure (both keys agree) | By the Book | 95% interval | Plain AI with the law | 95% interval |
|---|---|---|---|---|
| Precision: flags that were right | 28 of 28 (100%) | 88–100% | 45 of 74 (61%) | 49–71% |
| Recall: conflicts found | 28 of 44 (64%) | 49–76% | 40 of 44 (91%) | 79–96% |
| Handbooks with no conflict, wrongly flagged | 0 of 70 (0%) | 0–5% | 17 of 70 (24%) | 16–35% |
| Handbooks right | 92 of 100 (92%) | 85–96% | 82 of 100 (82%) | 73–88% |
| Quote found on the page it named | 29 of 29 (100%) | 88–100% | 141 of 147 (96%) | 91–98% |

Sources: N51–N53. "Handbooks right" means at least one real conflict was flagged, or, if there was none, nothing was
wrongly flagged.

*The mix matters.* The same results split by group [N55]:

| | Known (23) | Clean (77) |
|---|---|---|
| By the Book: flags right | 28 of 28 | no flags |
| By the Book: conflicts found | 28 of 35 | 0 of 9 |
| Plain AI: flags right | 35 of 36 | 10 of 38 |
| Plain AI: conflicts found | 32 of 35 | 8 of 9 |

By the Book finds nothing in the clean group by definition. Because known handbooks make up 23 in 100 here and far fewer
in the full data, recall over all handbooks could be well below 64%, and plain AI's precision could be below 61%.

*Paired tests (exact two-sided McNemar) [N54].* On handbooks, By the Book alone was right on 17 and plain AI alone on 7:
**p = 0.064, not significant at 0.05**. With one key at a time the answer changes: p = 0.011 with the first key, 0.087
with the second. On single conflicts, plain AI found 12 that By the Book missed and By the Book found none that plain AI
missed: p < 0.001. So this test shows a trade: By the Book raises far fewer false alarms, and plain AI finds more. It
does not show that either one is better per handbook.

*What it says about the counts in Section 5.* Both keys found at least one conflict in 7 of the 77 "clean" handbooks (9%,
95% interval 4–18%) [N55]. These hold the 9 missed conflicts
in the split above. Recall was 21 of 29 in California and 7 of 15 in
Illinois [N55]. The published recess counts for these two states are
therefore probably too low.

*Limits of this test.*

- Both keys are AI models from the same company as the engine's reading model, so they may share blind spots. No person
  or lawyer has checked them. The two keys' lists differ on 116 items, which are saved for a person to label [N54].
- The two groups were chosen from By the Book's own findings. That favors By the Book, and 23 in 100 is far more
  handbooks with a finding than in the full data, so these are not estimates for all handbooks. "Clean" handbooks also
  had to use the word "recess".
- Handbooks where By the Book had only a "possible" recess finding are in neither group, so its least certain cases are
  not tested.
- By the Book's 28 of 28 is partly built in: its flags had already passed two AI readers. It is not an independent
  estimate of precision.
- I planned about 40 "known" handbooks; only 23 were left after the ones in my accuracy answer keys were taken out [N50].
- One handbook can hold several conflicts, so the test on single conflicts is somewhat too sure of itself.
- It covers two states and one kind of rule. Minnesota, Oklahoma and willful defiance are not in it.

## 5. Results

**Recess: share of handbook files with at least one clear finding.** The unit is a distinct handbook file in the
release. The denominator is the files the law was checked against, meaning the law covers the school's grades and the
handbook's school year [N62].

| State | Files checked | With a clear recess finding | Share | 95% interval |
|---|---:|---:|---:|---|
| California | 1,200 | 60 | 5.0% | 3.9–6.4% |
| Illinois | 370 | 30 | 8.1% | 5.7–11.3% |
| Minnesota | 276 | 9 | 3.3% | 1.7–6.1% |
| Oklahoma | 68 | 5 | 7.4% | 3.2–16.1% |
| **All four** | **1,914** | **104** | **5.4%** | **4.5–6.5%** |

**California willful defiance**, a different law, on the same 1,200 files: 20 have a clear finding (1.7%, 1.1–2.6%)
[N62]. Two files have both kinds.

**The site's headline count** uses another unit and both California laws: documents with any clear finding, out of all
documents I pulled the text from, including those no law was checked against [N1–N7].

| State | Documents read as text | With a clear finding (any law) | Share | 95% interval |
|---|---:|---:|---:|---|
| California | 1,291 | 76 | 5.9% | 4.7–7.3% |
| Illinois | 388 | 30 | 7.7% | 5.5–10.8% |
| Minnesota | 296 | 9 | 3.0% | 1.6–5.7% |
| Oklahoma | 107 | 5 | 4.7% | 2.0–10.5% |
| **All four** | **2,082** | **120** | **5.8%** | **4.8–6.8%** |

**Findings in the release.** One row is one flagged sentence at one school, so a district handbook used by 12 schools
gives 12 rows. There are 861 rows [N31–N35]. The last two columns count each sentence once per file and page [N66].

| State | Rows | Clear | Possible | Distinct clear sentences | Distinct possible |
|---|---:|---:|---:|---:|---:|
| California | 667 | 292 | 375 | 98 | 119 |
| Illinois | 136 | 89 | 47 | 44 | 25 |
| Minnesota | 43 | 14 | 29 | 10 | 17 |
| Oklahoma | 15 | 6 | 9 | 5 | 3 |

"Possible" means a check could not be confirmed or the two readers did not both agree; it is not a finding of conflict and
should not be counted as one.

**Per passage the AI reader read** (each passage counted once even if many schools share it; the engine's own call,
before the two-reader step):

| Law | Passages read | Clear | Possible | Can't tell | None |
|---|---:|---:|---:|---:|---:|
| CA recess (§ 49056) | 803 | 152 (19%) | 32 | 89 | 530 |
| CA willful defiance (§ 48900(k)) | 833 | 49 (6%) | 39 | 97 | 648 |
| IL play time (§ 27-715) | 297 | 88 (30%) | 7 | 15 | 187 |
| MN recess (§ 121A.611) | 417 | 25 (6%) | 4 | 38 | 350 |
| OK recess (§ 11-103.9(D)) | 57 | 10 (18%) | 0 | 3 | 44 |

Source: N29. These passages were already picked by code as likely to matter, so the shares are not rates for whole
handbooks.

**By district locale and size (descriptive, not causal).** I joined the handbooks to the 2024–25 NCES Common Core of Data
and EDGE locale files. 815 of the 816 districts with a handbook in the release matched [N58]. The unit here is a
district, not a handbook: a district counts if at least one of its handbooks has a clear finding.

| Four states pooled | Districts | With a clear finding | Share | 95% interval |
|---|---:|---:|---:|---|
| *Locale* | | | | |
| City | 144 | 18 | 12.5% | 8.1–18.9% |
| Suburb | 262 | 26 | 9.9% | 6.9–14.1% |
| Town | 108 | 17 | 15.7% | 10.1–23.8% |
| Rural | 301 | 36 | 12.0% | 8.8–16.1% |
| *Enrollment, 2024–25* | | | | |
| Under 1,000 | 353 | 44 | 12.5% | 9.4–16.3% |
| 1,000–4,999 | 254 | 25 | 9.8% | 6.8–14.1% |
| 5,000–24,999 | 176 | 22 | 12.5% | 8.4–18.2% |
| 25,000 or more | 32 | 6 | 18.8% | 8.9–35.3% |
| **All** | **815** | **97** | **11.9%** | **9.9–14.3%** |

By state and locale, districts with a clear finding (share, 95% interval):

| State | City | Suburb | Town | Rural |
|---|---|---|---|---|
| California | 17 of 103 (16.5%, 10.6–24.9%) | 20 of 118 (16.9%, 11.2–24.7%) | 7 of 47 (14.9%, 7.4–27.7%) | 16 of 113 (14.2%, 8.9–21.8%) |
| Illinois | 1 of 12 (8.3%, 1.5–35.4%) | 6 of 110 (5.5%, 2.5–11.4%) | 7 of 22 (31.8%, 16.4–52.7%) | 10 of 65 (15.4%, 8.6–26.1%) |
| Minnesota | 0 of 17 (0%, 0–18.4%) | 0 of 27 (0%, 0–12.5%) | 2 of 29 (6.9%, 1.9–22.0%) | 6 of 86 (7.0%, 3.2–14.4%) |
| Oklahoma | 0 of 12 (0%, 0–24.3%) | 0 of 7 (0%, 0–35.4%) | 1 of 10 (10.0%, 1.8–40.4%) | 4 of 37 (10.8%, 4.3–24.7%) |

Sources: N59, N60. In the pooled table, all the locale intervals overlap and so do all the size intervals. Within states,
the one pair that does not overlap is Illinois towns against Illinois suburbs; that is 7 and 6 districts, picked out
after looking at many groups, so it is a question for later and not a result. Three cautions: the pooled rows mix states
with different laws (California is checked
for two, so willful defiance counts here too), larger districts can have more handbooks and so more chances to have
a finding, and these are the districts whose handbooks I could find, not a sample of all districts.

**Old law still printed.** 14 California handbooks (used by 34 schools) still cite § 44807.5, the recess rule repealed
on January 1, 2024; 8 of them print the old rule (30 schools). 11 of the 14 are
for a school year after the repeal [N36]. No Illinois handbook of 376 cited the old section
number § 27-6.3 [N37].

## 6. Limits

- **Coverage.** Only handbooks I could find and read are in the data. 11,832 schools are in the four directories, and
  far fewer have a handbook here [N9]. Schools with no handbook online, or only scanned pages, are missing, and they
  may differ from the rest.
- **Posted-handbook bias.** Schools that post a handbook may be larger, better resourced or more likely to be
  districts with a shared file. A district file counts once per handbook, not once per school.
- **Written, not done.** The data records what handbooks say, not what staff do. A law professor who read three
  findings pointed out that a handbook which only lets staff use a penalty at their discretion may never use it that
  way in practice [N47].
- **AI readers.** Both blind readers and most answer keys, including both keys in the
  100-handbook test, are AI models. So were the spot checks. Reader one is the same family as the engine's
  reading step, so they may share blind spots. Only the California recess passages have a person's key.
- **Missed findings.** The engine favors few false alarms over finding everything. In the 100-handbook test it
  found 28 of 44 agreed conflicts [N51], so the California and Illinois recess
  shares in Section 5 are probably too low.
- **Small test sets.** Passage precision rests on 6 to 22 clear calls per key, and whole-handbook precision on 28
  flags;
  intervals are wide.
- **Too few findings in two states.** Minnesota (9 handbooks) and Oklahoma (5) have too few findings for state-level
  comparisons, and their cards have not been tested on a hidden set yet. Oklahoma's law only covers handbooks from 2026–27.
- **Context.** A passage is read on its own; an exception on another page can be missed (the two trap failures).
- **A snapshot.** Handbooks change. Every row has a read date and a saved copy.
- **Not legal advice.** A finding means "this text appears to conflict with this law as I read it". It is never a legal
  conclusion about a school, and it says nothing about intent or who is responsible. No school has been asked to confirm or
  correct a finding yet; all are marked open and none fixed [N38].

## 7. Questions I would like to work on with the UC and Johns Hopkins teams

1. **Handbooks versus schedules.** Does a school whose handbook allows taking recess away also schedule less recess?
   The UC team's bell-schedule data and this dataset share NCES ids for California.
2. **Who has these rules?** Section 5 has a first descriptive look at district size and locale. Is the share linked to
   poverty (free and reduced price meals), charter status or the share of students of color, once state is taken into
   account? NCES publishes meal counts by school, not in the district files I joined; the release has NCES school ids
   for California, Illinois and Minnesota, so they can be added.
3. **Change over time.** Did handbooks change after California's 2024 law and Illinois's law? The oldest saved copy I have
   with a flagged recess sentence is from September 2024, after California's law took effect, so this needs older copies
   from the Internet Archive [N39].
4. **Recess minutes.** Do handbooks that print recess minutes also print ways to take them away, and how many minutes?
5. **States with and without laws.** Using the 51-row law list and the national district sample, do handbooks in
   states with a ban or limit print the practice less often than states with no law?
6. **Ask the schools.** With the teams' guidance, a short, polite letter to a sample of schools could ask whether a
   flagged rule is still used, which tests "written versus done".

## 8. Data and code availability

The dataset (findings, a school × handbook table as the denominator, a school × law panel, the 51-row state law list,
codebook, `MANIFEST.json` and SHA-256 sums) is version **1.2.5**, with a release date of December 28, 2026 [N40]. Its home
is **https://getbythebook.vercel.app/data**. 1.2.0 added
the state law list. 1.2.1 took out 3 spam ads that had been counted as one school's handbooks (2,065 files became
2,062); no finding changed. 1.2.2 changed words only. 1.2.3 took out one possible finding,
shown at 11 schools, that came from a child-care program booklet and not a school handbook. 1.2.4 checked the
state law list again and moved Alabama from "none found" to "could not settle"; no finding or handbook count changed. 1.2.5 added
the text of North Carolina's State Board policy and moved that state from "could not settle" to a ban. Every
count in this draft is from 1.2.5 [N61].

**Cite as:** By the Book contributors. *By the Book research dataset: public school handbook sentences that appear to
conflict with state law (California, Illinois, Minnesota, Oklahoma)*, version 1.2.5, December 28, 2026.
https://getbythebook.vercel.app/data. License: CC BY 4.0 [N61]. Please also give the read dates you used.

Two things used in this draft are not inside the 1.2.5 zip: the district table (`data/derived/district-demographics.csv`,
an add-on file for the same page) and the 100-handbook test (`data/bench/whole-handbook-v2/`: picks, prompts, scores and the
key disagreements). Both are in the project repository; on December 23, 2026 neither was in the public copy yet.

Rebuild the files with `npx tsx --conditions=react-server research/dataset/build.ts`; rebuild the passage and 20-handbook
accuracy numbers with `npm run reproduce`; re-check 15 hidden-test passages [N28] with `npm run eval` (no API key needed).
The 100-handbook test is scored by `npx tsx scripts/whole-v2.ts score`, which needs the saved AI answers and handbook text;
those are kept outside the repository, so for now an outside reader can check its scores but not re-run them. The district
table is rebuilt by `npx tsx pipeline/demographics/descriptive.ts`.

## Appendix A. Where every number comes from

All paths are in the By the Book repository. Values read on December 23, 2026 (N30, N31, N40 and N61 updated December 28, 2026) from `next` at
`2a231b7f8`. Shares and intervals were computed with the Wilson formula in `research/validation/stats.ts`.

| # | Value in this draft | File → field |
|---:|---|---|
| N1 | Text pulled from 2,082 documents (1,291 + 388 + 296 + 107) | `public-data/live/index.json` and `public-data/live/states/{il,mn,ok}/index.json` → `counts.handbooksRead` |
| N2 | 120 with a clear finding (76 + 30 + 9 + 5) | same four files → `counts.handbooksWithConflict` |
| N3 | 5.8% (4.8–6.8%) | Wilson on 120 / 2,082 |
| N4 | CA 5.9% (4.7–7.3%) | Wilson on 76 / 1,291 |
| N5 | IL 7.7% (5.5–10.8%) | Wilson on 30 / 388 |
| N6 | MN 3.0% (1.6–5.7%) | Wilson on 9 / 296 |
| N7 | OK 4.7% (2.0–10.5%) | Wilson on 5 / 107 |
| N8 | Data dates 2026-11-26 (CA, IL), 2026-11-28 (MN, OK) | same four files → `dataDate` |
| N9 | Schools in directory 7,680 / 2,537 / 595 / 1,020 (11,832) | same four files → `counts.schools` |
| N10 | CA recess planner key 20/21, 95%, 77–99%, recall 71% | `public-data/research/validation.json` → `engineVsKeys` (recess-punishment, planner) |
| N11 | CA recess Codex key 18/20, 90%, 70–97%, recall 75% | same → (recess-punishment, codex) |
| N12 | CA defiance 8/8 on both keys, 68–100%, recall 42% / 35% | same → (defiance-suspension, claude / codex) |
| N13 | IL recess Claude 22/22, 85–100%, recall 79% | same → (il-recess, claude) |
| N14 | IL recess Codex 21/22, 95%, 78–99%, recall 81% | same → (il-recess, codex) |
| N15 | Person key 6/6, 61–100%, recall 55% | same → (recess-punishment, human) |
| N16 | Planner key not fully blind; Codex key blind | same → `blind` fields; `docs/DATASET.md` (42 of 150 planner labels relabelled after results) |
| N17 | Defiance below its minimum of 10 clear calls | `public-data/live/bench-defiance-suspension.json` → `gate`; `docs/CLAIMS.md` row 8 |
| N18 | Key agreement 84% / 0.72, 93% / 0.81, 94% / 0.88 | CA recess and IL: `validation.json` → `benchKeyAgreement` (0.84 / 0.717, 0.938 / 0.879). Defiance: computed from `bench/defiance2/labels-claude.csv` and `labels-codex.csv` (93 of 100, kappa 0.8148), the set scored in N12; `benchKeyAgreement` lists the older `bench/defiance` set (0.825 / 0.486) |
| N19 | 550 / 52 / 28 passages; readers agree 82% (0.69), 94% (0.85), 89% (0.74) | `validation.json` → `censusReaders` (`rows` 550 / 52 / 28; 0.822 / 0.688, 0.942 / 0.847, 0.893 / 0.742) |
| N20 | 481 → 382 clear findings (79%); 145 → 106 handbooks | `docs/CENSUS.md` → "The three numbers" and "What the site shows now" |
| N21 | Spot checks IL 9/10, CA defiance 12/16, MN 6/8 with intervals; who read them | `validation.json` → `handChecks` (HANDCHECK-il, -defiance, -mn); each `docs/HANDCHECK-*.md` says "Checked by Claude Code", Nov 27, 2026 |
| N22 | Plain AI with law 24/25 (CA) and 25/26 (IL); By the Book 20/21 and 22/22; intervals overlap | `public-data/live/baseline.json` → `passages[]`; `docs/CLAIMS.md` rows 10–11 |
| N23 | 20 whole handbooks: BtB 10/10, 12/12, 0/10; plain AI with law 10/10, 34/36, 6/10 | `baseline.json` → `handbooks.rows` |
| N24 | Model `claude-haiku-5-5` | `baseline.json` → `model`; `docs/CLAIMS.md` row 18 |
| N25 | $2.86 for 1,679 CA and IL documents | `index.json` + `states/il/index.json` → `aiSpendUsd` (2.7663 + 0.0974) |
| N26 | $0.0017 vs $0.0156 per handbook (about 1/9) | `baseline.json` → `scale[]` (0.001703, 0.015553) |
| N27 | Traps 30 of 32 | `validation.json` → `traps` |
| N28 | 15 eval passages; 240 agreed hidden passages: 212 right, 18 missed, 1 false alarm, 9 to a person | `docs/EVAL.md`; `npm run eval` last line; `docs/CLAIMS.md` row 22 |
| N29 | Per-passage table (803/152/32/89/530 … 57/10/0/3/44) | `public-data/live/calls.json` → `laws[]` |
| N30 | Law types BAN 7, LIMIT 9, POLICY_ONLY 14, NONE 20, UNCLEAR 1 (51 rows) | `data/laws/recess-withholding-states.csv` → `type`; `docs/LAWS-RECESS-ALL-STATES.md` → Counts |
| N31 | 861 findings in release 1.2.5, the same as 1.2.3 and 1.2.4 (1.1.0 had 1,011; 139 were removed after a hand read; 1.2.0 to 1.2.2 had 872; 11 more were removed because the file is a child-care booklet) | `public-data/research/MANIFEST.json` → `findings.csv` rows |
| N32 | CA 667 findings (292 clear, 375 possible) | `MANIFEST.json` → `findings-ca.csv` rows; `docs/METHODS.md` data table |
| N33 | IL 136 (89, 47) | same → `findings-il.csv`; `docs/METHODS.md` data table |
| N34 | MN 43 (14, 29) | same → `findings-mn.csv`; `docs/METHODS.md` data table |
| N35 | OK 15 (6, 9) | same → `findings-ok.csv`; `docs/METHODS.md` data table |
| N36 | 14 CA handbooks / 34 schools cite § 44807.5; 8 print it / 30 schools; 11 for a school year after the change | `public-data/live/deadlaw.json` → `totals[0]` (`handbooksYearAfterChange` 11); `docs/CLAIMS.md` row 15 |
| N37 | 0 of 376 IL handbooks cite § 27-6.3 | `deadlaw.json` → IL total (`handbooks` 0, `handbooksScanned` 376) |
| N38 | 0 marked fixed, all states | the four index files → `counts.handbooksFixed` |
| N39 | Oldest saved copy with a flagged recess sentence: 2024-09-14 | `public-data/live/history/*recess*.json` → earliest `firstSeen` (`ca_a937ce54dce6ba5c_recess-punishment_p13_499bf89221.json`) |
| N40 | Version 1.2.5, release date 2026-12-28 | `public-data/research/MANIFEST.json` → `version`, `released` |
| N41 | NCES ids from the CDE file; none for Oklahoma | `research/dataset/ca-nces.ts`; `public-data/research/CODEBOOK.md` → `nces_school_id` |
| N42 | Distinct handbook files 1,305 / 376 / 283 / 98 (2,062) | `public-data/research/handbooks.csv` → distinct `handbook_id` per `state` |
| N43 | School × handbook rows 5,397 / 1,246 / 645 / 253 (7,541) | `handbooks.csv` → rows per `state`; `MANIFEST.json` (7,541) |
| N44 | 6,174 district rows, 1,367 school rows | `handbooks.csv` → `handbook_scope` |
| N45 | National frame 12,835 districts; 1,000 drawn; 16 strata | `docs/NATIONAL.md` → "Sources and frame counts", "Sample allocation" |
| N46 | 399 of 1,000 districts with a readable handbook | `docs/NATIONAL.md` → "Accelerated crawl inventory" |
| N47 | Law professor: handbooks only authorize penalties at staff discretion, so they may not be used in practice (paraphrase) | `docs/FEEDBACK.md` row 3 |
| N48 | Other passages per clear row: CA 333 / 111, IL 58 / 48, MN 39 / 13, OK 21 / 7 | `docs/CENSUS.md` → "The set" and the MN and OK "By engine kind" tables |
| N49 | Gallup: 77% of principals [VERIFY] | `docs/SOURCES.md` → "Numbers we might quote" (snippet only, not opened) |
| N50 | 100 handbooks: 73 CA + 27 IL; 23 known (17 CA + 6 IL) + 77 clean (56 + 21); about 40 known planned | `data/bench/whole-handbook-v2/picked.json` → `allocation`, `target`, `pools`; `results.json` (same folder) → `handbooks`, `models`; prompts and key pages: `prompts.json`; method: `README.md` |
| N51 | Precision 28/28 (87.9–100%) vs 45/74 (49.4–71.1%); recall 28/44 (48.9–76.2%) vs 40/44 (78.8–96.4%); flags made 29 vs 147, not counted 1 vs 73 | `data/bench/whole-handbook-v2/results.json` → `tables` (key `agreed`, scope `recess`, group `all`) → `systems`; not counted = `other` + `unsure` (0 + 1; 8 + 65) |
| N52 | Wrongly flagged 0/70 (0–5.2%) vs 17/70 (15.8–35.5%); handbooks right 92/100 (85.0–95.9%) vs 82/100 (73.3–88.3%) | same table → `cleanFlagged`, `handbooksCorrect` |
| N53 | Quotes on the named page 29/29 (88.3–100%) vs 141/147 (91.4–98.1%) | `results.json` → `quotesOnCitedPage` |
| N54 | McNemar: handbooks b = 17, c = 7, p = 0.0639 (agreed), 0.0107 (key A, sonnet), 0.0872 (key B, opus); conflicts b = 0, c = 12, p = 0.0005; 116 items differ | `results.json` → `tables[].byTheBookVsPlain` (scope `recess`, group `all`); `agreement.disagreements`; `disagreements.csv` (116 rows) |
| N55 | 7 of 77 clean handbooks with an agreed conflict (4.5–17.6%); split by group; recall CA 21/29, IL 7/15 | `results.json` → `tables` (key `agreed`, scope `recess`; groups `known`, `clean`, `CA`, `IL`) → `precision`, `recall`, `positives`; Wilson on 7 / 77 |
| N56 | Plain AI $0.0066 per handbook in the 100-handbook test | `results.json` → `coverage.plainAi.usdPerHandbook` (0.006570) |
| N57 | 122 of 2,062 distinct files with a clear finding (78 + 30 + 9 + 5) | `public-data/research/handbooks.csv` → distinct `handbook_id` with `findings_clear` > 0 |
| N58 | 815 of 816 districts matched (381/381, 209/209, 159/159, 66/67) | `docs/data/district-demographics-codebook.md` → "Join rate per state", "Unmatched districts" |
| N59 | Pooled locale and size table | `docs/data/district-demographics-descriptive.md` → "All live states pooled"; total 97/815 (9.9–14.3%) from `data/derived/district-demographics.csv` → `in_handbook_dataset`, `handbooks_with_clear_finding` > 0 |
| N60 | State × locale table | same file → "By state" |
| N61 | What changed in 1.2.0 to 1.2.5; citation and license | `docs/DATA-CHANGELOG.md` → 1.2.0, 1.2.1, 1.2.2, 1.2.3, 1.2.4, 1.2.5; `public-data/research/CITATION.cff`; `MANIFEST.json` → `license` |
| N62 | Recess files checked 1,200 / 370 / 276 / 68 (1,914), clear 60 / 30 / 9 / 5 (104); defiance 20 of 1,200; 2 files with both | `public-data/research/handbooks.csv` → distinct `handbook_id` whose `laws_checked` lists the law; `findings.csv` → distinct `handbook_id` with `decision` = clear, by `rule_id`; Wilson |
| N63 | No finding checked by a person | `findings.csv` → `checked_by_person` (`false` in all 861 rows) |
| N64 | 10 of 10 and 0 of 10 by construction; most plain-AI flags on clean handbooks are about minutes | `docs/BASELINE.md` → round tables and the scope note |
| N65 | All 29 flagged sentences are marked confirmed by both readers; 28 (in 22 of 23 known handbooks) match a two-reader passage word for word, both readers "conflict" on all 28 | `findings.csv` → `reader_agreement`; `data/bench/whole-handbook-v2/picked.json` → `docs[].known`, matched by quote to `bench/census/live/to-label.csv`; `labels-claude.csv`, `labels-codex.csv` (same folder) |
| N66 | Distinct sentences: clear 98 / 44 / 10 / 5, possible 119 / 25 / 17 / 3 | `findings.csv` → distinct (`handbook_id`, `page`, `quote`) per `state` and `decision` |
| N67 | Close work: 1,178 of 1,207 Texas districts; about 15,000 handbooks; 802 charter schools | The ACLU of Texas, Brown University and Cambridge pages, opened Dec 23, 2026; links in `docs/SOURCES.md` → close work |
