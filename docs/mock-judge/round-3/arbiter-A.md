# Arbiter Hacks V1: Judge A (3-minute skim: write-up + gallery only)

## 1. Scores

| Rubric line | Points | Why |
|---|---|---|
| Technical Execution (35) | 26 | Real pipeline: finds handbooks, pulls PDF text, Haiku fills fields, code checks the quote is on the page, plus a Z3 cross-check and saved benchmarks. That is a lot more than a chat wrapper. But I only have the write-up's word, and it says itself that the 14 MN/OK findings failed or have not run their accuracy tests. |
| Innovation & Originality (25) | 19 | "Handbook sentence next to the law it breaks, with the page picture" is a fresh idea I haven't seen. The Internet Archive timeline ("the sentence was there before the law took effect") is the best idea here, and the write-up buries it in one sentence. |
| Completeness & Polish (25) | 16 | The screenshots look finished and calm. But the numbers don't agree from picture to picture (see section 3), and the "family page" image shows a filler sentence ("These include, but are not limited to, the following:") as if it were a finding. Those two things made me trust the product less. |
| Presentation & Demo Clarity (15) | 7 | No video. The write-up is long and full of words a judge doesn't know (Wilson intervals, "planner key", "blind Codex key", "handbook families", "census set"). The opening and screenshot 2 are clear. Most of the rest I skimmed past. |
| **Total** | **68 / 100** | |

## 2. What I remembered after one minute

- Some California school handbooks still say teachers can take away recess as punishment, and a 2024 state law says they can't.
- The site shows the handbook sentence, the page picture and the law next to each other. Capri Elementary, page 31.
- "106 handbooks appear to conflict." (Then the write-up says 120, and I lost track.)
- An Illinois advocacy group's director said it would help. That quote works well.

## 3. What confused me

- **The headline number changes.** Write-up "The number": "2,085 handbooks read across four states; 120 findings appear to conflict." Gallery 01 (home): "106 school handbooks… We read 1,682 handbooks from California and Illinois." Gallery 07 (method): "So far: 1,294 handbooks read, 76 with a rule that appears to conflict." Gallery 05: "The headline counts only findings… 382 today" and "cover 319 published findings." So I saw 76, 106, 120, 319 and 382, and 1,294, 1,682 and 2,085. I can't tell which number is the headline.
- **The family page picture (gallery 04):** "The same words in 303 handbooks in 180 districts" with the most common wording "These include, but are not limited to, the following:". That isn't a rule, it's a lead-in phrase. It looks like a bug in the matching, and it sits in the gallery.
- **"Two checkers."** Gallery 03: "Two separate checkers must agree before this is shown." Gallery 05: "Two checkers must agree" = plain code + Z3. Write-up: "only when the engine and both readers agree" (= two AI readers). Is that two checkers or three, and which ones?
- **Write-up, Technical Execution:** "clear precision was 20/21 on the planner key (95.2%; Wilson 77.3–99.2%), 18/20 on the blind Codex key… The planner key includes 42 revised labels and is not fully blind." I don't know what a planner key or Codex key is. This reads like an internal log.
- **Write-up:** "California has 59 recess and 19 defiance families, with two shared; its unique total is 76." I don't know what a "family" is at this point. It's explained later, by the gallery caption.
- **Write-up, Presentation:** "The seven pictures in `docs/gallery/devpost/`". A judge doesn't have a repo folder. Just say "the gallery above".
- **Gallery 05:** "Today: 3 pass · 1 do not all pass · 3 have no number yet." A self-check page that mostly says "no number yet" makes it look unfinished.

## 4. What I did not believe, or could not check

- "No broken links, serious/critical axe issues, or mobile horizontal overflow" on "1,248 production and preview pages". Possible, but I couldn't check it in a skim, and it doesn't fit next to "two Spanish pages still contained English".
- "Local Lighthouse checks scored 100 across four categories". I didn't open the site (my role says not to). Nothing on the page backs it up.
- The baseline section ("plain AI with law text… flagged 6/10 handbooks judged clean") is the most persuasive technical claim, but the sample is 10 handbooks and the prompts live in `docs/BASELINE.md`, which a judge won't open.
- The Capri quote: gallery 01 and 02 show the highlighted page picture and the matching sentence, and the § 49056 text on screen does say recess can't be denied except for physical-safety reasons. On what I could see, the example holds together. I did not open the PDF.

## 5. Changes that would raise my score most

1. **Use one headline number everywhere** (write-up top line, home picture, method picture). Say "106 handbooks" in big type, then one line saying what the other numbers are. +5 (Completeness 3, Presentation 2). About 1–2 hours.
2. **Make a 2-minute video** that follows Capri: handbook page → law → archive timeline → "check any handbook". +4 (Presentation). About 4–6 hours.
3. **Replace gallery 04** with a family page whose sentence is an actual recess or defiance rule, and fix or hide boilerplate families like "These include, but are not limited to". +3 (Completeness 2, Technical 1). About 1–3 hours.
4. **Cut the accuracy section to 3 plain lines** ("We hand-checked 21 California findings; 20 were right. Illinois: 22 of 22.") and move the Wilson intervals, keys and census details to a link. +3 (Presentation 2, Technical 1). About 1 hour.
5. **Put the Internet Archive timeline up front as the "wow"** ("this sentence stayed in the handbook through the July 2024 law change"), with its own gallery picture. +2 (Innovation). About 1 hour.

## 6. What the video must show

- In the first 10 seconds: a parent's problem ("my kid lost recess for talking") and the law that says they can't do that.
- Search a school → the Capri finding → the real PDF page highlighted → § 49056 beside it.
- The archive timeline: the sentence still there after the law took effect.
- The "check any handbook" flow running for real, not a stub, even if sped up.
- A single number on screen at the end (106) said the same way as in the write-up.
- About 10 seconds on how it's checked: AI reads, plain code verifies the quote is on the page, an unsure result is not shown. No percentages with intervals.
- The advocate quote as a closing card.

## 7. Other notes (skimmer)

- The write-up spends more words on hedges ("does not establish", "not a guarantee", "not a legal ruling") than on what it does. One clear disclaimer is enough. Repeating it reads as nervous.
- "This write-up is for Arbiter Hacks V1… also entered in GenHacks and Teens in AI" is fine but doesn't need to be there.
- The UI in the pictures is clean and readable, and screenshot 02 is the strongest image. Lead the gallery with it.
