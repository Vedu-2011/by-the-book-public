# Reused wording in school handbooks

This report searches saved handbook text for sentences already flagged by the published checks and for long passages that appear in more than one handbook. It says where the same words appear. It does not tell us who wrote them first, or why a district used them.

## How the match works

The sentence search starts with every sentence in a published clear or possible finding and every saved repealed-rule mention. It normalizes case, spacing, common quote marks, HTML entities, and words split by a hyphen at a line break. Five consecutive words make a candidate. A candidate is kept when word-by-word Smith–Waterman alignment has a five-word exact run and either a normalized score of at least **0.72**, or at least **8 aligned words** covering at least **80% of the shorter sentence**. Exact words score +2; a changed word or a gap scores −1. The report keeps each member's printed wording, page, school year, district, and linked schools.

Whole-handbook candidates use 32-value MinHash fingerprints over five-word runs (16 bands of two values), then check candidate pairs against exact runs and exact five-word shingle overlap. The minimum longest exact run is **100 words within a district** and **140 words across districts**. Groups use single-link connections: if A meets B and B meets C, all three are shown together, even if A and C do not meet directly. Cross-district groups are separate from same-district groups. Books with no linked district are left out of both.

The initial 0.72 threshold was set before the full family scan. A 100-pair, same-page calibration included 50 originally accepted candidates and 50 nearest below-threshold pairs. Codex, an AI assistant and not a person, read the 100 pairs and found that all of them shared the same or a close wording. The original threshold accepted 50 of 100; the added aligned-word/shorter-coverage rule accepts 96 of 100, including 46 of the 50 near misses. All 50 originally accepted pairs were true wording matches. This intentionally hard, same-page sample measures recall on truncated variants; because it contains no unrelated pairs, it does not estimate general precision. Four misses were short fragments below the 8-word minimum. The newspaper investigation [“Copy, Paste, Legislate”](https://publicintegrity.org/politics/state-politics/copy-paste-legislate/how-we-uncovered-10000-times-lawmakers-introduced-copycat-model-bills-and-why-it-matters/) used shared word strings to find repeated model legislation; the [Legislative Influence Detector](https://dssgfellowship.org/lid/) describes local sequence alignment.

This method misses the same idea written in different words, short sentences, or text changed enough to lose the required exact run. A high family count is a review lead, not evidence of plagiarism or a finding that a policy is wrong. Sentence matches that also occur in a saved law file are marked in the JSON so a law quotation is not mistaken for a handbook-created rule. A match means only that the wording occurs in the saved file. A law match means the sentence appears in a saved law text file, not that the saved file is current: the saved California recess text was replaced with the official text on Nov 28, 2026 (see [`LAW-AUDIT.md`](LAW-AUDIT.md)).

`public-data/live/reuse.json` contains the totals and the complete family members. An “earliest in our data” year is only the earliest year among the saved members; it is not an origin date. A school count is limited to schools linked in the saved public records. It is not a count of students.

## Sentence families with the most handbooks

The table lists the ten sentence families with the most linked handbooks. “Schools” counts linked school records; “districts” counts linked district codes. The wording is the most common saved variant.

| Common saved wording | Handbooks | Schools | Districts |
|---|---:|---:|---:|
| These include, but are not limited to, the following: | 303 | 603 | 180 |
| Administrators, school officials, or other school personnel engaged in the performance of their duties. | 208 | 786 | 118 |
| Discipline method in which a person deliberately inflicts pain upon a student in response to the… | 75 | 148 | 58 |
| Corporal punishment is illegal and will not be used. | 73 | 114 | 53 |
| When other means of correction fail to bring about proper conduct. | 38 | 294 | 30 |
| In-school suspension, or out-of-school suspension. | 35 | 32 | 20 |
| Class Suspension: A teacher may suspend any student from class for the day of the suspension and… | 31 | 177 | 19 |
| Committing an obscene act or engaging in habitual profanity or vulgarity. | 19 | 39 | 17 |
| Restrict for disciplinary purposes the time a pupil is allowed for recess. | 18 | 48 | 6 |
| Action, including removal from the bus transportation program or suspension if the behavior rises to the… | 8 | 36 | 6 |

## Whole-handbook families with the most members

These families meet the long-passage threshold. The printed excerpt is a shared stretch from the cited pages, not a claim about who supplied it. Where the shared stretch contains an explicit publisher, association, copyright, or “prepared/provided by” line, that exact line is recorded; otherwise no source is named.

| Family | Type | Handbooks | Schools | Districts | Longest shared stretch |
|---|---|---:|---:|---:|---:|
| Whole-book family 1 | Across districts | 86 | 153 | 63 | 693 words; 2,163 runs of 5+ words; 531 runs of 10+ |
| Whole-book family 2 | Across districts | 55 | 99 | 33 | 672 words; 6,716 runs of 5+ words; 969 runs of 10+ |
| Whole-book family 3 | Across districts | 26 | 0 linked | 22 | 621 words; 6,407 runs of 5+ words; 832 runs of 10+ |
| Whole-book family 4 | Across districts | 16 | 150 | 11 | 680 words; 2,592 runs of 5+ words; 494 runs of 10+ |
| Whole-book family 5 | Across districts | 12 | 46 | 10 | 1,312 words; 386 runs of 5+ words; 26 runs of 10+ |
| Whole-book family 6 | Within one district | 10 | 9 | 1 | 510 words; 66 runs of 5+ words; 30 runs of 10+ |
| Whole-book family 7 | Within one district | 9 | 7 | 1 | 695 words; 5,375 runs of 5+ words; 541 runs of 10+ |
| Whole-book family 8 | Within one district | 9 | 7 | 1 | 571 words; 707 runs of 5+ words; 154 runs of 10+ |
| Whole-book family 9 | Within one district | 8 | 7 | 1 | 671 words; 2,250 runs of 5+ words; 450 runs of 10+ |
| Whole-book family 10 | Across districts | 7 | 58 | 6 | 530 words; 3,154 runs of 5+ words; 412 runs of 10+ |

The JSON records, for each pairwise shared stretch, the longest exact word run, the counts of exact runs of at least five and ten words, five-word overlap scores, pages, and any qualifying printed attribution line. Sentence members also show their difference from the most common wording and whether that sentence appears in saved law text.

## Saved reader records

Saved AI ledgers contain **9,919 calls** and **7,562 per-card recording files**, with **5,075 distinct saved passage hashes**. Each recording stores a passage hash, not the passage body. The publisher tries to recover each hash by replaying passage selection over saved local text; five hashes did not resolve. Since the complete set of passage bodies cannot be confirmed, this report leaves the distinct cleaned passage count and possible “read once” savings blank. No AI calls are made by this work.

## Answer differences

The JSON lists places where a sentence family has published clear/possible answer differences, and pages with no saved published finding for that rule. A missing finding cannot by itself distinguish a reader answer of “no conflict” from a handbook that was not counted. The likely reason is therefore labeled as a review question: check school grades, school year, whether the handbook was counted, and the saved reader answer. This report does not change the checking engine.

## Sample check

Codex, an AI assistant and not a person, did this check. The 20 largest sentence families were checked first. All **1,168 of 1,168** listed member sentences were found on the cited page in the saved handbook text, and all 20 families passed that membership check. The three largest were also reviewed by wording: the common “These include” line, the school-personnel line, and the corporal-punishment definition appear on the cited member pages. The separate 100-pair calibration is described above. These checks confirm that reported members exist on the cited pages; they do not test for the same idea written differently.

## Clear-finding count units

`reuse.json` reports 481 published clear finding IDs, matching the site's measure: 344 in California and 137 in Illinois. The reuse source corpus contains 555 clear source records, including source records that are not current published findings; that count is named `clearSourceRecords`. The multi-district wording measure uses the 481 published IDs: 96 of 481 (20.0%) currently appear in a multi-district sentence family.
