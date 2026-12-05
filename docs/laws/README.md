# docs/laws — laws 3–5, checked against the official text

Read on 2026-11-26 from leginfo.legislature.ca.gov in a real browser (plain `curl` gets HTTP 403 there).

| Law | File | Draft card | Chosen? |
|---|---|---|---|
| Ed Code §§ 49010–49011 (free school, no required fees) | [pupil-fees.md](pupil-fees.md) | engine/cards/drafts/pupil-fees.json | yes |
| Ed Code § 49076.7 (no Social Security numbers) | [ssn-collection.md](ssn-collection.md) | engine/cards/drafts/ssn-collection.json | yes |
| Ed Code § 234.7(a)(1) (no citizenship / immigration questions) | [immigration-questions.md](immigration-questions.md) | engine/cards/drafts/immigration-questions.json | yes |
| Ed Code § 48901.7 (smartphone policy) | [smartphone-policy.md](smartphone-policy.md) | — | no: must-exist duty + whole-handbook exceptions |

To switch a card on (lead): copy the "Exact text" part of its file into `engine/laws/<textFile name>` (the card's
`law.textFile`), move the card to `engine/cards/`, run it on a small set, then set status "on".
The real example sentences in these files are for hand-checking only. Do not publish them.
