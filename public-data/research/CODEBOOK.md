# By the Book research dataset — codebook (version 1.2.4)

Made by `npx tsx --conditions=react-server research/dataset/build.ts` from the published data in `public-data/live/`.
No AI runs in that step. `MANIFEST.json` lists every file with its row count, size and SHA-256; `SHA256SUMS.txt` is
the same list for `shasum -a 256 -c SHA256SUMS.txt`. This file is generated from `research/dataset/codebook.ts`.

**What a row means.** Every row is a sentence that appears to conflict with a state law, found by an AI reader and checked by code. It is never a legal finding. Do not write "illegal", "violation" or "broke the law" about a school from this data. Not legal advice.

**Missing values.** In CSV a missing value is an empty cell. In Parquet it is NULL. Ids are text: never let a spreadsheet turn them into numbers.

## Files

| File | One row is |
|---|---|
| `handbooks.csv` | One school × one handbook file we could read (text found), with or without findings. This is the denominator for rates. For one law, keep only rows whose `laws_checked` lists that `rule_id` (a law is checked only when it covers the school's grades and the handbook's school year); other rows were not checked for that law and are not negatives. Count flagged rows in the same unit: rows of that subset with a finding for that law in findings.csv (join on `state`, `state_school_id`, `handbook_id`). |
| `findings.csv` | One visible finding: a quote on one page of one handbook that appears to conflict with one law, at one school. |
| `laws.csv` | One law the engine checks (a switched-on rule card), with its accuracy test. |
| `recess-withholding-states.csv` | One state (or DC): whether its law or state policy lets schools take recess away as punishment, with the official text and link. Added in version 1.2.0. Only California, Illinois, Minnesota and Oklahoma are checked against handbooks. |
| `findings-<st>.csv / .json` | One visible finding, one file per state. |
| `panel-<st>.csv / .json` | One school whose handbook we could read × one law switched on for that state. |

Each of the three main CSVs also has a Parquet copy with the same name and columns (typed: integers, booleans and decimals are numbers). `recess-withholding-states.csv` is CSV only, with Windows (CRLF) line ends.
`by-the-book-data-<version>.zip` holds the three main CSVs, their Parquet copies, the 50-state recess law list, the change log (`CHANGELOG.md`), this codebook, the license and the citation file.
Row counts of the findings tables equal `clearFindings + possibleFindings` from `GET /api/v1/stats` (checked by a test on every build).

## Handbooks — `handbooks.csv`

One school × one handbook file we could read (text found), with or without findings. This is the denominator for rates. For one law, keep only rows whose `laws_checked` lists that `rule_id` (a law is checked only when it covers the school's grades and the handbook's school year); other rows were not checked for that law and are not negatives. Count flagged rows in the same unit: rows of that subset with a finding for that law in findings.csv (join on `state`, `state_school_id`, `handbook_id`).

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `dataset_version` | string | Version of this dataset release. | Semantic version, e.g. `1.2.0`. | Never empty. |
| `state` | string | US state (two-letter code). | `CA`, `IL`, `MN`, `OK`. | Never empty. |
| `nces_school_id` | string | NCES school id (12 digits): the federal id used by the Common Core of Data. Kept as text so leading zeros survive. | 12 digits. | Empty when the state file gives none. Oklahoma's school file has no NCES ids, so Oklahoma rows are always empty. |
| `nces_district_id` | string | NCES district (LEA) id: the first 7 digits of the NCES school id (California: the CDE file's NCESDist). | 7 digits. | Empty when not known (always for Oklahoma). |
| `state_school_id` | string | The state's own school id: California CDS (14 digits), Illinois RCDTS (15 digits), Minnesota (14 digits), Oklahoma OSDE (e.g. `01-C019:105`). Minnesota ids look like California's: always read it with `state`. | Text, unique within a state. | Never empty. |
| `school_name` | string | School name from the state's public school file. | Text. | Empty when the source does not give it. |
| `district_name` | string | District name from the state's public school file. | Text. | Empty when the source does not give it. |
| `grade_span` | string | Lowest and highest grade the school serves, as in the state file, joined by `-`. | For example `K-5`, `6-8`, `PK-12`, `EC-6`. | Empty when the source does not give it. |
| `charter` | boolean | The state file marks the school a charter. | `true`, `false`. | Never empty. |
| `handbook_id` | string | First 16 hex characters of the SHA-256 of the handbook file we saved. Two rows with the same id came from byte-identical files. Count distinct ids to count handbook files. | 16 hex characters. | Never empty. |
| `handbook_scope` | string | Whose file it is. A district file is shared by its schools, so one file can appear on many rows. | `school`, `district`. | Never empty. |
| `school_year` | string | School year the handbook is for, read from its title, link or text. | `YYYY-YY`, e.g. `2026-27`. | Empty when the file does not say. |
| `pages` | integer | Pages in the saved file. For Word and web files a page is a part of about 3,000 characters. | 0 or more. | Never empty. |
| `handbook_url` | string | The school's or district's own link to the file. Schools can change or remove it: check before you quote. | `http(s)://` URL. | Never empty. |
| `archive_url` | string | Newest Internet Archive (Wayback Machine) copy of the same link that we found and checked. | `https://web.archive.org/web/<timestamp>/<link>`. | Empty when we have not looked up or found a saved copy (most rows). Empty never means the file was not archived. |
| `read_date` | date | Day we downloaded and read the file (for a finding: the last day we re-read it). | `YYYY-MM-DD`. | Never empty. |
| `laws_checked` | string | Laws (`rule_id`s) the engine applies to this handbook at this school: the law covers the school's grades (and charters), and the handbook's school year is not before the law's first school year. A handbook with no year is checked. Finer grade rules inside a law (e.g. California 48900(k) grade bands) can narrow it further. | `rule_id`s joined by `;`. | Empty when no published law applies (e.g. a high school in a state whose only law covers grades K-5). |
| `findings_clear` | integer | Visible `clear` findings in this row's school and handbook (handbooks.csv) or school and law (panel files). | 0 or more. | Never empty. |
| `findings_possible` | integer | Visible `possible` findings in this row's school and handbook (handbooks.csv) or school and law (panel files). | 0 or more. | Never empty. |

## Findings — `findings.csv`

One visible finding: a quote on one page of one handbook that appears to conflict with one law, at one school.

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `dataset_version` | string | Version of this dataset release. | Semantic version, e.g. `1.2.0`. | Never empty. |
| `state` | string | US state (two-letter code). | `CA`, `IL`, `MN`, `OK`. | Never empty. |
| `nces_school_id` | string | NCES school id (12 digits): the federal id used by the Common Core of Data. Kept as text so leading zeros survive. | 12 digits. | Empty when the state file gives none. Oklahoma's school file has no NCES ids, so Oklahoma rows are always empty. |
| `nces_district_id` | string | NCES district (LEA) id: the first 7 digits of the NCES school id (California: the CDE file's NCESDist). | 7 digits. | Empty when not known (always for Oklahoma). |
| `state_school_id` | string | The state's own school id: California CDS (14 digits), Illinois RCDTS (15 digits), Minnesota (14 digits), Oklahoma OSDE (e.g. `01-C019:105`). Minnesota ids look like California's: always read it with `state`. | Text, unique within a state. | Never empty. |
| `school_name` | string | School name from the state's public school file. | Text. | Empty when the source does not give it. |
| `district_name` | string | District name from the state's public school file. | Text. | Empty when the source does not give it. |
| `grade_span` | string | Lowest and highest grade the school serves, as in the state file, joined by `-`. | For example `K-5`, `6-8`, `PK-12`, `EC-6`. | Empty when the source does not give it. |
| `school_year` | string | School year the handbook is for, read from its title, link or text. | `YYYY-YY`, e.g. `2026-27`. | Empty when the file does not say. |
| `handbook_id` | string | First 16 hex characters of the SHA-256 of the handbook file we saved. Two rows with the same id came from byte-identical files. Count distinct ids to count handbook files. | 16 hex characters. | Never empty. |
| `handbook_url` | string | The school's or district's own link to the file. Schools can change or remove it: check before you quote. | `http(s)://` URL. | Never empty. |
| `archive_url` | string | Newest Internet Archive (Wayback Machine) copy of the same link that we found and checked. | `https://web.archive.org/web/<timestamp>/<link>`. | Empty when we have not looked up or found a saved copy (most rows). Empty never means the file was not archived. |
| `read_date` | date | Day we downloaded and read the file (for a finding: the last day we re-read it). | `YYYY-MM-DD`. | Never empty. |
| `finding_id` | string | Stable finding id: `<state_school_id>:<handbook_id>:<rule_id>:p<page>`. Unique within a state. | Text. | Never empty. |
| `page` | integer | Page of the saved file where the quote is. | 1 or more. | Never empty. |
| `quote` | string | The flagged sentence plus a little context, at most 60 words. E-mail addresses and phone numbers are rejected before publishing. | Text. | Never empty. |
| `law_citation` | string | The law's citation as shown on the site. | Text. | Never empty. |
| `law_url` | string | Official source of the law text. | `https://` URL. | Never empty. |
| `rule_id` | string | The law card the engine used. Join to laws.csv. | `recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`. | Never empty. |
| `decision` | string | `clear` = the AI reader said conflict, every code check passed, and (for clear) two more AI readers confirmed it. `possible` = a maybe: show it, do not count it as a finding. Handbooks read with no finding have no row here (see handbooks.csv). | `clear`, `possible`. | Never empty. |
| `status` | string | `open` = still in the newest copy we read. `fixed` = a newer copy no longer has the sentence. Hidden findings are never published. | `open`, `fixed`. | Never empty. |
| `engine_version` | string | Publish date of the state's results and the AI reader model: `<YYYY-MM-DD>/claude-haiku-5-5`. The code rules are the repository at that date. | `YYYY-MM-DD/<model>`. | Never empty. |
| `reader_agreement` | string | `both_confirmed` = two separate AI readers who did not see the engine's answer both said conflict (every `clear` row). `readers_disagreed` = the engine said clear but the two readers did not both agree, so it was lowered to `possible`. `not_second_read` = a `possible` row the second readers were not asked about. | `both_confirmed`, `readers_disagreed`, `not_second_read`. | Never empty. |
| `checked_by_person` | boolean | A person has checked this finding by hand. | `true`, `false`. | Never empty. |
| `proof_page_url` | string | The school's page on the site, with the quote, the file link and the law text. | `https://` URL. | Never empty. |

## Laws — `laws.csv`

One law the engine checks (a switched-on rule card), with its accuracy test.

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `dataset_version` | string | Version of this dataset release. | Semantic version, e.g. `1.2.0`. | Never empty. |
| `rule_id` | string | The law card the engine used. Join to laws.csv. | `recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`. | Never empty. |
| `state` | string | US state (two-letter code). | `CA`, `IL`, `MN`, `OK`. | Never empty. |
| `citation` | string | Same as `law_citation` (laws.csv). | Text. | Never empty. |
| `law_url` | string | Official source of the law text. | `https://` URL. | Never empty. |
| `effective_date` | date | Day the law took effect, when the law names a calendar day. | `YYYY-MM-DD`. | Empty when the law names a school year instead (see `first_school_year`). |
| `first_school_year` | string | First school year whose handbooks the engine checks against this law. Older handbooks are not checked against it. | `YYYY-YY`. | Never empty. |
| `grades` | string | Grades the law covers, as the rule card reads it. | For example `K-5`, `K-8`, `PK-12`. | Never empty. |
| `charters` | boolean | The law covers charter schools. | `true`, `false`. | Never empty. |
| `type` | string | What the engine checks: `conflict` = flags handbook text that appears to conflict with the law. | `conflict`. | Never empty. |
| `recess_law_type` | string | For recess laws, the kind of law in the 50-state list (data/laws/recess-withholding-states.csv): BAN = may not take recess away as punishment (with listed exceptions); LIMIT = allowed only within limits, or schools must discourage it; POLICY_ONLY = the state requires recess or a district policy, but does not limit taking recess away; NONE = no state rule. | `BAN`, `LIMIT`, `POLICY_ONLY`, `NONE`. | Empty for laws that are not about recess (defiance-suspension). |
| `accuracy_test_set` | string | Which passages the key columns are scored on. `hidden` = a frozen set the engine was never tuned on. | `hidden`. | Empty when the law has no accuracy test yet. |
| `accuracy_test_passed` | boolean | The law passed the site's bar: precision of `clear` ≥ 0.9 against both AI keys on the hidden set, with at least 10 clear calls both keys decided. | `true`, `false`. | Empty when the law has no accuracy test yet. |
| `key1_id` | string | Name of AI answer key 1 used in the law's accuracy test (labelled the same passages the engine read). | For example `planner`, `codex`, `claude`. | Empty when the law has no accuracy test yet. |
| `key1_decided` | integer | Hidden-set passages where key 1 gave a yes/no answer (not "can't tell"). | 0 or more. | Empty when the law has no accuracy test yet. |
| `key1_clear_calls` | integer | Of those, passages the engine called `clear`. | 0 or more. | Empty when the law has no accuracy test yet. |
| `key1_clear_correct` | integer | Of the engine's `clear` calls, how many key 1 also called a conflict. | 0 to key1_clear_calls. | Empty when the law has no accuracy test yet. |
| `key1_clear_precision` | decimal | key1_clear_correct ÷ key1_clear_calls, rounded to 4 places. | 0 to 1. | Empty when the law has no accuracy test yet, or the engine made no clear call. |
| `key2_id` | string | Name of AI answer key 2 used in the law's accuracy test (labelled the same passages the engine read). | For example `planner`, `codex`, `claude`. | Empty when the law has no accuracy test yet. |
| `key2_decided` | integer | Hidden-set passages where key 2 gave a yes/no answer (not "can't tell"). | 0 or more. | Empty when the law has no accuracy test yet. |
| `key2_clear_calls` | integer | Of those, passages the engine called `clear`. | 0 or more. | Empty when the law has no accuracy test yet. |
| `key2_clear_correct` | integer | Of the engine's `clear` calls, how many key 2 also called a conflict. | 0 to key2_clear_calls. | Empty when the law has no accuracy test yet. |
| `key2_clear_precision` | decimal | key2_clear_correct ÷ key2_clear_calls, rounded to 4 places. | 0 to 1. | Empty when the law has no accuracy test yet, or the engine made no clear call. |

## Recess laws in all 50 states and DC — `recess-withholding-states.csv`

One state (or DC): whether its law or state policy lets schools take recess away as punishment, with the official text and link. Added in version 1.2.0. Only California, Illinois, Minnesota and Oklahoma are checked against handbooks.

**Notes.** An AI (Claude) sorted this list and re-checked it on December 28, 2026, but it can be wrong: two states' official pages could not be opened, and some state rules were read on public copies or not read at all. Check the official link in each row before you rely on it. Found a mistake? Open an issue on the public GitHub repository.

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `state` | string | State, or DC (two-letter code). One row each. | 51 codes: the 50 states and `DC`. | Never empty. |
| `citation` | string | The statute, rule or state policy the row is based on, as cited by its official source. | Text. | Empty when we found no state rule about recess. |
| `official_url` | string | The official page we read (legislature, state board or state agency). For states with no rule, the page we checked. | `https://` URL. | Never empty. |
| `exact_text` | string | The sentence about taking recess or physical activity away, copied from the official page. | Text. | Empty when the source has no such sentence. |
| `effective_date` | string | When the rule took effect, as the source gives it: a day, a year or a school year, sometimes with the bill. | Free text, e.g. `2024-25 school year`. | Empty when the source does not say or there is no rule. |
| `grades` | string | Grades the rule covers, in the source's own words. | For example `K-5`, `elementary`. | Empty when the source does not say or there is no rule. |
| `exceptions` | string | Cases where the rule lets a school keep a student in, separated by `;`. | Text. | Empty when the source lists none. |
| `type` | string | What kind of rule it is. BAN = recess (or physical activity) may not be taken away as punishment, with any listed exceptions. LIMIT = allowed only within limits, or schools must discourage it (Washington, Rhode Island). UNCLEAR = we could not settle it from official text. POLICY_ONLY = the state requires recess or a district recess or activity policy, but does not limit taking recess away. NONE = no state rule found. | `BAN`, `LIMIT`, `UNCLEAR`, `POLICY_ONLY`, `NONE`. | Never empty. |
| `notes` | string | Plain-words notes: scope, how binding the source is, and anything we could not check. | Text. | Empty when there is nothing to add. |
| `school_directory` | string | The state's official school list we would use to find handbooks, with its link. | Text with a URL. | Empty when we have not looked for one. |
| `checked_date` | date | Day we last checked the row against the official source. | `YYYY-MM-DD`. | Never empty. |

## Per-state findings (v1.0 layout) — `findings-<st>.csv / .json`

One visible finding, one file per state.

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `dataset_version` | string | Version of this dataset release. | Semantic version, e.g. `1.2.0`. | Never empty. |
| `state` | string | US state (two-letter code). | `CA`, `IL`, `MN`, `OK`. | Never empty. |
| `school_id` | string | Same as `state_school_id` (name used in the per-state files). | Text, unique within a state. | Never empty. |
| `school_name` | string | School name from the state's public school file. | Text. | Empty when the source does not give it. |
| `district` | string | Same as `district_name` (per-state files). | Text. | Empty when the source does not give it. |
| `county` | string | County from the state file. | Text. | Empty when the source does not give it. |
| `city` | string | City from the state file. | Text. | Empty when the source does not give it. |
| `grade_low` | string | Lowest grade the school serves, as in the state file. | For example `PK`, `K`, `1`…`12`. | Empty when the source does not give it. |
| `grade_high` | string | Highest grade the school serves, as in the state file. | For example `5`, `8`, `12`. | Empty when the source does not give it. |
| `charter` | boolean | The state file marks the school a charter. | `true`, `false`. | Never empty. |
| `finding_id` | string | Stable finding id: `<state_school_id>:<handbook_id>:<rule_id>:p<page>`. Unique within a state. | Text. | Never empty. |
| `rule_id` | string | The law card the engine used. Join to laws.csv. | `recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`. | Never empty. |
| `law_citation` | string | The law's citation as shown on the site. | Text. | Never empty. |
| `law_url` | string | Official source of the law text. | `https://` URL. | Never empty. |
| `level` | string | Findings files: same as `decision`. Panel files: the strongest visible finding for that school and law, or `none`. | `clear`, `possible`, `none` (panel only). | Never empty. |
| `status` | string | `open` = still in the newest copy we read. `fixed` = a newer copy no longer has the sentence. Hidden findings are never published. | `open`, `fixed`. | Never empty. |
| `reader_agreement` | string | `both_confirmed` = two separate AI readers who did not see the engine's answer both said conflict (every `clear` row). `readers_disagreed` = the engine said clear but the two readers did not both agree, so it was lowered to `possible`. `not_second_read` = a `possible` row the second readers were not asked about. | `both_confirmed`, `readers_disagreed`, `not_second_read`. | Never empty. |
| `quote` | string | The flagged sentence plus a little context, at most 60 words. E-mail addresses and phone numbers are rejected before publishing. | Text. | Never empty. |
| `page` | integer | Page of the saved file where the quote is. | 1 or more. | Never empty. |
| `handbook_url` | string | The school's or district's own link to the file. Schools can change or remove it: check before you quote. | `http(s)://` URL. | Never empty. |
| `handbook_title` | string | The file's title as read. | Text. | Empty when the file has no title. |
| `handbook_year` | string | Same as `school_year` (per-state files). | `YYYY-YY`. | Empty when the file does not say. |
| `handbook_scope` | string | Whose file it is. A district file is shared by its schools, so one file can appear on many rows. | `school`, `district`. | Never empty. |
| `saved_copy_id` | string | Same as `handbook_id` (per-state files). | 16 hex characters. | Never empty. |
| `read_date` | date | Day we downloaded and read the file (for a finding: the last day we re-read it). | `YYYY-MM-DD`. | Never empty. |
| `first_seen` | date | First day the sentence was seen. | `YYYY-MM-DD`. | Never empty. |
| `last_seen` | date | Last day the sentence was seen. | `YYYY-MM-DD`. | Never empty. |
| `checked_by_person` | boolean | A person has checked this finding by hand. | `true`, `false`. | Never empty. |
| `proof_page_url` | string | The school's page on the site, with the quote, the file link and the law text. | `https://` URL. | Never empty. |
| `note` | string | Plain-words reason a finding is only `possible`. | Text. | Empty when there is no note. |

## Per-state school × law panel (v1.0 layout) — `panel-<st>.csv / .json`

One school whose handbook we could read × one law switched on for that state.

| Column | Type | Meaning | Allowed values | Missing |
|---|---|---|---|---|
| `dataset_version` | string | Version of this dataset release. | Semantic version, e.g. `1.2.0`. | Never empty. |
| `state` | string | US state (two-letter code). | `CA`, `IL`, `MN`, `OK`. | Never empty. |
| `school_id` | string | Same as `state_school_id` (name used in the per-state files). | Text, unique within a state. | Never empty. |
| `school_name` | string | School name from the state's public school file. | Text. | Empty when the source does not give it. |
| `district` | string | Same as `district_name` (per-state files). | Text. | Empty when the source does not give it. |
| `county` | string | County from the state file. | Text. | Empty when the source does not give it. |
| `city` | string | City from the state file. | Text. | Empty when the source does not give it. |
| `grade_low` | string | Lowest grade the school serves, as in the state file. | For example `PK`, `K`, `1`…`12`. | Empty when the source does not give it. |
| `grade_high` | string | Highest grade the school serves, as in the state file. | For example `5`, `8`, `12`. | Empty when the source does not give it. |
| `charter` | boolean | The state file marks the school a charter. | `true`, `false`. | Never empty. |
| `rule_id` | string | The law card the engine used. Join to laws.csv. | `recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`. | Never empty. |
| `law_citation` | string | The law's citation as shown on the site. | Text. | Never empty. |
| `handbook_state` | string | What we found for the school. Schools with no handbook, or one we could not read, are left out of the panel. | `findings`, `none_found`. | Never empty. |
| `level` | string | Findings files: same as `decision`. Panel files: the strongest visible finding for that school and law, or `none`. | `clear`, `possible`, `none` (panel only). | Never empty. |
| `findings_clear` | integer | Visible `clear` findings in this row's school and handbook (handbooks.csv) or school and law (panel files). | 0 or more. | Never empty. |
| `findings_possible` | integer | Visible `possible` findings in this row's school and handbook (handbooks.csv) or school and law (panel files). | 0 or more. | Never empty. |
| `read_date` | date | Day we downloaded and read the file (for a finding: the last day we re-read it). | `YYYY-MM-DD`. | Never empty. |

## Known limits (read before you publish a number)

- A sample of handbooks we could find and read online, not a census of every school. Schools that publish no handbook online are missing.
- `clear` precision was measured on small double-labelled samples (laws.csv, /method). It is not 100%.
- Oklahoma has not passed the accuracy test (too few clear calls); Minnesota passed a small one on Dec 23. Both states' `clear` rows are only those both second readers confirmed.
- A sentence can be softened by a later page. The readers see one passage at a time.
- District handbooks repeat across schools, so rows are not independent. Cluster by `handbook_id` or district.
- Spanish and English copies of the same handbook are separate files.
- The site's headline counts documents I pulled text from, most of them student or family handbooks: files for the same schools with the same title and file name count once. An older year or a copy counts on its own only if its name differs by more than the year or the language. handbooks.csv lists every readable file attached to a school, so its distinct `handbook_id` count differs from the headline (it can be higher or lower; MANIFEST.json gives both numbers per state).

## Reuse

Data: CC BY 4.0 (see `LICENSE.md`). Quote the school's own file and link to it. Not legal advice.
