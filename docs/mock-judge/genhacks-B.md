# GenHacks — Judge B (software engineer, phone + repo, ~10 min) — By the Book

## 1. Scores

| Line | /25 | Why |
|---|---:|---|
| Impact | 18 | It's a real problem with real receipts: I opened the Campbell Union PDF and the page-31 recess sentence is on page 31, word for word. It's narrow though (3 laws, 2 states), and nothing shows a parent actually using it. |
| Technical execution | 19 | Search, school page, archive timeline and "Check a handbook" all worked on my phone. On the code side: AI proposes and plain TS decides (`engine/decide`, `engine/validate`), 798 vitest tests pass across 72 files in 5 s, and the first commit is Nov 25. The catch is that **the GitHub repo returns 404 to a logged-out judge.** I only scored the code because I was handed a local copy. With just the Devpost link I'd give ~12. |
| Creativity | 18 | Showing the exact sentence next to the statute next to Wayback captures ("in every copy since the law took effect") is a smart, inspectable design. "LLM fills a form, code checks it" is a known pattern, but it's well applied here. |
| Presentation | 13 | The first link the write-up tells me to click (`/judges`) is a 404. There's no video. Three "TO ADD" placeholders are visible, and there are internal notes to self ("Recheck the live event page and rules before submitting"). Relative doc links won't resolve on Devpost. The site itself looks clean. |
| **Total** | **68** | |

## 2. What I remembered after one minute
"1,795 handbooks read, 156 appear to conflict with state law." Then the Campbell sentence, "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess…", sitting next to Ed Code § 49056, which bans exactly that. That pairing works. The Wayback strip showing the sentence survived the 2024 law change is the detail that sticks.

## 3. What confused me (dead ends)
- **https://getbythebook.vercel.app/judges → 404 "Page not found".** It's the "Try it in 60 seconds" link at the very top of the write-up, and it's also step 1 of "Check it yourself". No `/judges` route exists in the code either, so this isn't a deploy lag.
- **https://github.com/Vedu-2011/by-the-book → 404** for a logged-out visitor (probably a private repo). The README's CI badge points there too.
- Step 5 says "Open the accuracy page". No such page exists (`/accuracy` is a 404). The accuracy test is a section inside `/method` ("How we check"). I found it, but only by guessing.
- Write-up links `docs/BUILD-LOG.md`, `docs/CREDITS.md`, `../public-data/live/bench.json`, `DEVPOST-arbiter.md` and `DEVPOST-teens-in-ai.md` are relative paths. On Devpost they go nowhere, and with the repo private I can't reach them anyway.
- Searching "Capri" lists **two** Capri Elementary schools, and the first is the Encinitas one. The write-up assumes I'll pick Campbell. Fine once you see it, but it's a stumble.
- The Capri school page header says "Grades K to 5, charter school". I didn't expect a district elementary to be labeled charter, so I'm not sure that's right.
- On a check result: "Read on Nov 28, 2026" and "Checked again on Nov 27, 2026" appear together, so the "checked again" date is earlier than the "read" date.
- The write-up says `public-data/live/baseline.json` "is not yet present in this snapshot", but the file exists in the code copy I was given. So either the doc or the repo is stale.
- "Planner key" and "Codex key" are never explained for an outsider. I had to work out that they're answer keys written by AI tools.

## 4. What I did not believe (and what I checked)
- "The quote in the result is the sentence extracted from that public file." **Checked, true.** I downloaded https://www.campbellusd.org/docs/parent-handbook/pdf (85 pages) and extracted the text. The recess sentence is on p. 31 and "Defiance of authority" is on p. 22, both matching the site.
- "19/20 (95%) clear matches right on the planner key, 18/20 (90%) on the blind Codex key". **Skeptical.** Both keys are AI-labeled, and the planner key had 42 labels changed after seeing results (the write-up admits this). The only human-labeled set is 6/6, which is too small to mean much. To be fair, they disclose all of this; it's honest but weak evidence.
- "Clear match" on the defiance card: the quote is a flattened table row, "B= Defiance of authority R= Conference, counseling, referral to PBIS team…, SST, suspension". I'd want a human to confirm that reading before calling it "every one of our checks agrees". The defiance check has no published benchmark (the README says so).
- "It takes about a minute" (Check a handbook). **Not tested on a new file.** Both the sample button and pasting the Campbell URL came back in about 2 s, so they're clearly cached. I didn't see a cold run.
- "Only code can make a clear match." **Checked in code, plausible.** `decide()` returns null unless `quoteInText` and `noPersonalData` pass, and it downgrades to "possible" on unknown scope or year, an override, or a maybe-note. That matches the claim.
- "Built during the hackathon": the first commit is 2026-11-25 ("phase 0 skeleton"). That fits, but 444 commits in about 3.5 days from a solo entrant means heavy AI-assisted building. That's disclosed (Claude Code, Codex), so it's not a problem, just a note.
- The law link (leginfo) returned 403 to my curl. It's probably fine in a real browser, but I couldn't confirm it.

## 5. The ONE change that would raise my score most
**Make the GitHub repo public, and make `/judges` a real page (or point the top link at `/school/43693936046536`).** Those are the two "does it work / did you build it" proof points, and both 404 right now. Fixing the repo alone takes Technical from ~12 to ~19 for a judge who only has Devpost. Fixing the judge link adds ~3 on Presentation. Together that's about **+8–10 points**. A recorded video would be the next +3.

## 6. Phone notes (375 px)
- No sideways scrolling on home, school, map or check (scrollWidth = 375). The text is big and readable.
- The top nav wraps onto two rows ("How we check · Data" on line 2). It's OK, but it pushes the headline down.
- The school page is very long (about 8,600 px for 2 findings). The 24 Wayback dots and the full statute text make me scroll a lot before reaching the second finding. A jump link or collapsed sections would help.
- The search results dropdown starts right at the bottom fold, so after typing I had to scroll to see the second "Capri" result.
- The check page result and the EN/ES toggle work fine on touch.
