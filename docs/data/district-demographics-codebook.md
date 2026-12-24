# District demographics — codebook

File: `data/derived/district-demographics.csv` (served on /data as `district-demographics.csv`).
Status: **next version, unreleased** — an add-on file on /data, not part of the 1.2.0 research release zip.
Built by `npx tsx pipeline/demographics/build.ts`. This page is written by that script; do not edit it by hand.

One row per school district (NCES LEA). **1,928 rows.** Joined on the NCES LEA id.
Join methods: 1855 by NCES id, 70 by state district id, 3 by exact name.

Free or reduced-price lunch: **not included.** NCES publishes lunch counts only in the school-level CCD file, and this job uses district-level files only. A later version could sum school-level counts or add Census SAIPE child poverty.

These are descriptive facts about districts. They say nothing about why a handbook does or does not conflict with state law.

## Sources (public federal data, no key, $0)

| Source | School year | File | Downloaded (UTC) | Bytes | SHA-256 |
|---|---|---|---|---:|---|
| [CCD LEA directory](https://nces.ed.gov/ccd/files.asp) | 2024-25 (v1a) | [`ccd_lea_029_2425_w_1a_073025.zip`](https://nces.ed.gov/ccd/Data/zip/ccd_lea_029_2425_w_1a_073025.zip) | 2026-12-23 | 2,830,266 | `2745169e4bc7cd53adff179830c3d4b9bb035ac79580ecea01ef389a161936a9` |
| [CCD LEA membership](https://nces.ed.gov/ccd/files.asp) | 2024-25 (v1a) | [`ccd_lea_052_2425_l_1a_073025.zip`](https://nces.ed.gov/ccd/Data/zip/ccd_lea_052_2425_l_1a_073025.zip) | 2026-12-23 | 68,497,561 | `501d72720a01c26e0e041cd3b1aa6653d0a94725ba0a1e85c42c4f183bc627ba` |
| [EDGE public LEA geocodes (locale)](https://nces.ed.gov/programs/edge/Geographic/SchoolLocations) | 2024-25 | [`EDGE_GEOCODE_PUBLICLEA_2425.zip`](https://nces.ed.gov/programs/edge/data/EDGE_GEOCODE_PUBLICLEA_2425.zip) | 2026-12-23 | 8,220,921 | `d7f89ec77c4819c62e0b37212cd4bf5d15b6e7873629f14d7fd1b01266ef287f` |

## Fields

| Field | Type | Meaning |
|---|---|---|
| `leaid` | string | NCES LEA id (7 digits). The join key. Keep as text: leading zeros matter. |
| `st_leaid` | string | The state's own district id as NCES records it (CCD `ST_LEAID`). |
| `state` | string | Two-letter state code (CCD `ST`). |
| `lea_name` | string | District name in the CCD directory (`LEA_NAME`). |
| `our_name` | string | District name as our own files spell it (empty for the national sample, which only stores ids). |
| `lea_type` | string | CCD agency type (`LEA_TYPE_TEXT`), e.g. regular district, charter agency, county office. |
| `charter_lea` | string | CCD charter agency flag (`CHARTER_LEA_TEXT`). |
| `operational_schools` | integer | Number of operational schools the district reports (CCD `OPERATIONAL_SCHOOLS`). Empty if not reported. |
| `enrollment` | integer | Students in the 2024-25 CCD membership file: the district total minus adult education, else the education-unit total (same rule as our national frame). Empty if NCES has no total. |
| `size_band` | string | Enrollment band: `under 1,000`, `1,000-4,999`, `5,000-24,999`, `25,000+`. Empty when enrollment is empty. |
| `locale_code` | string | NCES EDGE locale code (11-43). 1x city, 2x suburb, 3x town, 4x rural. |
| `locale_group` | string | `city`, `suburb`, `town` or `rural` from the first digit of `locale_code`. Empty when EDGE has no code. |
| `in_handbook_dataset` | boolean | True if at least one handbook in our research dataset belongs to this district. |
| `handbooks_in_dataset` | integer | Handbook rows in `handbooks.csv` for this district (0 if none). |
| `handbooks_with_clear_finding` | integer | Of those, how many have at least one clear finding (`findings_clear` > 0). |
| `in_state_crawl` | boolean | True if we saved at least one handbook document for the district in a crawled, not-yet-live state (CT, ME, SC, TN, WV). |
| `in_national_sample` | boolean | True if the district is in the national 1,000-district sample (`pipeline/national/sample-public.csv`). |
| `join_method` | string | `nces_id` (our file had the NCES id), `state_id` (matched through `st_leaid`), or `name` (unique exact name in the state). |

## Join rate per state

Counted in distinct districts as our files name them. A district in several groups is one row in the CSV.

| Group | State | Districts in our data | Matched to NCES | Join rate |
|---|---|---:|---:|---:|
| Research dataset handbooks (live states) | CA | 381 | 381 | 100.0% |
| Research dataset handbooks (live states) | IL | 209 | 209 | 100.0% |
| Research dataset handbooks (live states) | MN | 159 | 159 | 100.0% |
| Research dataset handbooks (live states) | OK | 67 | 66 | 98.5% |
| National 1,000-district sample | AL | 16 | 16 | 100.0% |
| National 1,000-district sample | AR | 16 | 16 | 100.0% |
| National 1,000-district sample | AZ | 22 | 22 | 100.0% |
| National 1,000-district sample | CA | 84 | 84 | 100.0% |
| National 1,000-district sample | CO | 14 | 14 | 100.0% |
| National 1,000-district sample | CT | 14 | 14 | 100.0% |
| National 1,000-district sample | DC | 1 | 1 | 100.0% |
| National 1,000-district sample | FL | 4 | 4 | 100.0% |
| National 1,000-district sample | GA | 14 | 14 | 100.0% |
| National 1,000-district sample | IA | 19 | 19 | 100.0% |
| National 1,000-district sample | ID | 10 | 10 | 100.0% |
| National 1,000-district sample | IL | 55 | 55 | 100.0% |
| National 1,000-district sample | IN | 27 | 27 | 100.0% |
| National 1,000-district sample | KS | 18 | 18 | 100.0% |
| National 1,000-district sample | KY | 11 | 11 | 100.0% |
| National 1,000-district sample | LA | 8 | 8 | 100.0% |
| National 1,000-district sample | MA | 26 | 26 | 100.0% |
| National 1,000-district sample | ME | 15 | 15 | 100.0% |
| National 1,000-district sample | MI | 39 | 39 | 100.0% |
| National 1,000-district sample | MN | 20 | 20 | 100.0% |
| National 1,000-district sample | MO | 31 | 31 | 100.0% |
| National 1,000-district sample | MS | 11 | 11 | 100.0% |
| National 1,000-district sample | MT | 18 | 18 | 100.0% |
| National 1,000-district sample | NC | 12 | 12 | 100.0% |
| National 1,000-district sample | ND | 9 | 9 | 100.0% |
| National 1,000-district sample | NE | 12 | 12 | 100.0% |
| National 1,000-district sample | NH | 7 | 7 | 100.0% |
| National 1,000-district sample | NJ | 42 | 42 | 100.0% |
| National 1,000-district sample | NM | 7 | 7 | 100.0% |
| National 1,000-district sample | NV | 1 | 1 | 100.0% |
| National 1,000-district sample | NY | 72 | 72 | 100.0% |
| National 1,000-district sample | OH | 49 | 49 | 100.0% |
| National 1,000-district sample | OK | 38 | 38 | 100.0% |
| National 1,000-district sample | OR | 11 | 11 | 100.0% |
| National 1,000-district sample | PA | 36 | 36 | 100.0% |
| National 1,000-district sample | RI | 1 | 1 | 100.0% |
| National 1,000-district sample | SC | 8 | 8 | 100.0% |
| National 1,000-district sample | SD | 14 | 14 | 100.0% |
| National 1,000-district sample | TN | 16 | 16 | 100.0% |
| National 1,000-district sample | TX | 81 | 81 | 100.0% |
| National 1,000-district sample | UT | 4 | 4 | 100.0% |
| National 1,000-district sample | VA | 7 | 7 | 100.0% |
| National 1,000-district sample | VT | 10 | 10 | 100.0% |
| National 1,000-district sample | WA | 31 | 31 | 100.0% |
| National 1,000-district sample | WI | 31 | 31 | 100.0% |
| National 1,000-district sample | WV | 1 | 1 | 100.0% |
| National 1,000-district sample | WY | 7 | 7 | 100.0% |
| State crawls (not yet live) | CT | 80 | 80 | 100.0% |
| State crawls (not yet live) | ME | 62 | 62 | 100.0% |
| State crawls (not yet live) | SC | 12 | 12 | 100.0% |
| State crawls (not yet live) | TN | 30 | 30 | 100.0% |
| State crawls (not yet live) | WV | 7 | 7 | 100.0% |

## Unmatched districts

1 district(s) could not be matched. They are left out of the CSV.

| Group | State | Our id | Our name | Why |
|---|---|---|---|---|
| Research dataset handbooks (live states) | OK | `72-E022` | UNDER THE CANOPY SCHOOL | state code OK-72-E022 not in CCD and no exact name match |
