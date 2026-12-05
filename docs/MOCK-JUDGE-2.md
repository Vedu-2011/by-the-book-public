# Mock judges, round 2 (Nov 29, 2026)

Same set-up as [round 1](MOCK-JUDGE-1.md): six fresh AI judges that had never seen the project, three per event.
- **Judge A** skims for 3 minutes and never opens the site.
- **Judge B** is an engineer: the site at 375px, plus the code for 10 minutes (a read-only copy of `next` fbe560910,
  without the round 1 notes).
- **Judge C** is a skeptic hunting for overclaiming. C was not allowed to read the code.

What changed from round 1:
- Each judge got only the write-up (`docs/DEVPOST-arbiter.md` or `docs/DEVPOST-genhacks.md` as on `next` fbe560910),
  the README, and the site.
- The site was the `next` preview, fetched with `vercel curl` (protection bypass, no secret handled by the judge).
  For screenshots, judges used production, which has the same pages: `main` 63d9427fa differs from `next` only in
  bench and docs files, with no app, components or messages changes.
- There were no gallery images, no video script and no video.

The brief is in [docs/mock-judge/round-2/BRIEF.md](mock-judge/round-2/BRIEF.md), and the raw verdicts are in
`docs/mock-judge/round-2/{arbiter,genhacks}-{A,B,C}.md`. I checked the main complaints against the data files
(section 2). Rubrics: Arbiter as worded on its event page (Technical Execution 35%, Innovation & Originality 25%,
Completeness & Polish 25%, Presentation & Demo Clarity 15%); GenHacks 25 each (Impact, Technical execution,
Creativity, Presentation).

## 1. Scores beside round 1

### Arbiter Hacks V1, General track

| Line (max) | A | B | C | Round 2 average | Round 1 average | Change |
|---|---:|---:|---:|---:|---:|---:|
| Technical execution (35) | 28 | 30 | 27 | 28.3 | 26.3 | +2.0 |
| Innovation & originality (25) | 18 | 20 | 18 | 18.7 | 18.7 | 0 |
| Completeness & polish (25) | 19 | 19 | 17 | 18.3 | 15.3 | +3.0 |
| Presentation & demo clarity (15) | 8 | 9 | 8 | 8.3 | 7.0 | +1.3 |
| **Total (100)** | **73** | **78** | **70** | **73.7** | **67.3** | **+6.4** |

### GenHacks (AI track)

| Line (max) | A | B | C | Round 2 average | Round 1 average | Change |
|---|---:|---:|---:|---:|---:|---:|
| Impact (25) | 17 | 18 | 18 | 17.7 | 17.7 | 0 |
| Technical execution (25) | 21 | 21 | 19 | 20.3 | 18.3 | +2.0 |
| Creativity (25) | 18 | 18 | 18 | 18.0 | 18.3 | −0.3 |
| Presentation (25) | 11 | 13 | 12 | 12.0 | 12.0 | 0 |
| **Total (100)** | **67** | **70** | **67** | **68.0** | **66.3** | **+1.7** |

**What went up:** the fixes from round 1 worked.
- /judges loads, the API answers, and the write-ups no longer say "TO ADD".
- Both B judges found the code matches the claims ("AI can veto but cannot alone publish clear").
- B counted 658 commits from Nov 25 to Nov 29.
- Three judges checked the Capri sentence on page 31 of the real PDF, and two also checked the Compton repealed-law
  sentence. Both were word for word.
- Arbiter C recomputed all six Wilson intervals and found them correct.

**What held the scores down:**
1. **The write-ups' numbers are from before the law fix.** They say 154 (California 112, Illinois 42); the site and
   the files they cite say 145 (101, 44). Every B and C judge found this. It is the biggest problem in this round.
2. **No video.**
3. **The write-ups are long and hedged, with jargon** ("planner key", "blind Codex key", "by construction").

**What all six remembered after one minute:** the Capri sentence on page 31 beside § 49056. The three judges who
opened the site also remembered the Archive timeline. Nobody remembered a headline number for sure: "I was not sure if
it was 154 or 145" (Arbiter C); "I did not remember a single headline number, because the write-up says 154 and the
site says 145" (GenHacks C).

## 2. Every place a judge was confused or doubted a claim

Quoted from the raw verdicts. "×n" = how many of the six judges raised it.

| What the judge read (quoted) | Where | Who | Checked against the files | Verdict |
|---|---|---|---|---|
| "154 with a clear match (California 112, Illinois 42)" vs home "145 school handbooks appear to conflict" | write-up, README vs site | ×6 (all B, C; A remembered "154") | `public-data/live/index.json` 101, `states/il/index.json` 44, so 145. The write-ups still have the pre-law-fix numbers (docs/COUNTS.md "Law fix"). | **Real.** The write-up cites the very files that contradict it. |
| "75 California recess handbooks, 44 California defiance handbooks", "7 handbooks appear in both" | write-up, README | Arbiter C, GenHacks B, C | Now 74 / 35. GenHacks B counted an overlap of 6. | **Real (stale).** |
| /method word-search table: defiance "37", recess "75", Illinois "42" | /method | GenHacks C | The table's numbers come from the word-search comparison built before the law fix. | **Real (stale page data).** |
| "164 of 642 clear findings" (home, "about 1 in 4") vs /api/v1/stats 344 + 137 = 481 | home | Arbiter C, GenHacks C | `reuse.json` totals: `clearFindings: 642`. It counts something other than the 481 published clear findings (or it was built on older findings). | **Real: unexplained.** |
| "14 of 1,308 scanned handbooks; 8 state the former rule, covering 34 schools" vs /repealed "14 handbooks, used by 34 schools" | write-up vs /repealed, /story | Arbiter C, GenHacks B, C | `deadlaw.json`: scanned 1,308 (not the 1,294 read), 14 handbooks / 34 schools, **8 printing the rule / 30 schools**. | **Real.** The write-up gives the 8 the wrong school count, and 1,308 needs one line of explanation. |
| /repealed headline counts Woodville 2019-20 and Sequoia 2022-23 handbooks as "still print" a rule repealed Jan 1, 2024 | /repealed | GenHacks C | The page says only "11 are handbooks for a school year that began after the repeal". | **Real (headline stronger than the evidence).** |
| "These endpoints are not yet deployed on the current production site" | write-up, README | Arbiter B, C, GenHacks A, B, C | `/api/v1/stats` returns 200 on production. | **Real (stale).** |
| "One finding, checked by hand" vs `humanChecked: false` / `checked_by_a_person` false on all 798 rows | home (`messages/en.json` `proofEyebrow`) | Arbiter B, C | The data flag is false. | **Real (wording or data).** Either set the flag for that finding with a real person's check, or change the words. |
| "Some saved law text may be outdated, including the California recess text" | README Limits | GenHacks A, Arbiter A, C | Stale since the law fix (Nov 29): `engine/laws/edc-49056.md` is today's official text. | **Real (stale), and it hurts:** it is the main law of the main example. |
| "By the Book also found 10/10 by construction" | write-up AT A GLANCE | GenHacks A, B, C | — | **Real (unclear).** It reads as "the test was built so it could not miss". |
| "so the comparison does not show that the simple method is uniformly worse" | write-up AT A GLANCE | GenHacks A, C ("I read it three times") | Plain AI with the law flagged 6 of 10 clean handbooks; By the Book flagged 0. | **Real (self-defeating wording).** |
| "planner key", "blind Codex key", "42 labels revised after seeing results" | write-up | ×6 | — | **Real (jargon).** Same as round 1, not fixed yet. |
| "judge page" links to /story while /judges is "By the Book in 60 seconds" | write-up Presentation | Arbiter A, C, GenHacks A, B, C | — | **Real.** Use one name and one link. |
| "a check-in-progress image with a stubbed local reply and illustrative passage counts" | write-up Presentation | GenHacks A, B, C | — | **Real.** It makes judges doubt that /check works. |
| "8,574 … and 21,465 …; these separate year totals do not show a link to handbook wording" | write-up "More current evidence" | GenHacks A, Arbiter A | — | **Real (a number, then a line saying it proves nothing).** |
| "95% Wilson 77.3–99.2%" repeated | write-up, README | Arbiter A, GenHacks A | Correct (Arbiter C, GenHacks C recomputed it). | **Not wrong, but unexplained.** It needs one plain sentence. |
| Precision leaves out clear calls the key marked "unclear": 18/20 is really 18 of 23 confirmed; person set 6 of 7 | write-up, /method | GenHacks C | `bench.json`: the frozen Codex key has 23 clear calls (18 conflict, 2 not, 3 unclear). | **Real (framing).** Report both. |
| Recall is never stated (about 55–75%, e.g. 20 of 28) | write-up | Arbiter C | `bench.json` | **Real (missing number).** |
| /method "Tested on 100 hidden passages", but 89 were scored | /method | GenHacks C | `bench.json`: 11 skipped. | **Real (wording).** |
| The Capri defiance finding is a flattened table row ("B= Defiance of authority R= Conference, … suspension") marked clear | Capri school page | Arbiter B, GenHacks B | Suspension is one option among many in that cell. | **Worth a person's look.** It could be a possible. |
| "Two separate checkers must agree before this is shown" | /story | Arbiter B, GenHacks B, C | Not traced by any judge. The logic check runs beside the site; it does not yet decide what is shown (BOARD: "Nothing on the site's findings changes from the census without the planner and Vedhanth"). | **Check the wording** with the lead: the sentence may claim more than the site does today. |
| Plain-AI "0/10 in round 1" was without the law text: a strawman | write-up | Arbiter C | — | **Fair point.** Lead with the with-law round. |
| Capri PDF is made on request (dompdf, creation date Nov 27), so "page 31" may move | Capri | Arbiter C, GenHacks C | — | **True; it is a limit, not an error.** The saved copy and page picture cover it. |
| Phone: the top nav is cut off at 375px ("Ho…") | production home | Arbiter B | — | **Real (small).** |
| /story phone screenshot: the yellow highlight covered only the first letter of each line | /story | GenHacks B | Likely the highlight animation caught mid-way. | **Check.** |
| "Claude Haiku 5.5" vs "Claude Haiku"; Nov 26 data vs "the November 27, 2026 benchmark" | write-up vs README | GenHacks A | — | **Small.** |
| § 48900(k) summary "may not suspend … kindergarten through grade 12" leaves out the July 1, 2029 end for grades 6–12 | Dixon page summary | GenHacks C | The full law text below it has it. | **Small.** |
| AAP and leginfo links blocked (403 or bot check) | write-up | Arbiter C, GenHacks C | Bot blocks; fine for people. | **Not a fault.** |

## 3. The ten changes that would add the most points

Points are the judges' own estimates, averaged over the judges who named the change and rounded. Anything a skeptic
could call false is at the top.

| # | Change | Criterion it moves | Who | Points (avg) |
|---|---|---|---|---:|
| 1 | **Make every number in the write-ups and README match the live data:** 145 (101 + 44); recess 74; defiance 35; drop "7 overlap" or recount it; 1,294 read (say what the 1,308 "scanned" means); 8 handbooks printing the repealed rule cover 30 schools, not 34. Regenerate them from the same files the site reads, and add one line saying which file and date wins. | Arbiter: Completeness +3, Technical +1–2 · GenHacks: Technical +3, Presentation +1–2 | write-up (Tab 6 / Codex) | +4 to +5 |
| 2 | **Record a 2–2.5 minute video** in Vedhanth's own voice. What it must show is in section 4. | Presentation | Vedhanth + planner | +4 to +6 |
| 3 | **Fix the stale lines:** "endpoints are not yet deployed", "Some saved law text may be outdated, including the California recess text", the stubbed check-flow image (replace it with a real /check run), "judge page" → one name and one link (/judges). | Completeness / Presentation | write-up (Tab 6 / Codex); image: UI (claude-b) | +1 to +2 |
| 4 | **Cut the write-ups in half and remove the jargon.** Lead with the Capri sentence and one number. Write "answer key 1 (made by an AI, not fully blind)" and "answer key 2 (a different AI, blind)", not "planner / Codex key". Explain or drop "by construction". Put the Wilson intervals and key details on /method. Have one "What this can't do" block, not a hedge on every line. | Presentation | write-up (Tab 6 / Codex) | +2 to +3 |
| 5 | **Lead with the clean comparison:** "0 of 10 clean handbooks wrongly flagged, against 6 of 10 for plain AI given the same law; quotes on the cited page 12/12 against 34/36". Delete "does not show that the simple method is uniformly worse". | Creativity / Innovation, Presentation | write-up (Tab 6 / Codex) | +2 |
| 6 | **A bigger person-labelled check, plus recall and "unclear" stated.** 6 clear calls is too few for every B and C judge. Report precision with key-"unclear" rows counted (18 of 23) beside 18/20, and say the recall. The census (both blind readers on all 481 clear findings) is the natural answer once Codex's labels are in. Even 30 passages read by a teacher or lawyer would help. | Technical | engine/bench (lead) + data (census, claude-d) + a person | +2 to +3 |
| 7 | **Fix the home page's numbers that do not tie out:** "164 of 642 clear findings" (the site publishes 481) and "One finding, checked by hand" (the data says nobody checked it). Either rebuild `reuse.json` on today's findings or explain what 642 counts. Either record a real person's check of the Capri finding or change the words. | Completeness | data (Tab 6: reuse.json) + UI (claude-b: messages) | +1 |
| 8 | **Show impact for people:** how many schools and students the 145 handbooks cover; one action a parent can take (a ready-to-send note to the principal with the page and the law); any school that answered. | Impact | UI (claude-b) + data | +2 |
| 9 | **Stale /method word-search table and the /repealed headline:** rebuild the word-search counts on today's findings (37/75/42 are from before the law fix). Count only handbooks for 2024-25 or later in "still print a rule the state repealed", or say so in the headline. | Completeness | data (lead / Tab 6) + UI (claude-b) | +1 |
| 10 | **Small UI and data fixes:** the phone nav cut off at 375px; the /story highlight; a person's look at the Capri defiance table-row finding (maybe possible); the defiance plain summary should mention the July 1, 2029 end for grades 6–12; the "Two separate checkers must agree" wording on /story, checked against what the site does today. | Completeness / Technical | UI (claude-b) + engine (lead) | +0.5 to +1 |

Changes 1, 3 and 7 are things a skeptic can call untrue, so they come first even where polish adds more points. All
of change 1 and most of change 3 are text edits.

## 4. What the video must show (all six agreed on most of it)

1. The problem in 10–15 seconds: a child loses recess as punishment, and the law says that's not allowed.
2. The Capri card, then a click to the real Campbell Union PDF on page 31 with the sentence visible, then § 49056 beside it.
3. The Internet Archive timeline: the sentence was there before and after July 1, 2024.
4. A **live** run of "Check a handbook" on a handbook the site has not seen, with no stub, including a clean or
   "possible" result.
5. Ten seconds on how it works: AI fills a form, code checks the quote, grade and year, and AI can only rule a
   passage out.
6. One plain comparison: a clean handbook the chatbot wrongly flags and By the Book does not.
7. The numbers on screen must match the numbers said and the write-up (145).
8. Spanish and Illinois for a few seconds each. End with what a parent does next. Under 2:30, in his own voice.

## 5. What I did not do

- I did not change any site, data or write-up file. I only wrote this file and `docs/mock-judge/round-2/**`.
- I did not rerun the benchmarks or open the AAP page.
- The judges ran /check only by reading the page. Nobody submitted a handbook, so it made no paid call.
- I did not contact or look up any real judge.
- AI judges are a stand-in. Compare the two rounds and the gaps between judges, not the totals.
