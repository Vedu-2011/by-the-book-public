# Arbiter Hacks V1 (General track): Judge C, the skeptic

What I checked myself on Nov 28, 2026: I fetched getbythebook.vercel.app (home, /story, /method, /il, /school/43693936046536, /judges). I downloaded the Campbell Union PDF and one Internet Archive copy. I did the arithmetic by hand.

## 1. Score table

| Rubric line | Points | Reason |
|---|---:|---|
| Technical execution (35) | 26 | The pipeline is real. I verified the Capri quote word for word on page 31 of an 85-page PDF, and the Jan 2021 Archive copy has the same sentence. But 45 of the 156 headline matches (defiance) have no accuracy test. Illinois has no human labels. The CA test rests on 20 clear calls, and 18/20 is exactly the 90% bar. |
| Innovation & originality (25) | 19 | Putting the quote next to the law, plus the Archive timeline, is a fresh idea and easy to check. The "AI fills a form, code decides" design is good but common. |
| Completeness & polish (25) | 15 | The site is fast and works in two languages, with a map, search and method page. But the main link in the write-up (/judges) is a 404. The repo link 404s for the public, even though the event requires a public repo. The video and the baseline both say "TO ADD". |
| Presentation & demo clarity (15) | 6 | The write-up reads like an internal draft. It has notes-to-self ("Check the live event page… again before entry"), placeholders, relative file links that break on Devpost, and jargon ("planner key", "blind Codex key", "frozen passages"). |
| **Total** | **66 / 100** | |

## 2. What I remembered after one minute

"1,795 handbooks read, 156 appear to conflict with state law". And one real sentence, "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…", shown next to Education Code § 49056 and saved 24 times since 2021. The yellow highlighted quote beside the law is the image that sticks.

## 3. What confused me

- "Planner key", "blind Codex key", "person-labeled set", "frozen passages", "decided totals". I had to read the README to learn these are AI-made answer keys. A judge reading only Devpost won't know what a "planner" is.
- The accuracy image says "a person labelled the 41 practice passages", but the table shows 28 scored. The README says "42 of 150 labels were relabeled". 100 hidden + 41 practice = 141, not 150. Which set has 150?
- The image and the live site say "two independent answer keys". The write-up itself says the planner key had 42 labels revised after seeing results, so the keys are not independent.
- The write-up lists Illinois as having "its own… accuracy check" but never gives its numbers. They only appear in an image (22/22, 21/22).
- The Capri school page says "2 sentences in this school's handbooks appear to conflict". The write-up walks through only one.
- "0 marked fixed" sits in the headline, but nothing explains what would make a handbook "fixed" or who marks it. It reads as a stat that is zero by design.
- "7,680 California schools in directory" is really schools teaching grades TK–6 (the /method page says so). It is not all California schools.
- The Illinois image is a grades 5–8 middle school (Parkside). The law card on that page says the Illinois rule covers K–5 play time.

## 4. What I did not believe

| Exact quote | Where | Why I doubt it | What I checked |
|---|---|---|---|
| "Try it in 60 seconds: getbythebook.vercel.app/judges" (and "Open the judge path…", "The judge page is designed to…") | DEVPOST At a glance; Presentation; Check it yourself step 1 | The page doesn't exist. | `curl` on /judges, /judges/, /es/judges, /en/judges: all **404** on Nov 28. |
| "Each state has its own law text, handbook data, and accuracy check." | DEVPOST Technical execution | The California defiance check (45 of the 156 headline handbooks, 29%) has **no** accuracy test. The README admits this ("does not yet have a published precision benchmark"), and so does the video script ("the defiance test isn't finished yet"). The write-up hides it. | README "Current snapshot"; VIDEO-SCRIPT v4 table (`gate.passed: false`, "0 of 2 AI answer keys labelled"); the /method page never mentions defiance at all (0 hits). |
| "156 with a clear match" (headline) | DEVPOST At a glance, Results | Only 20 clear calls in one law (CA recess) were scored against any key. Then 45 unbenchmarked defiance matches are added into the same headline with the same "clear" label. | Arithmetic: 76 + 45 − 7 = 114; 114 + 42 = 156. The sum is correct, but it mixes tested and untested labels. |
| "Tested … against two independent answer keys" | Gallery 08; live /method | The write-up says the planner key "has 42 labels revised after seeing results, so it is not fully blind". Both keys are AI-made. For Illinois, "AI answer key 1" is Claude (per the video script `scores.claude`), and the reader is Claude Haiku, so the same model family grades itself. No human labeled any Illinois passage. | DEVPOST Technical execution; VIDEO-SCRIPT v4 table; /method text. |
| "California recess scored 19/20 (95%)… 18/20 (90%)" as passing a "≥ 90%" gate | DEVPOST Technical execution; README | 18/20 lands exactly on the bar, so one more miss fails it. With 20 calls, a 95% Wilson interval for 19/20 is about 76–99%. The figures are true, but they are thin evidence for "clear". | Arithmetic; README gate rule. |
| "A recent local sweep covered 13 changed pages in both languages at phone and wide-screen sizes: 26/26 page loads succeeded" | DEVPOST Completeness; README | 13 pages × 2 languages × 2 widths = **52** loads, not 26. Either half the matrix wasn't run, or the sentence is wrong. | Arithmetic. |
| "A checker proves every quote is really in the school's own file." | Gallery 10; video shot 8 ("proves") | It proves the quote matches the extracted text of a stored copy. That's good, but "proves" plus "every" is strong. It is also checked against a saved copy, not the live file. | Capri: I confirmed it myself on the live PDF p31 (85 pages). One case is not "every". |
| "Clear match — Every one of our checks agrees this sentence fits the rule below." on the sentence "Misbehavior in the lunchroom may result in… assignment to an alternative site for lunch and/or recess" | Gallery 05 (Parkside Middle, IL) | Being sent to another place for recess isn't clearly "withholding play time". Calling this a "Clear match" on a named school's public page is exactly the kind of result that could hurt a school unfairly. It is also a grades 5–8 school under a K–5 rule. | Read the image and the 27-715(e) text shown in it. |
| The Capri sentence "appears to conflict" with § 49056 | DEVPOST One real case; gallery 02 | That wording ("A teacher may restrict for disciplinary purposes the time a pupil… is allowed for recess") closely follows older state regulation language (5 CCR § 352, from memory, not verified). Restricting part of recess vs. "denied recess" is a real legal question. The write-up does say "the comparison is the app's interpretation", which is good, but the headline doesn't. | PDF p31: the full paragraph also says "Discipline… is not directly related to academic performance". I could not load leginfo (403) to read all of § 49056. |
| "The American Academy of Pediatrics' 2026 policy…" | DEVPOST intro | I couldn't verify it. The link returns 403 to automated fetches. It may be fine, but it's the only outside citation, so it needs to be right. | `curl` → 403. |
| "The event lists a public code repository…" | DEVPOST Presentation | The write-up never links a repo. The README's repo URL (github.com/Vedu-2011/by-the-book) returns **404** to the public. | `curl` → 404. |
| "1,795 handbooks read" | Headline | "Read" means the text was extracted. The AI reads only shortlisted passages. This is acceptable, but it's softer than it sounds. | /method steps 3–5. |

## 5. Number consistency table

| Number | Places it appears | Agree? |
|---|---|---|
| 1,795 handbooks read | Write-up (at a glance, Results), README ×2, gallery 01, gallery 09 (ES), live home | Yes (1,381 + 414 = 1,795) |
| 156 clear match | Write-up ×3, README ×2, gallery 01, 09, live home | Yes (114 + 42) |
| 1,381 CA handbooks | Write-up, README, gallery 01/06/10, video shot 4, live home/story/method | Yes |
| 114 CA | Write-up, README, gallery 01/06/10, video shot 4, live | Yes |
| 76 recess CA / 45 defiance / 7 overlap | Write-up, README, gallery 01/06/09, video shot 6 (45), live home/story | Yes (76 + 45 − 7 = 114) |
| 414 / 42 Illinois | Write-up, README, gallery 01/06/09, video shot 7, live /il | Yes |
| 7,680 CA schools | Write-up, README, gallery 10, live /method | Yes, but it's a TK–6 list, not all schools |
| 2,537 IL schools | Write-up, README | Not checked live (the /il county table wasn't summed) |
| 19/20 (95%), 18/20 (90%), 6/6 | Write-up, README, gallery 08, video shot 9, live /method | Yes |
| 80 / 75 / 28 decided | Write-up, README, gallery 08, live | Yes |
| 41 practice passages | Gallery 08, live /method only | **Unexplained** vs 28 scored; not in the write-up |
| 42 relabeled; of 150 | Write-up (42), README (42 of 150) | **150 doesn't match** 100 hidden + 41 practice = 141 |
| 100 hidden passages (CA) | Gallery 08, live /method, older video versions | Not in the write-up; consistent elsewhere |
| IL 22/22, 21/22; 80 hidden; 75 / 76 decided | Gallery 08, live /method, video shot 9 | Consistent, but **missing from the write-up** |
| 24 saved copies, Jan 2021 → Aug 2026 | Gallery 02/03, video shot 3, live Capri page (24 links, Jan 22 2021 → Aug 13 2026) | Yes. Two pairs are same-day duplicates (Apr 25 2025 ×2, Aug 13 2026 ×2), so it's really 22 distinct dates |
| Page 31 of 85 | Write-up, gallery 02/06, live | Yes; I confirmed it in the PDF |
| 13 pages / 26 loads | Write-up, README | **Arithmetic doesn't work** (should be 52) |
| Lighthouse 100 / story SEO 60 | Write-up, README | Consistent; local only |
| $2.77 AI cost of $20 | Gallery 10, live /method | Not in the write-up (it should be; it's a strong number) |
| Law in effect Jul 1, 2024 | Gallery 03, video shot 2, write-up ("2024–25 school year") | Yes |

## 6. Phrases that read as AI-written or padded

- "I will not fill either slot with an invented link or number." This is an assistant talking to its user, not a student talking to a judge.
- "This draft is for the General Track; the project is not about waste. Check the live event page and rules again before entry." A note-to-self left in the submission.
- "Arbiter's General Track scores Technical execution, Innovation & originality…" There's no need to recite the rubric to the judges.
- "These are bounded local checks, not measurements of every device or of the production site."
- "These precision scores describe the passages scored; they do not show every kind of handbook error the system may miss."
- "It can show that wording appeared in captures at certain dates; it cannot explain what a school intended or whether a policy was followed in practice." (Close versions of this caveat appear 3 times.)
- "The California and Illinois benchmark files measure separate sets and must not be added together as if they were one test."
- "Where the pictures fit": a whole section narrating what each image is "the X view" of.
- The "What this does not show" section plus repeated "it is not a legal ruling" lines. Being honest is good, but at this volume the caveats bury the story, and it reads like a model covering itself.
- File paths as evidence (`public-data/live/index.json`, `../public-data/live/bench.json`, `AUDIT-1.md`, `DEVPOST-genhacks.md`). These links are broken on Devpost and mean nothing to a judge.

## 7. The ONE change that would raise my score most

**Make every link and promise in the write-up real, then cut the draft notes.** Concretely:
- Ship /judges, or point the link at /story.
- Make the repo public and link it.
- Add the video.
- Delete the "TO ADD", "Check the rules again", "I will not fill…" and relative-path lines.

Right now the first link a judge clicks is a 404 and the required repo is a 404. That alone costs about **+9 points** (Completeness +5, Presentation +4).

A close second: say plainly in the write-up that the 45 defiance matches have no accuracy test yet, or take them out of the headline until they do. That would be worth about +3 on Technical, because my biggest trust problem is untested results sitting under the same "clear match" label.
