# By the Book — demo video script (one video for Arbiter, FRONTIER//26 and GenHacks)

> This is the record of the published video, so it keeps the number the video says. Since Dec 25, 2026 the right line is: the text of
> 2,082 school documents, most of them handbooks (3 spam pages were taken out). The 120 did not change.

Target: **2:30–2:45 spoken**, read at a normal pace (about 140 words a minute). Arbiter needs 2–3 minutes; GenHacks allows
up to 3:00. Keep the cut between **2:05 and 2:55**. Vedhanth reads it in his own voice (ask before using an AI voice).
Clips: `GenHacks/_video/clips/` (shot list: `docs/SHOTLIST.md`). Every number here is from the live
`/api/v1/stats`, `public-data/live/` or `docs/CLAIMS.md`; every quote is in `docs/SOURCES.md` → People quoted.

Word count of the spoken lines below: 386 before the v2b cut (job 097c removed one 8-word sentence about testing every law first, so 378) → about 2:35 at 150 words a minute, 2:45 at 140. If a read-through runs over 2:45, cut the Spanish line first, then the Thompson quote.

---

**[0:00 — clip c03, page picture with the red box]**

“Loss of recess may be issued by any staff member.”

That's page 19 of Charles F. Brown Elementary's handbook for the 2025–26 school year.

**[0:08 — clip c02, the law text under it]**

California law says an elementary student “shall not be denied recess” unless they're an immediate threat to someone's physical safety.

So this handbook text appears to conflict with the law. And it's not the only one.

**[0:20 — clip c01, home page numbers]**

I built By the Book. It read 2,085 public school handbooks in California, Illinois, Minnesota and Oklahoma. 120 of them print a rule that appears to conflict with state law. Taking away recess as punishment. Suspending kids for “willful defiance.”

**[0:38 — clip c04, school page]**

Every finding shows the exact sentence, the page, a link to the school's own file, the day I read it, and the law.

**[0:50 — clip c06, check page → logic panel]**

The hard part isn't finding the word “recess.” It's telling “staff may take away recess” from “staff may not.” So AI reads, and code decides.

Claude reads a few short passages and fills in a form: what happens, to which grades, any exceptions. Then plain code checks that the quote is really on that page, that the grades and year fit, and that nothing nearby changes the meaning. A second checker, the Z3 solver, answers the same question a different way. In California and Illinois, two more AI readers checked the clear findings without seeing the answer. If anything's unsure, it says “possible,” not “clear.”

**[1:30 — clip c08, method page accuracy section]**

California recess: 20 of 21 clear calls right on one answer key, 18 of 20 on a blind one. Illinois: 22 of 22 and 21 of 22. The defiance check isn't there yet, and the site says so.

**[1:50 — clip c05 search, then c09 Spanish]**

Type your school, district or city. Or paste any handbook link and check it live. The site works in Spanish too.

**[2:02 — clip c10 Illinois, quote on screen as text]**

I sent examples to experts. Cassie Creswell, who leads Illinois Families for Public Schools, wrote that it “would be helpful for advocates talking to policymakers at the state level.” Hannah Thompson, who directs the University of California's Nutrition Policy Institute, wrote: “this could be incredibly useful.”

**[2:20 — clip c12 repealed, or c11 map]**

Next: each school's real suspension numbers next to its rule, and a yearly re-read to see which handbooks get fixed.

**[2:30 — back to clip c03, the red box]**

By the Book never says a school broke the law. It shows you the sentence, the page and the law, and lets you decide.

By the Book.

**[~2:40 — end card: getbythebook.vercel.app · github.com/Vedu-2011/by-the-book-public]**

---

## Fact check for every spoken line

| Line | Source |
|---|---|
| Page 19 quote, Charles F. Brown Elementary, 2025–26 handbook | `public-data/live/results/09619296005599.json` (doc `ed31fdc38f8a01f3`, `schoolYear` 2025-26, finding page 19); live home page |
| “shall not be denied recess … immediate threat to the physical safety” | § 49056(a)(4)(A) text shown on the live home page and school page; `docs/SOURCES.md` → Recess, § 49056 |
| 2,085 read, 120 appear to conflict, four states | `/api/v1/stats` on Dec 17, 2026 (1,294 + 388 + 296 + 107; 76 + 30 + 9 + 5) |
| Recess + willful defiance are the rules | live home “The rules we check” table |
| Logic check, made-up students, Z3 | live `/check` result for the Charles F. Brown sample (“4 made-up students tried”, “Two separate checkers (TypeScript and the Z3 solver) gave the same answer”); `docs/LOGIC.md` |
| Two AI readers, blind, CA + IL | `docs/CLAIMS.md` (census rows), `docs/CENSUS.md` |
| 20/21, 18/20, 22/22, 21/22, defiance below minimum | `public-data/live/bench.json`, `states/il/bench.json`, `bench-defiance-suspension.json`; `docs/CLAIMS.md` |
| Creswell and Thompson words | `docs/SOURCES.md` → People quoted (both are exact substrings of the approved quotes) |
| Spanish, live check, search | live `/es`, `/check`, home search (clips c09, c06, c05) |
| “Next” items | `docs/DEVPOST-arbiter.md` → What's next (work in progress, said as plans) |

Do not add: anyone who is not listed in SOURCES.md → People quoted, anything Derek Black said on the Dec 3 call, “illegal”, “violates”, “broke the law” (except in the line that says the site never says it).
