# GenHacks (AI track): Judge A, the skimmer

I spent about 3 minutes and read only the Devpost write-up and the README. I did not open the site or any link.

## 1. Scores

| Rubric line | Points | Why |
|---|---:|---|
| Impact | 17 / 25 | The problem is real: school rules that break state law, and parents can't easily check them. 154 handbooks with a clear match across two states is a solid number. But the page never tells me who got hurt or how many students are covered. It just says "a place to start their own questions." The impact is buried under caveats. |
| Technical execution | 21 / 25 | This is clearly a lot of real work for a project started Nov 25: 1,682 handbooks read, a pipeline, an AI reader with code checks after it, a precision benchmark with confidence intervals, two states, Spanish, an archive timeline, an API, and a `npm run reproduce` command. I lost points because I can't see it work (no video), and some parts are "not yet deployed" or "stubbed." |
| Creativity | 18 / 25 | Comparing handbooks with state law is a fresh idea. "AI proposes, code verifies the quote is on the page" is a good design, and the repealed-law finder is a nice touch. The interface and the output (a quote, a law link, a label) are what I'd expect, though. |
| Presentation | 11 / 25 | There is no video, and half of this line is the video. The write-up is dense, full of numbers, and hedged in almost every paragraph. It repeats the "seven handbooks overlap, so 112" fact three times. It uses insider words ("planner key", "Codex key", "rule card", "by construction"). I had to work to find the one-sentence pitch. |
| **Total** | **67 / 100** | |

## 2. What I remembered after one minute

- It checks California and Illinois school handbooks against state law (recess and willful-defiance suspension).
- 154 handbooks look like they conflict with the law, and 0 are marked fixed.
- An AI reads passages, then plain code checks the quote is really on the page.
- One real example: Campbell Union, page 31, "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess."
- Not much else. The rest blurred into percentages and disclaimers.

## 3. What confused me

- Write-up, AT A GLANCE: "By the Book also found 10/10 by construction". I don't know what "by construction" means here. It sounds like the test was built so the app could not miss.
- Write-up, AT A GLANCE: "Plain AI with the law flagged 6/10 clean handbooks, so the comparison does not show that the simple method is uniformly worse." So is the app better than plain AI or not? The headline comparison argues against itself.
- Write-up, Technical: "20/21 ... on the planner key, 18/20 ... on the blind Codex key". What is a "planner key"? Who is Codex? A judge who doesn't know the builder's tools won't follow this.
- Write-up, Technical: "The planner key includes 42 labels revised after seeing results and is not fully blind". This reads as "the answer key was changed after seeing the answers." Being honest is good, but it makes me trust the 95% less.
- Write-up, Presentation: "a check-in-progress image with a stubbed local reply and illustrative passage counts". Is the "Check a handbook" feature real or mocked?
- Write-up, top: the AAP recess paragraph stands alone with nothing tying it to the app.
- Write-up and README, "More current evidence": "8,574 statewide defiance-only suspensions in 2025–26 and 21,465 in 2021–22; these separate year totals do not show a link to handbook wording." Why include a number and then say it proves nothing?
- Write-up: "These endpoints are not yet deployed on the current production site". Then why list them as built?
- Write-up, Presentation: "Try the [judge page](.../story)". It's called the judge page but the link goes to /story.
- README, Limits: "Some saved law text may be outdated, including the California recess text". That's the main law in the main example. This worries me a lot.

## 4. What I did not believe, or could not check

- "1,682 handbooks read; 154 with a clear match": I didn't open the JSON files (my role doesn't allow it). The README and write-up numbers agree with each other (75 + 44 − 7 = 112; 112 + 42 = 154; 1,294 + 388 = 1,682; 7,680 + 2,537 = 10,217). The arithmetic checks out.
- "95.2% (95% Wilson 77.3–99.2%)": 20/21 = 95.2% is right. I didn't recompute the interval.
- "I started this project on Nov 25, 2026" with a Nov 26 data snapshot of 1,682 handbooks: that's very fast. I'd want the git history or build log to believe it all happened during the event. I could not check it.
- "Claude Haiku 5.5" (write-up) vs "Claude Haiku" (README): a small mismatch, not checked.
- Benchmark dates: the write-up calls everything Nov 26, but the README says "The November 27, 2026 benchmark passes". It's a small mismatch, but it makes me wonder which numbers are current.

## 5. The changes that would raise my score most

1. **Record a 2-minute video** (+6, Presentation). This is the biggest gap.
2. **Rewrite the top of the write-up as a 3-line pitch plus one story** (+3, Presentation; +1, Impact). For example: "A teacher can take away recess as punishment, says this handbook. California law says otherwise. I found 154 handbooks like this." Move the precision tables and caveats lower down. Say "this is not legal advice" once, not in every paragraph.
3. **Fix the baseline wording** (+2, Technical/Creativity). Lead with the clear win: the app's quotes were on the cited page 12/12 times, and plain AI wrongly flagged 6 of 10 clean handbooks. Drop "by construction" and "not uniformly worse," or explain them in plain words.
4. **Give a people-impact number** (+2, Impact). How many schools or students are under those 154 handbooks? The write-up says district handbooks cover many schools, so add them up. The repealed-law finder already does this ("covering 34 schools").
5. **Rename the jargon and fix the loose ends** (+1 to +2, Presentation/Technical). Call the keys "Answer key 1 (built by me)" and "Answer key 2 (blind, built by a second AI)". Either deploy the API or don't list it. Say whether the recess law text is current.

## 6. What the video must show

- In the first 15 seconds: the problem in one sentence, plus the headline number (154 handbooks, 0 fixed).
- A live search for a real school (Capri Elementary), then the page 31 quote opening in the real PDF next to Education Code § 49056.
- The AI step happening, then the code check passing or failing. Show a case where the AI's quote was rejected because it wasn't on the page. That's the "AI does real work and we verify it" moment.
- A live run of "Check a handbook" (not the stubbed one), or a clear note that it's recorded.
- The map, the Illinois result and the Spanish toggle, a few seconds each.
- 10 seconds on accuracy: one number, said simply.
- End with what a parent does next.

## 7. Skimmer notes

- The write-up reads like it was written to survive a fact-checker, not to win over a judge. Every claim comes with its limits right next to it. I respect the honesty, but in 3 minutes I mostly remember hedges.
- The README is stronger than the write-up. It has a clean "How it works" list, a diagram, and a one-command reproduce. Copy its first lines and the six-step list into the Devpost.
- Seeing a confidence interval in a high-school hackathon entry stands out in a good way, but it needs one plain sentence saying what it means.
