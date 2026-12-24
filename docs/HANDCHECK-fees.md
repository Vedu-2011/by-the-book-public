# Hand-check: pupil-fee quotes against the real files

Checked by Claude Code (lane claude-d) on Nov 27, 2026, about 1:15 PM PT. Prompt: `prompts/handcheck-fees-claude.md`.
Source list: handoff `2026-11-27-1155--genhacks--claude--laws-on.md`. That's the 10 strongest fee quotes plus the 6 under "more fee quotes".
For the 6 that had no web address in the handoff, I took it from the matching `pupil-fees` clear finding. I only read that file.

**How:** I downloaded every file fresh from its web address on Nov 27, 2026 (one request per site). All 16 gave HTTP 200 and a PDF.
The two Google Docs were exported as PDF, so the page numbers are real pages. I pulled the text out page by page with `unpdf`
(the library the pipeline already uses). Then I searched every page for the exact quote and read the text around it.
I also looked for words that would make the fee optional: donation, voluntary, regardless, no student, waiver, optional.
The school year comes from the file itself: its cover or front pages, or dates in the text.
Claude Code, an AI assistant, did the reading; no paid AI calls were made and nothing was spent. Engine and data files weren't changed.

**Law used:** Education Code §§ 49010–49011 (text in `docs/laws/pupil-fees.md`). An "educational activity" includes extracurricular activities.
- A fee to take part, a required deposit, or a required purchase is a pupil fee (49010(b)).
- A fee-waiver policy doesn't make a fee OK (49011(b)(2)).
- Voluntary donations and fundraising are OK (49011(c)), and so are charges "otherwise allowed by law" (49011(e)).

"Real" below means **this text appears to conflict with §§ 49010–49011**. It is not a final finding about any school. A person still decides.

## Results

| # | School | Quote found? | Page right? | Voluntary nearby? | My verdict | Why (one line) |
|---|---|---|---|---|---|---|
| 1 | Sycamore Valley Academy | yes | yes (p61) · year 2018-19 right | yes: "not part of the academic day. Participation is voluntary." Fee waivers too | **not real** | $5 registration for an optional after-school care program run by the school's operator (TACMO), not for a class or school activity; also a 2018-19 book. |
| 2 | Roseland Charter (+3) | yes | yes (p16) · 2026-27 right | partly: the college's $46/unit fee is waived for ≤ 11 units | **unclear** | Materials fee for Santa Rosa Junior College dual-enrollment courses. Charged by the college, not the school; a person must decide if that counts. |
| 3 | Yosemite Valley Charter | yes | yes (p19; the same sentence is also on p18) · 2026-27 right (the text says "2025-2026 school year" but its dates are Dec 2026 / May 2027) | no | **real** | "Students are required to pay a small fee for a second attempt at assessments" in BYU courses the school offers as part of its program. A required fee for course work. |
| 4 | Primary Charter (Tracy Unified handbook, +15) | yes | yes (p37) · 2025-26 right (cover typo "20245-20256") | yes, just before it: "No student shall be required to pay a fee … (Education Code 49010, 49011)" | **unclear** | The fees are lost/damaged books and meals, which the book says the board allows. But it bars sports, activities and a yearbook until they're paid. Whether that barring is allowed needs a person. |
| 5 | Charles F. Brown Elem. (Mother Lode Union, +2) | yes | yes (p29) · 2024-25 right | no | **real** | "Students who are placed on a team will be assessed an activity fee." A required fee to play a school sport. Note: the file is a middle-school book (HGMS), mapped to an elementary school. |
| 6 | W.E.B. DuBois Public Charter | yes | yes (p69) · 2026-27 right | no ("waiver" nearby is a photo-release form) | **real** | "Lab fees may be required for some art courses." Class materials must be free (49011(b)(1)). |
| 7 | Temecula Valley Charter | yes | yes (p14) · 2026-27 right | partly: "Sports are an optional activity", and the fee is to be "fundraise[d] or donate[d]" | **real** (weak) | "There is a fee for participation in each sport". Optional sports are still covered ("regardless of whether … elective"). Calling it fundraising doesn't make an expected payment voluntary. A person should confirm. |
| 8 | Big Valley (Big Valley Joint Unified) | yes | yes (p27) · **year wrong**: the file's cover says 2024/2025, but our data says 2023-24 (from the file name) | no | **unclear** | "Unpaid fees … can lead to graduation ceremony exclusion." It doesn't say which fees (they may be allowed charges like lost books). |
| 9 | Leroy Greene Academy (Natomas Unified) | yes | yes (p15) · no year inside the file; 2026-27 only from the file name | yes, just before it: "participation in the graduation ceremony is a privilege and is voluntary" | **unclear** | "All fees must be paid … in order to participate in … graduation ceremony." The fees aren't named, and the same line covers returning borrowed books and laptops. |
| 10 | University Preparatory (Shasta Union High) | yes | yes (p22) · 2026-27 right | partly: "Only students who wish to participate in the program are obliged to do so" | **unclear** (leans real) | Caps, gowns and diploma covers are "charged to students" and "all participants must be clothed in caps and gowns". That's a required purchase if the ceremony counts as an educational activity. I didn't find a source saying whether it does. |
| 11 | Castro Valley Unified (+10) | yes | yes (p23 of the exported Doc) · 2025-26 right | no | **unclear** | Who may buy dance tickets depends on "outstanding materials fees". It shows a materials fee exists and blocks an activity, but doesn't say what the fee is for (it could be lost or damaged items). |
| 12 | Los Alisos Middle (Norwalk-La Mirada) | yes | yes (p11) · **year wrong**: the file says 2020/2021, but our data says 2019-20 | no | **unclear** | "Must pay all outstanding fees and fines … prior to the Promotion event." The fees aren't named. Old book. |
| 13 | The Learning Choice Academy | yes | yes (p31 of the exported Doc) · 2026-27 right | no | **unclear** | Graduation ceremony needs "All fees must be paid" next to returning curriculum and Chromebooks. Probably lost-item charges; the fees aren't named. |
| 14 | CAVA @ San Joaquin | yes | yes (p38) · 2026-27 right | yes: "There are no student fees, although a small textbook fee may apply"; college fees are waived | **unclear** | Families pay for textbooks and required supplies, but only for community-college dual-enrollment courses. Same question as #2. |
| 15 | Monarch River Academy | yes | yes (p18; also on p19) · 2026-27 right (same stale "2025-2026" line as #3) | no | **real** | Same publisher and same sentence as #3: a required fee for a second assessment attempt. |
| 16 | Blue Oak Academy | yes | yes (p55) · 2018-19 right | yes: "not part of the academic day. Participation is voluntary." | **not real** | Same TACMO after-school care $5 registration as #1; also a 2018-19 book. |

## Totals

- **All 16 quotes are really in the live files, on the page we cite.** None are gone or missing. Two years in our data are wrong (#8 and #12), both on old books.
- Verdicts: **5 real** (#3, #5, #6, #7 weak, #15) · **2 not real** (#1, #16) · **9 unclear**.
- Real ones are only two kinds: a required fee for a class or test (#3, #6, #15), or a required fee to play a sport (#5, #7).
- The 9 unclear ones are mostly two kinds:
  - **Graduation or promotion ceremonies blocked by unpaid "fees"** that aren't named (#8, #9, #10, #12, #13). The pass would need to tell allowed charges (lost books) from banned ones. It would also need a source on whether a ceremony is an "educational activity".
  - **College dual-enrollment courses** (#2, #14), where the college sets the cost.
- The not-real ones are after-school child care (#1, #16).

## Ideas for the fees card (not applied; the hidden bench must stay untuned)

1. After-school care / "not part of the academic day" / "participation is voluntary" in the same section → not a conflict.
2. Community-college dual-enrollment costs → at most "possible".
3. Ceremony lines that only say "all fees must be paid" → "possible", not "clear". Show them only if a person confirms what the fees are.
4. School mapping: #5 is a middle-school book shown on an elementary school (the pipeline lane may want to look).
