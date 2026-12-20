# By the Book research dataset — codebook (version 1.0.0)

Every file here is made by `npx tsx --conditions=react-server research/dataset/build.ts` from the published data in
`public-data/live/`. No AI runs in that step. `MANIFEST.json` lists every file with its row count, size and SHA-256;
`SHA256SUMS.txt` is the same list for `shasum -a 256 -c SHA256SUMS.txt`.

**What a row is.** A sentence in a school's public handbook that *appears to conflict* with a state law, as found by an
AI reader, checked by code, and (for "clear") confirmed by two more AI readers. It is never a legal finding. Do not
write "illegal", "violation" or "broke the law" about a school from this data.

## Files

| File | One row is | States |
|---|---|---|
| `findings-<st>.csv` / `.json` | one visible finding (a quote in one handbook for one law) | CA, IL, MN, OK |
| `panel-<st>.csv` / `.json` | one school whose handbook we could read × one law switched on for that state, with level `clear`, `possible` or `none` | CA, IL, MN, OK |

The number of rows in `findings-<st>` equals `clearFindings + possibleFindings` from `GET /api/v1/stats?state=<ST>`.
A test (`tests/research/dataset.test.ts`) checks this on every build.

## Columns shared by both tables

| Column | Meaning |
|---|---|
| `dataset_version` | Dataset version, e.g. `1.0.0`. |
| `state` | `CA`, `IL`, `MN` or `OK`. |
| `school_id` | The state's own school id: California CDS (14 digits), Illinois RCDTS, Minnesota (14 digits), Oklahoma OSDE (e.g. `01-C019:105`). Minnesota ids look like California's, so always read `school_id` together with `state`. |
| `school_name`, `district`, `county`, `city` | From the state's public school file. |
| `grade_low`, `grade_high` | Lowest and highest grade the school serves, as in the state file (e.g. `K`, `5`, `12`). |
| `charter` | `true` if the state file marks it a charter. |
| `rule_id` | The law card: `recess-punishment` (CA Education Code § 49056), `defiance-suspension` (CA § 48900(k)), `il-recess` (105 ILCS 5/27-715), plus the Minnesota and Oklahoma recess cards. |
| `law_citation` | The law's citation as shown on the site. |

## `findings-<st>` columns

| Column | Meaning |
|---|---|
| `finding_id` | Stable id: `<school_id>:<saved_copy_id>:<rule_id>:p<page>`. |
| `law_url` | Link to the official law text. |
| `level` | `clear` — passed the reader, the code checks, and both second readers. `possible` — a maybe: show it, do not count it as a finding. |
| `status` | `open` — still in the newest copy we read. `fixed` — a newer copy no longer has the sentence. (`hidden` findings are not in the data.) |
| `reader_agreement` | `both_confirmed` — two separate AI readers who did not see the engine's answer both said "conflict" (all `clear` rows). `readers_disagreed` — the engine said clear but the two readers did not both agree, so it was lowered to `possible`. `not_second_read` — a `possible` row the second readers were not asked about. Derived from the build rule in `docs/CENSUS.md` and the finding's note. |
| `quote` | The flagged sentence plus a little context, at most 60 words. E-mails and phone numbers are rejected before publishing. |
| `page` | Page number in the saved copy. For a Word file a "page" is a ~3,000-character part. |
| `handbook_url` | The school's own file. Always check it: schools can change or remove it. |
| `handbook_title` | The file's title as read. |
| `handbook_year` | School year of the handbook (e.g. `2026-27`); empty if the file does not say. |
| `handbook_scope` | `school` or `district` — a district file is shared by all its schools, so the same sentence can appear for many `school_id`s. Count distinct `saved_copy_id` to count handbooks. |
| `saved_copy_id` | First 16 hex characters of the SHA-256 of the file we saved. Two rows with the same id came from byte-identical files. |
| `read_date` | The day we last read (or re-downloaded and re-read) that file. |
| `first_seen`, `last_seen` | First and last day the sentence was seen. |
| `checked_by_person` | `true` if a person has checked this finding. |
| `proof_page_url` | The school's page on the site, with the quote, a picture of the page where one exists, and the law. |
| `note` | Plain-words reason a finding is only `possible`, if any. |

## `panel-<st>` columns

| Column | Meaning |
|---|---|
| `handbook_state` | `findings` or `none_found`. Schools with no handbook or one we could not read are **left out**: `none` means "we read it and found nothing", never "we could not look". |
| `level` | The strongest visible finding for that school and law: `clear`, `possible` or `none`. |
| `findings_clear`, `findings_possible` | Visible findings for that school and law. |
| `read_date` | Latest read date among the school's files. |

The panel does **not** check whether the law covers that school's grades or year; use `grade_low` / `grade_high` for that.
It is built for rates ("what share of read handbooks have a clear sentence"), where `none` is the denominator.

## Known limits (read before you publish a number)

- A **sample of handbooks we could find and read**, not a census of every school. Schools that publish no handbook online are missing.
- `clear` precision was measured on small hand-checked and double-labelled samples; see `/research` and `docs/METHODS.md`. It is not 100%.
- Minnesota and Oklahoma have not passed the accuracy test. Their `clear` rows are only those both readers confirmed.
- A sentence can be softened by a later page. The readers see one passage at a time.
- District handbooks repeat across schools, so rows are not independent. Cluster by `saved_copy_id` or district.
- Spanish and English copies of the same handbook are separate files.

## Reuse

See `LICENSE.md`. Quote the school's own file and link to it. This is not legal advice.
