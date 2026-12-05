# GenHacks — Judge A (busy skim, ~3 min) — By the Book

## 1. Scores

| Rubric line | Points /25 | Reason |
|---|---:|---|
| Impact | 18 | It's a real problem with a real hook: a 2026-27 handbook still says teachers can take away recess, two years after a law banned it. But I couldn't tell who acts on this. The write-up says "It gives families a place to start their own questions." It never says what a parent actually does next, or whether any school changed anything ("0 marked fixed"). |
| Technical execution | 19 | 1,795 handbooks across 2 states, a PDF pipeline, AI reads but code decides, and a frozen benchmark with blind and non-blind keys. For a 3-day-old project that's strong, and the precision numbers make it believable. I lost points on two things. The write-up admits the planner key has "42 labels revised after seeing results". And the image "with a stubbed local reply and illustrative passage counts" makes me wonder what else is staged. |
| Creativity | 18 | The Internet Archive timeline is the original part. It shows the sentence was there before the law and is still there now. The rest is the familiar "LLM extracts, rules verify" pattern, done carefully. |
| Presentation | 13 | No video, and "Video: TO ADD" sits in the very first block. So does "Compared with the simple ways: TO ADD". The screenshots are clean and readable. But the write-up is long, hedges in nearly every paragraph, and is full of repo file paths that mean nothing to a judge. |
| **Total** | **68 / 100** | |

## 2. What I remembered after one minute
- A handbook sentence: "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…" is still in a 2026-27 handbook. The law, § 49056, says no.
- The headline "1,795 handbooks read. 156 have a rule that appears to conflict." The big yellow numbers on the home page do their job.
- The Archive timeline: 24 saved copies, and the sentence is there before and after the law took effect on Jul 1, 2024. That was the moment that stuck.
- AI reads, code decides, and there is an accuracy score of 19/20.

## 3. What confused me
- Three different California numbers: 114 (top block), 76 recess + 45 defiance (home page "By law"), and "seven appear in both". I had to do the math myself (76 + 45 − 7 = 114). On a skim it looks like the numbers don't agree.
- Three answer keys ("planner key", "blind Codex key", "person-labeled practice set") with three different numbers of passages decided (80, 75, 28). I don't know what a "planner key" is, or why an AI coding tool (Codex) is grading the answers. That sounds like AI grading AI.
- Is the main entry point the judges page, the story page, or the home page? The write-up points at /judges, but the video script is built around /story.
- "Handbooks marked fixed: 0". Is that a result (no school fixed it) or a feature that doesn't exist yet? I couldn't tell.

## 4. What I did not believe (exact phrases)
- "18/20 (90%) on the blind Codex key". A key labeled by another AI isn't what I'd call ground truth, and calling it "blind" doesn't settle that.
- "The planner key includes 42 labels revised after seeing results and is not fully blind". The honesty is good, but now I distrust the 95% headline.
- "A handbook check flow; stubbed example" / "with a stubbed local reply and illustrative passage counts". Why is a staged screenshot in the gallery of a project that's about evidence?
- "I started this project on Nov 25, 2026". That's 1,795 handbooks, two states, Spanish, a map, an archive timeline and benchmarks in about 3 days. I'd want to see the commit history before I believed the scope.

## 5. The ONE change that would raise my score most
**Record and put up the video, and delete every "TO ADD" from the top block.** Presentation would go from 13 to about 19 (+6). The first 60 seconds of the script are already the best part of the whole submission: sentence, then law, then 24 saved copies, then 1,381 handbooks. Right now I only get that story if I dig for it. Second choice, worth about +2 to Impact: one line on what a parent does with a match (for example, a pre-written note to the principal).

## 6. What read as AI-written or padded
- "It gives families a place to start their own questions. It does not make a legal decision for them." The disclaimer tone comes up again and again in nearly every section.
- "This example is also a useful architecture trace." and "The first picture establishes the counts. The next puts a real sentence beside the law." The whole "Reading the gallery" section just narrates the images. It's padding.
- "AI can help with reading lots of text, but its answer can be wrong. I use the model for a small reading task, then use ordinary code to check what can be checked." This sounds like a generic AI-safety paragraph, not a creativity pitch.
- "I will add the video and baseline only after each is real and checked." This is internal process talk. It doesn't belong in a public submission.
- Repo paths in the prose (`public-data/live/index.json`, `public-data/live/states/il/index.json`, repeated 3+ times). That reads like a build log, not a pitch.
- The paragraph that restates the GenHacks rules back to the judges ("GenHacks scores Impact, Technical execution, Creativity, and Presentation, each at 25%…").
