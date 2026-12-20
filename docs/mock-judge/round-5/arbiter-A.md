# Arbiter Hacks V1 — Judge A, three-minute skim

## Scores
| Criterion | Score | Reason |
|---|---|---|
| Technical execution (35) | 30 | A real pipeline: it crawls state directories, pulls text out of PDF and DOCX files, has an AI fill in a fixed form, then code checks scope, quotes and page numbers. It also adds a logic checker with Z3, two blind AI readers, and `npm run reproduce` that runs with no API key. The work is clearly deep. I took points off because the benchmark sets are small and made by AI ("one includes labels revised after results"), and the defiance rule is live even though the write-up says it "has not passed yet". |
| Innovation and originality (25) | 21 | I haven't seen anyone else check handbooks against the law across a whole state. The design where "AI reads, code decides" is a real idea, not a chatbot wrapper. The idea is narrow (mostly recess), which holds back the "wow". |
| Completeness and polish (25) | 20 | Live site, Spanish version, map, API, archive timeline, a live checker, and a QA crawl with axe. The home page reads well. I took points off because the write-up admits gaps ("Two pages still have some English text left"), and the home page's rules table lists 8 "Draft / not counted yet" rows, which looks unfinished. The dates I saw are stale (data "checked on Nov 26", QA crawl "Nov 28"). |
| Presentation and demo clarity (15) | 10 | The opening is excellent: real quote, real law, one sentence of verdict. After that the write-up turns into a pile of numbers (2,085 / 1,294 / 1,308 / 120 / 106 / 89 / 76 / 59 / 19 / 402 / 99 / 550), and I lost the thread. There is no video yet, and the rules say a missing video makes the entry ineligible. |
| **Total / 100** | **81** | |

## What I remembered (1–2 sentences)
One elementary school's handbook says "Loss of recess may be issued by any staff member," while California law says staff can't deny recess. This app found 120 handbooks like that and shows the quote, the page and the law side by side.

## Confusion and trust (what confused you or made you doubt a claim; quote the exact text and where it is)
- **Two different California counts.** The DEVPOST says "California: 1,294 handbooks read", then a few lines later "14 of 1,308 scanned California handbooks". Which one is right? It reads like a mistake.
- **The headline doesn't match the trusted subset.** README line 5: "120 current handbooks have a clear finding… 106 census-confirmed CA/IL handbooks… 89 … come from rules whose accuracy benchmarks passed." So only 89 of the 120 headline findings come from rules that passed their test. "Census-confirmed" is jargon I didn't understand, and it made me think of the US Census.
- **A rule that failed its own test still counts.** DEVPOST says California defiance "has not passed yet", but the home page table shows that rule as "On" with 19 handbooks, and those 19 count toward the 120.
- **The answer keys are weak.** DEVPOST: "Both answer keys were made with AI, and one includes labels revised after results". That is honest, but it makes the accuracy numbers feel soft.
- **"Blind readers" includes a tool used to build the app.** DEVPOST: "two separate AI readers (Claude and Codex)". Claude is also the extractor, so "separate" is doubtful.
- **The comparison is stated unevenly.** The DEVPOST says the plain-AI test "flagged 6 of 10 clean handbooks" but never says how many By the Book flagged. The home page says 0 of 10, and the DEVPOST should too. "34 of 36" against "12 of 12" are also different denominators, and 12 is tiny.
- **Two different Lighthouse numbers.** DEVPOST: "Local mobile Lighthouse performance scored 100". The latest commit says the measured production numbers are 96. A judge who checks will see the mismatch.
- **"I" against "we".** The DEVPOST is in first person ("I built"). The home page says "We read 2,085 handbooks", "How we check" and "We find the handbook". For a solo builder, that looks like a team.
- **A different number on the home page.** "Counted school by school, the same findings come to 402" brings in a new number that the DEVPOST never mentions.
- **The Spanish page isn't fully Spanish.** On `/es` the handbook quote and the law text are in English. That is right, since it's the source text, but an untranslated "Parent Student Handbook" title next to Spanish labels looks unfinished at a glance.
- The home page HTML has "120" in its headline twice, in two different sentences. A screen reader or a text skim reads it as repeated. I didn't check whether it's the same on screen.

## Cheap fixes (things fixable in under 1 hour each: exact file/page, exact text, what to change, expected point gain)
1. **`docs/DEVPOST-arbiter.md`, the repealed-law paragraph.** Make "14 of 1,308 scanned California handbooks" match 1,294, or add one clause explaining the difference. +1 Presentation.
2. **`docs/DEVPOST-arbiter.md`, the "compared it with the simple way" paragraph.** Add "By the Book flagged 0 of 10 clean handbooks". It's the strongest number and it's missing. +1 Technical, +1 Presentation.
3. **`docs/DEVPOST-arbiter.md`, Completeness section.** Change "Local mobile Lighthouse performance scored 100" to the measured production numbers (96/100/100/100), and replace the "Nov 28" QA crawl with a December re-run if one exists. +1 Polish.
4. **Home page copy.** Change "We read", "How we check" and "We find the handbook" to "I". +0.5 Presentation, and it avoids a trust hit.
5. **Home page rules table.** Collapse the 8 Draft rows behind a "Coming next (8 drafts)" toggle, or move them to /method. +1 Polish.
6. **README line 5.** Cut it down to one plain sentence plus a link. Drop "census-confirmed", or say "confirmed by two blind AI readers". +1 Presentation.
7. **DEVPOST or home page, the defiance rule.** Either label the 19 as "not yet benchmarked" in the home table, or state the headline as "120 (89 from benchmarked rules)" up front so a judge doesn't find it alone. +1 Technical (trust).
8. **The home page "Counted from data checked on Nov 26, 2026" line.** Update the date or explain it. A three-week-old date makes the site look inactive. +0.5 Polish.

## Bigger score gains (top 3, with point and hour estimates)
1. **Record the 2–3 minute demo video.** It's required, and the entry is ineligible without it. Show: the quote, the school's PDF at page 19, the law, the live check of a pasted link, and one honest "possible / can't tell" case. That protects eligibility and is worth about +3 Presentation and +1 Polish. About 3–4 hours.
2. **Build a human-labeled answer key.** Hand-label about 50 passages per live rule yourself or with one advocate, with no AI labels and no revisions after seeing results, and pass the defiance rule (or turn it off). This removes the biggest doubt about the numbers. About +3 Technical. About 4–6 hours.
3. **Simplify the number story.** Pick one headline (120), one trust line ("89 from rules that passed a blind test"), and one comparison table. Move the rest (402, 550, 99, 1,308, the by-rule breakdowns) to the method page. About +2 Presentation and +1 Innovation, since the idea stands out more when it isn't buried. About 1.5 hours.
