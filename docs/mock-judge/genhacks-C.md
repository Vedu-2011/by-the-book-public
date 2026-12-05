# GenHacks — Judge C (skeptic) — By the Book

Checked live on Nov 28, 2026: the home page, /story, /method, /il, Capri's school page (`/school/43693936046536`), /judges and the GitHub repo URL. I also downloaded the Campbell Union handbook PDF and pulled its text, and read the text of EC § 49056 (leginfo returned 403, so I used california.public.law). The AAP link returned 403 (Cloudflare), so I could not check it.

## 1. Scores

| Rubric line | /25 | One-line reason |
|---|---:|---|
| Impact | 17 | The problem is real and the flagship example holds up: I found the quote word for word on p31 of 85 of the live 2026-27 PDF. But 38 of the 156 headline handbooks (24%) come from the defiance check, which has no accuracy test, and the write-up never says so. |
| Technical execution | 17 | The live site works, and the data is large (7,680 → 1,381 CA, 414 IL). The "AI proposes, code checks" design is sound. Against that: the precision tests rest on n=20 clear calls, both "independent" keys are AI and one was relabeled after results, the defiance rule is published untested, the repo link returns 404 and the /judges page returns 404. |
| Creativity | 19 | The Internet Archive timeline is a genuinely new kind of evidence: I counted 24 dots, and they match the 24 dated copies on the live page. Showing "possible" and "can't tell" instead of forcing a verdict is a good idea. |
| Presentation | 10 | The video isn't there. The top line reads "TO ADD" twice, and an internal to-do ("Recheck the live event page… before submitting") was left in. Sources are given as repo file paths a judge can't open. The headline "Try it in 60 seconds" link returns 404. |
| **Total** | **63/100** | |

## 2. What I remembered after one minute

A real California handbook (Campbell Union, p31) still says teachers may restrict recess as discipline. That has been in every Internet Archive copy since 2021, including after the 2024 law. The app claims 1,795 handbooks read and 156 flagged, and says it uses AI to read and code to decide.

## 3. What confused me

- **Which numbers are tested.** The write-up gives the recess precision gate, then says "Illinois has its own benchmark file" but never gives Illinois's score (22/22 and 21/22 appear only in image 08 and the video script). It says nothing about defiance. I learned only from the README and the video script that defiance has no passed test.
- **The school page wording.** Gallery image 04 says "Laws marked coming soon are still being tested, so we don't show what they find yet." That implies every law it does show has been tested. The defiance law is shown, but it is not tested.
- **"Frozen set."** The write-up treats the 6/6 person-labeled set as part of "a frozen set". The site calls it a *practice* set. So it is not hidden data.
- **The 0 fixed count.** "0 marked fixed" is in the headline, but nothing explains what would mark a handbook fixed. The number does no work.
- **Placement of the AAP opener.** The AAP paragraph opens the write-up but says nothing about the project. It argues for recess, not for the need for this tool.
- **Links that go nowhere for a judge.** "Also entered in" links to `DEVPOST-arbiter.md` and `DEVPOST-teens-in-ai.md`. Those are local files, and there is no repo link I can open.

## 4. What I did not believe

| Exact quote | Where | Why I doubt it | What I checked |
|---|---|---|---|
| "**Try it in 60 seconds:** getbythebook.vercel.app/judges" | Write-up, AT A GLANCE; also "Presentation" and "Check it yourself" step 1 | The page doesn't exist. | `curl` → **404** (also /judges/ and /es/judges). The home page, /story and /method return 200. |
| "The California recess rule passed its published precision gate…" with nothing on defiance | Write-up, Technical execution | This is true for recess. But 45 of the CA handbooks come from the defiance check, which has no passed test. README: "does not yet have a published precision benchmark". Video script: `gate.passed: false`, "0 of 2 AI answer keys labelled". Leaving that out makes the 114 and 156 headlines look tested when 38 of them aren't. | Arithmetic: 76 + 45 − 7 = 114, so 114 − 76 = 38 handbooks are flagged only by defiance. 38/156 = 24%. /method has no mention of defiance in its accuracy section. |
| "18/20 (90%) on the blind Codex key" / site: "two **independent** answer keys" | Write-up, Technical execution; gallery 08; /method; /story | Both keys are AI labels, not people. The planner key had "42 of 150" labels changed after results were seen (README), so it is neither blind nor independent. 18/20 lands exactly on the 90% gate. With n=20, the 95% interval for 18/20 is about 68–99%. | Read README, bench table and gallery 08. To the write-up's credit, it does say the planner key "is not fully blind". |
| "the planner key includes 42 labels revised" (README: "42 of 150") | Write-up / README | The site says 100 hidden and 41 practice passages, which is 141, not 150. I can't reconcile the totals. | Gallery 08, /method text, README. |
| "A checker **proves** each quote…" / "Every one of our checks agrees this sentence fits the rule" | Gallery 10; README mermaid diagram; video shot 8; school pages | Checking that a string is on a page is not proof that it conflicts with the law. "Restrict… the time a student is allowed for recess" is an interpretation of § 49056(4)(A), which says "shall not be **denied** recess". That's reasonable, but it isn't proven. | Read § 49056. The site's law snippet says "A pupil shall not be denied…", but the text I found reads "A **public elementary school** pupil shall not be denied…". The snippet drops words from a quoted statute. |
| Parkside Middle School (Grades 5 to 8) shown as a "Clear match" under a law the page itself describes as K–5 | Gallery 05 | The write-up says code checks "that grades… fit the rule". A middle school flagged under a K–5 rule, using a combined "PERU ELEMENTAR…" handbook, could make a school look like it broke the law for students the rule doesn't cover. Grade 5 overlaps, so it may be technically defensible, but I'd want a "partly in scope" label. | Gallery 05 only. I couldn't find the page from /il's links. |
| "I started this project on Nov 25, 2026" | Write-up, Technical execution | The snapshot is dated Nov 26 and covers 7,680 schools crawled, 1,381 CA plus 414 IL handbooks read, benchmarks, a map, Spanish and an archive timeline, built in 1–2 days. That's possible with AI builders, but I can't check it: the repo URL returns 404 and `BUILD-LOG.md` is a relative link. | `curl github.com/Vedu-2011/by-the-book` → **404**. GenHacks requires a code link, and the write-up includes none. |
| "Spent so far: $2.77. Counted on Nov 26" | Gallery 10, /method | The benchmarks and the Illinois run are dated Nov 27, so the cost figure is probably stale. Small, but it's the kind of thing a skeptic notices. | /method text. |
| AAP "2026 policy statement" | Write-up, intro | I couldn't open it. | 403 (Cloudflare). Not judged true or false. |

**What did check out:** The Capri quote is word for word in `campbellusd.org/docs/parent-handbook/pdf`. The PDF is titled "2026-27 Parent/Guardian Handbook", has 85 pages, and the quote is on p31. The surrounding text doesn't soften it. The 24 archive copies run from Jan 22, 2021 to Aug 13, 2026 on the live page. § 49056 does start with the 2024–25 school year.

## 5. Number consistency

| Number | Places it appears | Agree? |
|---|---|---|
| 1,795 handbooks read | Write-up (glance, results), README, gallery 01 and 09, live home | Yes (1,381 + 414 = 1,795) |
| 156 with a clear match | Write-up, README, gallery 01 and 09, live home | Yes (114 + 42) |
| 114 CA | Write-up, README, gallery 01, 06 and 10, live /story, video shot 4 | Yes. 76 + 45 − 7 = 114 checks out. |
| 76 recess / 45 defiance / 7 overlap | README, gallery 01/06/09, live home; write-up gives only "seven"; video gives 45 | Agree where present. The write-up never states 76 or 45, so its "seven" can't be checked from the write-up alone. |
| 42 IL / 414 IL | Write-up, README, gallery 01/06/09, video shot 7, live home | Yes |
| 7,680 CA schools / 2,537 IL / 10,217 | Write-up, README, gallery 10 (7,680) | Yes (7,680 + 2,537 = 10,217) |
| 19/20, 18/20, 6/6; 80/75/28 decided | Write-up, README, gallery 08, /method, /story, video shot 9 | Yes |
| 100 hidden / 41 practice vs "42 of 150" relabeled | Gallery 08 and /method (100, 41); README (150) | **No.** 100 + 41 = 141 ≠ 150. |
| IL 22/22 and 21/22; 80 hidden; 75/76 decided | Gallery 08, /method, video | Yes, but **absent from the write-up** |
| 24 saved copies, Jan 2021 → Aug 2026 | Gallery 02/03, live Capri page, video shot 3 | Yes (24 dots counted in image 03; 24 dated rows live) |
| Page 31 of 85 | Write-up, gallery 02/06/07, live, actual PDF | Yes |
| Law effective Jul 1, 2024 | Gallery 03, live, video shot 2 | Yes ("Commencing with the 2024–25 school year") |
| $2.77 AI cost | Gallery 10, /method | Only one source, dated Nov 26 |
| "9 passages" / "85 pages" on the check flow | Gallery 07 | Disclosed as a stub. Fine. |
| 0 marked fixed | Write-up, README | Consistent but unexplained |

## 6. Phrases that read as AI-written or padded

- "The project treats the handbook sentence as something a person should be able to inspect, not just a label."
- "It gives families a place to start their own questions. It does not make a legal decision for them."
- "This example is also a useful architecture trace."
- "When the available evidence is not enough, the system keeps that uncertainty rather than calling every sentence a match."
- "Zero marked fixed describes the data state, not whether any school changed its handbook."
- "The school-directory counts can be summed because the states are separate; the handbook counts are also separate."
- The entire paragraph that restates the rubric and rules back to the judge ("GenHacks scores Impact, Technical execution, Creativity, and Presentation, each at 25%. Its rules say… The event page asks for…"), ending with the internal note "Recheck the live event page and rules before submitting."
- "Reading the gallery" narrates each image ("The first picture establishes the counts…"). That's filler.
- The same disclaimers repeat about six times: not legal advice, not every handbook, archive date ≠ intent, precision ≠ recall. It's honest, but it reads like a hedging template rather than a person.

## 7. The ONE change that would raise my score most

**Make the submission page finished: embed the video, fix the /judges 404, and delete every "TO ADD" and internal note.** In practice the video is the big piece. Presentation would go from 10 to about 19, so **+9**. If I'm allowed a second change: add one honest sentence that the defiance check (45 handbooks, 38 only from it) has no accuracy test yet, and stop calling the AI keys "independent". That costs nothing and would add about +2 on Impact and Technical, because then I'd trust the headline.
