# Arbiter Hacks V1, General track: Judge B (software engineer, about 10 min, phone + repo)

## 1. Scores

| Rubric line | Pts | Reason |
|---|---:|---|
| Technical execution (35) | 26 | The pipeline is real: directory, crawl, page text, Haiku reader, then about 400 lines of plain TS in `engine/validate` and `engine/decide` that check the quote is really on the page, grade and year scope, override words, and phone numbers or emails. There are about 600 test cases across 72 test files. Points off because I could not open the repo as a logged-out judge (404). The rules also look like regex patches piled up for one handbook after another (`HIGH_SCHOOL_WORDS`, `SECOND_RECESS`, `FORBIDS`). The headline precision rests on 20 clear calls per key. |
| Innovation & originality (25) | 18 | Putting the sentence next to the law, with a link to the school's own PDF, is the right idea. The Wayback timeline ("24 saved copies, 2021 to 2026, before and after the law") is the part I hadn't seen before. Under the hood it's still a "read the PDF, flag it" LLM app. |
| Completeness & polish (25) | 15 | The live site is good on a phone. Home, search, school page, Spanish, Illinois, map, method and check all load fast at 375 with no sideways scroll. But the write-up's own first link (/judges) is 404, the repo is 404, there's no video, the baseline says "TO ADD", and the relative doc links are dead on Devpost. |
| Presentation & demo clarity (15) | 7 | The write-up is careful to the point of being hard to read. Two "TO ADD" slots, terms like "planner key" and "blind Codex key", and a lot of hedging. The home page itself does a better job than the Devpost does. |
| **Total** | **66 / 100** | |

## 2. What I remembered after one minute
- "1,795 handbooks read. 156 appear to conflict with state law."
- The Capri / Campbell Union sentence: "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…" shown next to EC § 49056. It's on the home page, so I didn't have to hunt for it.
- "AI reads, code decides."
- The sentence was in every saved copy since 2021, including after the law took effect.

## 3. What confused me (broken links and dead ends)
- **https://getbythebook.vercel.app/judges is 404.** It's the "Try it in 60 seconds" link at the top and step 1 of "Check it yourself". The very first thing the write-up asked me to do failed.
- **https://github.com/Vedu-2011/by-the-book is 404 when logged out.** The event requires a public repo. On a real judging day that alone could get it disqualified, or at least cut technical points hard.
- The links to `../public-data/live/bench.json`, `AUDIT-1.md`, `DEVPOST-genhacks.md` and `DEVPOST-teens-in-ai.md` are relative paths. They lead nowhere on Devpost, and with the repo private I couldn't follow them anyway. https://getbythebook.vercel.app/data/bench.json is also 404.
- No /accuracy page. The accuracy numbers are a section further down /method. The write-up says "Open the method and accuracy pages", plural, so I went looking for a second page.
- Searching "Capri" returns two schools (Encinitas and Campbell). It's fine, but step 2 doesn't say which one.
- The /data page says "Everything the site shows about California schools", and its downloads are California only. Illinois data isn't offered there.
- The "Also entered in GenHacks / Teens in AI" lines tell me this is one project submitted to several events.
- The first commit is Nov 25, 2026, and there are 444 commits by Nov 28. If Arbiter's build window began later, I'd ask which parts were made during the event.
- The AAP link returned 403 to my fetcher. Probably bot blocking, but I couldn't confirm the quote.

## 4. What I did not believe (or couldn't verify)
- "**California recess scored 19/20 (95%)**". That's 20 clear calls on an AI-written key whose labels were partly revised after seeing results ("42 labels revised after seeing results"). The second key gives 18/20. These are small numbers, and two of the three keys are AI. I'd trust the 6/6 human set more if it were bigger than 6. Kudos for saying all this openly, but it does lower the claim.
- "**Only code can publish a clear or possible match.**" I read `engine/decide/index.ts`. It's true that `level` is set by code. But the reader's `verdict`, `isPunishment` and `safetyExceptionOnly` fields still gate the result (`decide()` returns null on `no_conflict`). So the AI is a gate, not only a form filler. It's fair, just a softer claim than it sounds.
- "**26/26 page loads… zero axe issues… Lighthouse 100**". These are local checks I can't see without the repo. My own check at 375px agreed with no overflow and fast loads (home 0.12s, /method 0.5s).
- The Capri school page says "charter school". I didn't verify that. If it's wrong, the scope check (`school.charter && !card.scope.charters`) depends on it.
- "Video: TO ADD" and "Compared with the simple ways: TO ADD". There's nothing to judge. Yet `public-data/live/baseline.json` and `docs/BASELINE.md` exist in the code with commits like "baseline: publish baseline.json". So the comparison is apparently done and just isn't in the write-up.

## 5. The ONE change that would raise my score most
**Make the repo public and fix or remove the /judges link** (and point the doc links at full GitHub URLs). That's about **+8 points** in total: the repo is a hard requirement and gets technical credit back (+4), and the first click wouldn't be a 404, which helps completeness and presentation (+4). Adding the baseline numbers that already exist in the repo, plus the video, would be the next +5.

## 6. Phone notes (375px)
- No horizontal scroll on the home or school page. Tap targets are big. The EN/ES toggle is easy to hit.
- The nav wraps to two rows ("How we check" and "Data" drop to the second line). That's OK, but the header eats about a third of the first screen on the school page.
- The Capri school page is about 8,600px tall, and the first clear-match card starts below the fold. The "2 sentences… appear to conflict" summary should jump to the quote, or the quote should sit higher.
- The home page's "One of them, word for word" card is the best thing on the phone. Lead with it.
