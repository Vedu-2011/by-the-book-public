# Special education: restraint and seclusion (DRAFT — not on the site)

Upgrade 4 (prompts/special-ed-claude.md, Dec 5, 2026). Everything here is a **draft, not checked by a person**. The
card stays off on the site until Vedhanth labels the set and the card passes its test.

## What the card checks

One draft card, `engine/cards/drafts/restraint-seclusion.json`, from California Education Code §§ 49005.2, 49005.4 and
49005.8 (official text read Dec 5, 2026 on leginfo, saved in `engine/laws/edc-49005.md`; notes in
`docs/laws/restraint-seclusion.md`). It finds handbook text that appears to conflict with the law because it:
- uses seclusion or a restraint as a consequence or discipline, to make a student comply, for convenience or to
  retaliate (49005.2, 49005.8(a)(1));
- allows restraint or seclusion for less than "a clear and present danger of serious physical harm" (49005.4);
- allows prone (face-down) restraint (49005.8(a)(5), since Jan 1, 2025) or locked seclusion (49005.8(a)(2)).

How it works, the same way as the live cards: code shortlists passages that name restraint or seclusion next to one of
those reasons (no AI), the reader answers the card's question, and code makes the final call. Text that repeats the
law's limits ("serious physical harm", "shall not use", "last resort") can only reach "possible". So can text naming
property (another statute lets staff use reasonable force to stop property damage) or defining corporal punishment.
Test passages: 7 that must be caught and 8 that must never be clear (`tests/engine/drafts/draft-cards.test.ts`).

## What it cannot check (and why)

- **Discipline of students with disabilities (part b): no card.** Education Code § 48915.5 (saved in
  `engine/laws/edc-48915-5.md`) sends it to federal law: 20 U.S.C. 1415(k) and 34 CFR 300.530–300.537. Those rules
  turn on facts a handbook does not hold: whether the behavior was caused by the disability (the manifestation
  determination), whether 10 days of removals form a pattern, and what the IEP says. A handbook rule could only
  clearly conflict if it said, for example, "students with IEPs get no services while expelled". I searched the saved
  California handbook text for that kind of sentence and found none. "Manifestation determination" appears 686 times
  (a text search of the saved data, not a file in the repo), and the passages I read repeat the federal rule. So I skipped it, as the prompt says.
- **§ 56521.1** (emergency interventions for students with IEPs, saved in `engine/laws/edc-56521-1.md`): its bans
  (locked seclusion, prone restraint, four-limb devices) are the same as 49005.8, which the card already checks. Its
  other duties (a report, telling the parent within one school day, an IEP meeting within two days) are about what
  happens after an incident. My search of the saved text (not a file in the repo) found one handbook that states a notice deadline, and it says
  24 hours.
- **Inside 49005:** "avoid whenever possible" (49005.6), "no longer than necessary" and constant observation
  (49005.8(a)(6), (b)), and the least restrictive hold (49005.8(c)) depend on a real incident, not handbook words.
- **The logic check (docs/LOGIC.md)** has no words for restraint or seclusion. Its vocabulary covers recess, suspension,
  class removal and expulsion. So this card has no compiled logic rule yet; adding one means new vocabulary, not a
  new card. The existing logic and compiler checks still pass (`npx tsx scripts/compile.ts check`).
- **The shortlist needs a reason word nearby.** A sentence like "physical restraint may be used if a student is out of
  control" names no listed reason, so the code does not shortlist it. The set below can't show how often that happens.

## The label set (bench/special-ed)

- `npx tsx scripts/special-ed.ts set` ($0, no AI, no crawl). It uses the saved California handbooks for 2025–26 or later
  that the build counts as current: **126 shortlisted passages in 53 handbooks, 106 distinct wordings**. 54 of the
  wordings have no limit, exclusion or maybe word near them; 52 do. The passages without such words come from 18
  handbooks (`counts.json`, field `openHandbooks`). The set was built with the card as first committed (474780bc4).
  Review fixes later widened its limit and exclusion lists; I did not rebuild the set, because it was already labelled.
- `to-label.csv`: **40 passages** (seed 20261205): 25 of the 54 open wordings and 15 of the others, shuffled, contacts
  masked. **For Vedhanth to label** (column `label`: conflict / no conflict / cannot tell). Guide: `GUIDE.md`, written
  and committed before any label existed.
- Two blind AI readers, each given only the guide and the CSV:
  - reader one: a fresh Claude sub-agent (claude-opus-5-5) → `labels-claude.csv`, $0 API.
  - reader two: claude-sonnet-5-5, one API call → `labels-sonnet.csv` ($0.0472; answer saved in `reader2-answer.json`,
    so a rerun costs nothing). The plan was Codex, a different model family, but Codex was at its usage limit tonight.
    Both readers here are Claude models, so they may share blind spots.

## Early counts (draft, not checked by a person)

- The two readers agree on **39 of 40** rows (Cohen's kappa 0.94). The one split, row 20, is an IEP-meeting sentence
  with no restraint rule: cannot tell vs no conflict.
- Both readers say **conflict** on **7 of 40** rows, from **6 handbooks**. 2 are "open" rows (both prone, same
  handbook); 5 are rows the card can only call "possible" (they name property or corporal punishment). So on this
  set, code alone would make at most 2 of the readers' 7 conflicts clear. Three kinds of wording (counted over all 126 shortlisted passages in
  `bench/special-ed/wordings.json`, made by `npx tsx scripts/special-ed.ts wordings`):
  - **Prone restraint treated as allowed:** "If a prone restraint technique is used on a student, a staff member shall
    observe the student…", the rule from before Jan 1, 2025. Across all 126 shortlisted passages: 4 passages, **2
    handbooks**.
  - **"Reasonable restraint of a violent person to protect self, others, or property"**, in a list of allowed staff
    contact, with no serious-harm limit: **16 handbooks**. The card itself only reaches "possible" on this wording,
    because it names property. That is on purpose: a person should decide.
  - **"If it is necessary to protect others, physical restraint may be used"**, with no serious-harm limit:
    **2 handbooks**. The card only reaches "possible" here too: the passage also defines corporal punishment.
- These are AI answers on 40 passages chosen to include likely conflicts. They are not a rate for California, and they
  are not checked by a person. Wording rule: this text "appears to conflict with" the Education Code. Never "violates".

## Before it can go on the site

Must fix first (independent review, Dec 5):
- The quote check (`engine/validate`) never checks `find.mustAny`, and this card's `must` is empty. So a quote holding
  only a reason word ("refuse to comply") with no restraint or seclusion word could pass. This is an engine change that
  touches every card with `mustAny` (Illinois recess), so it needs its own step with a recount.
- A bare item from the law's "shall not do any of the following" list ("Use prone restraint.") whose header falls
  outside the passage window has no limit word in it. Only the reader keeps it from being clear.

1. Vedhanth labels `bench/special-ed/to-label.csv` (fill `label`, `labeler`, `date`).
2. Score the card's engine answers against his labels on the same rows (same bar as the live cards).
3. Only if it passes: switch the card's `status` to `on` in a separate, reviewed change.
