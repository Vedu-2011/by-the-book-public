# Arbiter Hacks V1 (General) — Judge A, the skimmer

I read the write-up and README once, quickly (about 3 minutes). I did not open the site or any link.

## 1. Scores

| Rubric line | Points | Why |
|---|---:|---|
| Technical Execution (35) | 28 | It is a real pipeline: state directories, crawler, PDF/DOCX text, search, Haiku reading, and code checks. It covers 1,682 handbooks in two states and has a benchmark with intervals and a `npm run reproduce` command. That is well above typical hackathon work. I took points off because I can't see it working without opening the site, the API and MCP parts are "not yet deployed", and the README says "Some saved law text may be outdated". |
| Innovation & Originality (25) | 18 | Comparing handbooks to law with the quote beside the statute is a fresh idea, and the AI doing narrow work while code decides is a smart design. The Wayback timeline and the repealed-law finder are nice extras. But "AI reads documents, shows citations" is a familiar shape, so it doesn't feel like a big leap. |
| Completeness & Polish (25) | 19 | It sounds finished: two states, Spanish, a map, QA crawl numbers, Lighthouse 100s. But the write-up itself is not polished. It repeats the same counts three or four times, has a pasted "More current evidence" block, and has image placeholders with no images. |
| Presentation & Demo Clarity (15) | 8 | There is no video. The write-up buries the story under caveats and statistics. The one real case (Capri, page 31) is good, but it comes two-thirds of the way down. |
| **Total** | **73 / 100** | |

## 2. What I remembered after one minute

- An AI tool checks school handbooks against state law. Recess and willful-defiance rules in California, recess in Illinois.
- "154 handbooks with a clear match" out of 1,682.
- A district handbook literally says teachers may restrict recess for discipline.
- Lots of numbers and lots of "this is not legal advice."

I did not remember the benchmark numbers. There were too many of them.

## 3. What confused me

- At a glance (write-up): "both By the Book and plain AI given exact law text found the known sentence in 10/10 whole handbooks in round 2." So if plain AI ties you, what is the product's edge? The answer ("plain AI... flagged 6/10 clean handbooks") comes later in the same sentence block and is easy to miss.
- Technical execution (write-up): "on the planner key ... on the blind Codex key". I don't know what a "planner key" or "Codex key" is. They are never explained in plain words.
- "95% Wilson 77.3–99.2%" (write-up and README). Most judges won't know what that is, and it gets repeated many times.
- "so the California union is 112" (write-up, top). "Union" is math language. "112 different handbooks" would be clearer.
- "The [judge page](https://getbythebook.vercel.app/story)" vs "the live story" vs "judge path". Three names for one link.
- "The gallery below shows the project pages" (Presentation section), but the images are only listed as "*Image: ...*" lines.
- The AAP recess paragraph comes right after At a glance, before I know what the app does.
- "More current evidence" (write-up, Innovation section, and the same text in the README). It reads as pasted in and jumps to a different law (§44807.5) and suspension counts with no setup.

## 4. What I did not believe, or could not check

- "1,682 handbooks read; 154 with a clear match". Cited to repo JSON files. I did not open them (skimmer role). Plausible, but unverified.
- "California recess scored 20/21 (95.2%) ... The planner key has 42 labels revised after seeing results, so it is not fully blind." Credit for honesty, but it makes me trust the headline precision less. The answer keys are AI-made (planner, Codex), and only 6 items were person-labeled with a clear call. That's thin.
- "zero broken pages or links ... 1,248 pages". Could not check. Strong claim.
- "Lighthouse 100" is stated as "local", not production. Fine, but not proof.
- "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess..." on page 31. I did not open the PDF. It is the best claim in the entry, and I'd want to see it in the video.
- README: "Some saved law text may be outdated, including the California recess text". This undercuts the core California recess check, and it isn't explained.

## 5. The changes that would raise my score most

1. **Record a 2-minute video** of the Capri case: the handbook PDF page 31, the sentence highlighted, then § 49056 side by side. (+4 Presentation)
2. **Cut the write-up in half.** State each number once and put the Capri case and its quote at the very top. Move the Wilson intervals and key details to a "Method" link. (+2 Presentation, +2 Polish)
3. **Explain the edge over plain AI in one line**, e.g. "Plain AI with the law gave false alarms on 6 of 10 clean handbooks; mine didn't." (+2 Innovation, +1 Presentation)
4. **Fix or explain "saved law text may be outdated"** for California recess, and deploy the API/MCP or drop it from the pitch. (+2 Technical)
5. **Add the real screenshots** where the "*Image:*" lines are, and remove the pasted "More current evidence" block or give it a heading and one line of context. (+2 Polish)

## 6. What the video must show

- The problem in 10 seconds: a kid loses recess as punishment, and the law says that's not allowed.
- The live site: search a school, open a result, and show the quote beside the law.
- Click through to the real district PDF, page 31, so we see the sentence is really there.
- One quick look at the pipeline: AI reads the passage, then code checks the quote and grade scope.
- The scale number (1,682 read, 154 flagged) and one line about false alarms versus plain AI.
- Spanish toggle and Illinois, a few seconds each.
- Under 2.5 minutes, spoken in your own voice.

## 7. Skimmer notes

- The README has more structure than the write-up, but it's dense too. Its "Check my numbers yourself" section with `npm run reproduce` is a great idea and should be in the write-up.
- The honesty about limits is admirable, but there is so much of it that the pitch gets lost. One "Limits" section is enough.
- The `node -e '...'` one-liner in the README is unreadable. A script name would be better.
