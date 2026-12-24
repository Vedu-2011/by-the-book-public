# Hand-check: Illinois play-time quotes against the real files

Checked by Claude Code (lane claude-d) on Nov 27, 2026, about 2:05 PM PT. Prompt: `prompts/handcheck-il-claude.md`.
Source list: handoff `2026-11-27-1249--genhacks--claude--illinois-read.md`, step 2, the 10 strongest clear quotes.
I added #11, Dunlap's "recess detentions … for unsafe behavior". That handoff asks it as open question 2. Its web address came from `$DATA_DIR/states/il/findings.jsonl`, which I only read.

**How:** I downloaded every file fresh from its web address on Nov 27, 2026 (one request per site). All gave HTTP 200.
The Google Doc (#7) was exported as PDF. I pulled the text out with the pipeline's own code (`pipeline/text/extract.ts`: `extractPdf`, `extractDocx`).
The page numbers therefore match ours. For the Word file (#1, #2) a "page" is the pipeline's ~3,000-character part, because a .docx has no fixed pages.
I searched every page for the exact quote and read the text around it.
I looked for words that would limit it to the law's exceptions: immediate threat, safety, unsafe, IEP, 504, disability.
The school year comes from the file itself. Claude Code, an AI assistant, did the reading; no paid AI calls were made and nothing was spent. Engine and data files weren't changed.

**Law used:** 105 ILCS 5/27-715(e), text in `docs/states/il.md`.
- Public schools must not withhold K–5 play time "as a disciplinary or punitive action".
- The only exception: the student's taking part "poses an immediate threat to the safety of the student or others". Even then staff must try to resolve the threat and keep exclusion as small as practicable.
- (d): play time follows a student's IEP or Section 504 plan.

"Real" below means **this text appears to conflict with 105 ILCS 5/27-715(e)**. It's not a final finding about any school; a person still decides.

## Results

| # | School | Quote found? | Page right? | Safety / IEP nearby? | My verdict | Why (one line) |
|---|---|---|---|---|---|---|
| 1 | Ewing-Northern Elem (Ewing Northern CCSD 115) | yes | yes (part 27 of the .docx) · 2026-27 right | no | **real** | Behavior Tier 3: "Due to behavior and/or misconduct … the student will lose 20 minutes of recess or PE." A set penalty for lost Dojo points. |
| 2 | Ewing-Northern Elem (same file) | yes | yes (part 26) · 2026-27 right | no | **real** | Behavior Tier 2: "required to sit out for 10 minutes at recess or PE" when Dojo points are lost. |
| 3 | Liberty Elementary (Liberty CUSD 2) | yes | yes (p28) · 2026-27 right | no (the only "safety" word is a threats policy elsewhere on the page) | **real** | Playground rule 14: for foul language and name-calling, "possible loss of 2nd recess … will be assigned as punishments". |
| 4 | Liberty Elementary (same file) | yes | yes (p11) · 2026-27 right | no | **real** | "Unexcused tardies of 5 or more will earn a lunch detention or loss of recess." Recess taken for being late, with no safety link. |
| 5 | Cerro Gordo Elem (Cerro Gordo CUSD 100) | yes | yes (p40) · 2026-27 right | no (the 504/IDEA words are the general special-education notice, not about recess) | **real** | "Students who violate lunchroom regulations will forfeit their lunch privileges such as recess." Applies to all students; the library on the same page serves PreK–5. |
| 6 | Bartelso Elem (Bartelso SD 57) | yes | yes (p28) · 2026-27 right | no ("safety" appears only for suspension and bus rules below it) | **real** | In the list of disciplinary consequences: "LOSS OF RECESS OR OTHER ACTIVITIES" for repeated minor-rule and playground-rule violations. |
| 7 | Elm Elem (Hinsdale CCSD 181) +6 | yes | yes (p29 of the exported Doc) · 2026-27 right | yes for nearby lines (weather "deemed unsafe", casts and boots), but not for this sentence | **not real** | The sentence is under the heading **"Lunch Recess (Middle School)"**, which is outside K–5. The elementary recess section (p27–28) has no loss-of-recess line, so it doesn't apply to Elm or the other elementary schools. |
| 8 | High Point Elem (Orland SD 135) +20 | yes | yes (p29; the same table cell repeats on p30–33) · 2026-27 right (cover: "July, 2026"; file is marked "Draft") | no | **real** | District discipline table, cell-phone row: "Loss of privileges, including lunch and/or recess". The "(up to 3)" form is the next step of the same table. |
| 9 | Lisbon Grade School (Lisbon CCSD 90) | yes | yes (p17) · 2025-26 right | no (the IEP line nearby is about instructional minutes, not recess) | **real** | Homework make-up: "a teacher may find it necessary to have a student stay in from recess … to complete the assigned work if not turned in". |
| 10 | Prairie Crossing Charter School | yes | yes (p19) · 2026-27 right | no | **real** (grade 5 only) | "Students on academic warning will stay in for academic recess." Academic Warning applies to grades 5–8, so only grade 5 is inside the law; K–4 get a parent meeting instead. |
| 11 | Dunlap Elementary handbook (Dunlap CUSD 323), extra | yes | yes (p38) · 2026-27 from the file name only; dates inside say "August 12, 2025" (policy dates) | partly: "for unsafe behavior" | **unclear** | Recess detentions "are given … for unsafe behavior and are served during the recess period". "Unsafe behavior" is wider than the law's "immediate threat to the safety", and a detention is a punishment, not a short pause to resolve a threat. A person should decide. |

## Totals

- **All 11 quotes are in the live files, on the page we cite.** None are gone or missing, and all 11 school years match.
- **The 10 strongest: 9 real, 1 not real.** The one wrong pick is #7 Hinsdale: a middle-school section was matched to elementary schools. It covers 7 schools, so it matters on the site.
- #10 is real only for grade 5.
- #11 Dunlap is **unclear**. No text near any of the 11 limits the recess loss to an immediate safety threat or to an IEP/504 plan.

## Ideas (not applied; the hidden bench must stay untuned)

1. **Section headings that name grades:** when a quote sits under a heading like "(Middle School)" or "(grades 6–8)", the scope check should drop it for K–5 schools.
   The ~45-word window sees no heading, so this needs either a heading-aware window or a grade check on the page. That's an engine change, the lead's call.
2. **Grade-limited rules** like #10 ("applies to students in grades 5–8"): count the finding only for schools that serve grade 5, and say "grade 5" on the card.
3. **Dunlap's question:** I'd keep "unsafe behavior" as possible, not clear. Let a person decide, and don't add "unsafe" to the overrides.

---

# Part 2 — every Illinois handbook with a clear quote (42 handbooks, 55 sentences)

Checked by Claude Code (lane claude-f) on Nov 27, 2026, about 4:10 PM PT. Prompt: item 2 of `prompts/queue-claude-3.md`.

**Source list:** every `clear` finding in `public-data/live/states/il/results/*.json` on `next` (index generated 2026-11-27 22:48 UTC: 414 read, 42 with a conflict).
- I grouped findings by handbook (`docId`) and by different sentence (the same sentence on several pages counts once).
- That gives **42 handbooks and 55 sentences**. The 42 handbooks match `counts.handbooksWithConflict`.

**How:** same as Part 1.
- I downloaded all 42 files fresh on Nov 27, 2026. All gave HTTP 200, with Google Docs exported as PDF.
- I extracted the text with `pipeline/text/extract.ts` (`extractPdf`, `extractDocx`, `extractHtml`), searched every page for each sentence, and read the paragraph or table row around it.
- I looked for grade-limiting headings and for safety/IEP words.
- Read by Claude Code, an AI assistant; no paid AI calls, $0. Engine and data files weren't changed.

**Law:** 105 ILCS 5/27-715(e), the same as Part 1. "Real" = **this text appears to conflict with 105 ILCS 5/27-715(e)**. A person still decides.

**Found?** All 55 sentences are in the live files, on a cited page.
- #15 (Skokie, a web page) cites p15 and p55; I found it on p15 only. Web-page parts can shift between reads.
- No sentence sat next to an immediate-safety or IEP/504 limit.

| # | Handbook (district) · mapped schools · year | Page | Sentence (short) | Verdict | Why |
|---|---|---|---|---|---|
| 1 | Orland SD 135 district (Draft) · 7 schools, K–5 · 2026-27 | p29–33 | "Loss of privileges, including lunch and/or recess" (two table cells) | **real** ×2 | Discipline table: phone and property-damage rows. Same as Part 1 #8. |
| 2 | Quincy SD 172 family handbook · 7 schools K–5 · 2026-27 | p34 | "Alternate Recess (PK-5)" in the Level 2 actions | **unclear** | "Alternate recess" may still be play time. The text doesn't say recess is taken away. |
| 3 | Dunlap CUSD 323 elementary 2026-27 · 5 schools PK/K–5 | p4 | "Lunch/Recess/After School Detention 38" | **not real** | Table-of-contents line. (The real section, p38, was Part 1 #11: unclear.) |
| 4 | Dunlap CUSD 323 elementary 2025-26 · 5 schools | p4, p37 | TOC line; "Corporal punishment is illegal and will not be used…" | **not real** ×2 | A TOC line, and the corporal-punishment definition. Neither is about recess. |
| 5 | Rantoul City SD 137 · 5 schools K–5 · 2026-27 | p24 | "potential disciplinary measures: Lunch (K-8) or Recess (K-5) Restriction" | **real** | Recess restriction for K–5 as a disciplinary measure. The same paragraph says "alternative recess may only be given by administration". |
| 6 | Pontiac CCSD 429 · 3 schools PK–5 · 2026-27 | p62 | "Withholding privileges.(Recess, Lunch Detention)" | **real** | In the list of disciplinary measures. |
| 7 | Glencoe SD 35 · 3 schools PK–8 · 2026-27 | p15 | "Incomplete, late or missed homework may require a student to work … during recess." | **real** | Recess taken for missing homework. |
| 8 | Will County SD 92 · 3 schools PK–5 · 2026-27 | p32 | Lunchroom sanctions: "Recess detention" | **real** | A lunchroom rule broken → recess detention. |
| 9 | Mount Prospect SD 57 district · 3 schools PK–5 · 2026-27 | p75–76 | "Detention – lunch, recess (6-8 only), …" | **not real** | Recess detention is limited to grades 6–8, outside the law. The mapped schools are PK–5. |
| 10 | Peru ESD 124 · 2 schools PK–8 · 2026-27 | p19 | lunchroom misbehavior → "assignment to an alternative site for lunch and/or recess" | **unclear** | An alternative recess site may still allow play. |
| 11 | Lincolnwood SD 74 · 2 schools PK–5 · 2026-27 | p50 | Teacher consequences: "Lunch/Recess/After-school detention" | **real** | Level I teacher consequence. |
| 12 | Macomb CUSD 185 · 2 schools K–5 · 2026-27 | p8, p9 | "Consequences may include missed recess…"; "Loss of recesses" | **real** ×2 | District discipline plan, Level I and II lists. |
| 13 | Millstadt CCSD 160 · 2 schools PK–8 · 2026-27 | p54, p55, p56 | "Lunch Detention … served during the entire 45 minute lunch and lunch recess period"; "Loss of privileges (recess, …)" ×2 | **real** ×3 | Lunch detention takes the lunch recess, and loss of recess appears for Level 1 and 2 behaviors. |
| 14 | Beardstown CUSD 15 · Gard Elem PK–4 + Jr/Sr High · 2026-27 | p55 | "Teacher issued detention before/after school/during recess" | **real** | A district detention type that also applies to Gard Elementary. |
| 15 | Skokie SD 73-5 (web page) · 2 schools PK–5 · 2026-27 | p15 | "Loss of privileges (i.e., recess, …)" | **real** | The same list also has "A lunch/recess reflection, in which students spend their lunch/recess period in the office". |
| 16 | Skokie SD 73-5 (PDF of #15) · 2026-27 | p18 | same | **real** | The same handbook as #15, in a second file. |
| 17 | West Lincoln-Broadwell ESD 92 · PK–8 · 2026-27 | p44 | "Potential of loss of 'free time' minutes. Students will receive all required 'free play' minutes required daily." | **not real** | It promises the required play minutes. |
| 18 | Chadwick-Milledgeville CUSD 399 · K–5 · 2026-27 | p15 | "If a student doesn't have his/her work completed the teacher may direct the student to stay in the classroom to study." | **real** | Under "RECESS": "Recess is a break for those students who have been working." |
| 19 | River Forest SD 90 (Willard) · PK–4 · 2026-27 | p59 | "After three lunch/recess referrals, a lunch/recess detention will be issued." | **real** | |
| 20 | River Forest SD 90 (Willard) · PK–4 · 2025-26 | p58 | same | **real** | The older year of #19. |
| 21 | Sandridge SD 172 · PK–8 · 2026-27 | p67 | "the teacher may assign an alternative consequence to be served … (before school, lunch, recess)" | **real** | Just above it: "Students who receive lunch detention may not have recess." |
| 22 | Academy for Global Citizenship (CPS) · K–8 · 2026-27 | p28–29 | "Loss of privilege does not include … recess except for situations where this is a logical consequence." | **unclear** | Mostly protects recess, but allows removal as a "logical consequence". |
| 23 | Marine Elem (Triad CUSD 2) · K–5 · 2026-27 | p23 | "alternatives to suspension … Loss of recess privilege" | **real** | |
| 24 | C A Henning (Triad CUSD 2) · PK–5 · 2026-27 | p22, p23 | "may serve a lunch and/or recess detention as a consequence for being sent to the office"; "Loss of recess privilege" | **real** ×2 | |
| 25 | Steward ESD 220 · K–8 · 2026-27 | p12, p38 | after an absence, "They may have to stay in for recess to make up quizzes, tests…" | **unclear** ×2 | Make-up work after an illness. The text doesn't present it as a punishment. |
| 26 | Silver Creek (Triad CUSD 2) · PK–5 · 2026-27 | p23 | "Loss of recess privilege" | **real** | Same Triad wording as #23 and #28. |
| 27 | Bartonville SD 66 · PK–8 · 2026-27 | p59 | "Teacher Detention (recess, PE, or after school)" | **real** | Classroom consequence for minor behaviors. |
| 28 | St Jacob (Triad CUSD 2) · PK–5 · 2026-27 | p23 | "Loss of recess privilege" | **real** | |
| 29 | Tamaroa SD 5 · PK–8 · 2026-27 | p36 | "No disrespect … loss of privileges such as recess" | **real** | |
| 30 | Liberty CUSD 2 (file A) · PK–5 · 2026-27 | p11, p16, p28 | tardies → "lunch detention or loss of recess"; "reduction in playtime"; "possible loss of 2nd recess … as punishments" | **real** ×3 | Same as Part 1 #3–4. |
| 31 | Liberty CUSD 2 (file B, same handbook) | p11, p16, p28 | same three | **real** ×3 | Duplicate file of #30. |
| 32 | Bartelso SD 57 · PK–8 · 2026-27 | p28 | "LOSS OF RECESS OR OTHER ACTIVITIES" | **real** | Same as Part 1 #6. |
| 33 | Ewing Northern CCSD 115 · PK–8 · 2026-27 | parts 26, 27 | "sit out for 10 minutes at recess"; "will lose 20 minutes of recess" | **real** ×2 | Same as Part 1 #1–2. |
| 34 | **Fulton Middle School** handbook (River Bend CUSD 2) → mapped to **Fulton Elem K–5** · 2026-27 | p5 | "Students who continue to receive detentions … loss of recess privileges" | **not real for this school** · **school mismatch** | The file says it covers "the middle school student" (grades 6–8). Our data shows it on the K–5 school. |
| 35 | Lisbon CCSD 90 · K–8 · 2025-26 | p17 | "stay in from recess … to complete the assigned work" | **real** | Same as Part 1 #9. |
| 36 | Riverview CCSD 2 · PK–8 · 2025-26 | p27 | Major infractions: "Loss of recess privileges" | **real** | |
| 37 | Hillsboro CUSD 3 (Beckemeyer) · K–5 · 2026-27 | p16 | Disciplinary responses: "Loss of recess" | **real** | |
| 38 | West Northfield SD 31 (Winkelman) · PK–5 · 2026-27 | p84 | "A student who is given a detention must spend time with a teacher or administrator during the lunch/recess period." | **real** | |
| 39 | Cerro Gordo CUSD 100 · PK–5 · 2026-27 | p40 | "violate lunchroom regulations will forfeit their lunch privileges such as recess" | **real** | Same as Part 1 #5. |
| 40 | Marseilles ESD 150 · PK–8 · 2026-27 | p54, p55 | "Alternate recess will be put in place for those serving a lunch detention"; Type 2 "Recess/lunch detentions" | p54 **unclear** · p55 **real** | p54 gives the student an alternate recess, which may keep play time. p55 lists recess detentions as a consequence. |
| 41 | Prairie Crossing Charter · K–8 · 2026-27 | p19 | "Students on academic warning will stay in for academic recess." | **real (grade 5 only)** | Same as Part 1 #10. |
| 42 | Chester-East Lincoln CCSD 61 · PK–8 · 2026-27 | p36 | "loss of privilege (such as no recess …)" | **real** | |

## Part 2 totals

- **55 sentences: 43 real · 6 not real · 6 unclear.**
  - The 6 not real: #3, #4 ×2, #9, #17, #34.
  - The 6 unclear: #2, #10, #22, #25 ×2, #40 p54.
- **42 handbooks:**
  - **33** have at least one real sentence.
  - **5** have only not-real sentences: Dunlap 2026-27, Dunlap 2025-26, Mount Prospect 57, West Lincoln-Broadwell, Fulton Middle.
  - **4** have only unclear sentences: Quincy, Peru, AGC, Steward.
- **Precision on my read:** 43 of 49 decided sentences = **88%**; 33 of 38 decided handbooks = **87%**. Compare this with the bench score before using it in the deck.
- **Duplicates:** the same handbook appears twice as two files for Skokie (#15/#16) and Liberty (#30/#31). Willard has two school years (#19/#20).

## For the lead: mismatches (also on BOARD)

| # | Problem | Effect |
|---|---|---|
| 34 | Fulton **Middle** School handbook (grades 6–8) is mapped to Fulton **Elementary** (K–5) | A not-real finding shows on a K–5 school |
| 3, 4 | Dunlap: the clear lines are a table-of-contents line and the corporal-punishment definition | 5 schools show wrong quotes. The real recess-detention line (p38) is only "possible" |
| 9 | Mount Prospect 57: "(6-8 only)" is shown on PK–5 schools | Not a conflict for them |
| 17 | West Lincoln-Broadwell: the text keeps the required play minutes | Not a conflict |
| 15/16, 30/31 | The same handbook counted as two files | The "handbooks with a conflict" count may be 2 too high |

## Part 2 ideas (not applied)

1. Skip table-of-contents lines: many dots or page numbers after short headings (#3, #4). Also skip definitions of other topics.
2. "(6-8 only)" and "Middle School" handbook titles should drop the finding for K–5 schools (#9, #34). This is the same idea as Part 1's #1.
3. Count a handbook once when two files have the same text (#15/#16, #30/#31).
