# National sample

## What the number means

This project draws a random sample of operating local school districts in the 50 states and Washington, DC. It keeps
districts that NCES classifies as regular school districts and that report at least one elementary grade (pre-K,
kindergarten, or grades 1–5). The directory includes districts with no website; these stay in the selected sample and
count as “no handbook found.”

The sample is split into 16 groups: each of the four Census regions crossed with NCES's four locale groups (city,
suburb, town, and rural). The 1,000 selected districts are allocated in proportion to each group's size, with at
least 20 in each group. A fixed, published seed makes the random draw repeatable. The 300 reserves are listed
separately and do not silently replace selected districts.

Each selected district is searched for up to three handbook documents. A result says whether a handbook was read,
not found, blocked by the site, or could not be read. “Read” means the text was extracted; it does not mean a person
has confirmed every sentence. Any later yes/no labels must be made by a person.

Only extracted text is saved, with page or part numbers, source URL, SHA-256, and fetch date. Each saved document is
capped at 100,000 characters to protect the nearly full disk; a `truncated` flag marks documents that hit the cap.

The national recess reader's yes/no/unclear passage results are private in `$DATA_DIR/national/recess-readings.jsonl`;
the deterministic 60-district handcheck record is in `$DATA_DIR/national/handcheck-reviewed.jsonl`. Run
`DATA_DIR=$DATA_DIR npx tsx pipeline/national/publish.ts` to rebuild the public numbers-only report. Readable districts
without a complete reader label remain `unlabeled`; they are reported separately and are not treated as “no.”

## Estimate and limits

The estimate computes the yes share separately in each represented region-and-locale group, then combines those
shares using the sample weights. Its approximate 95% interval combines group-specific Wilson bounds, with a
Bonferroni adjustment across represented groups and a finite-population correction for each group. This follows the
stratified draw instead of treating all labeled districts as one simple random sample.

The interval does not measure the effect of missing websites, blocked sites, unreadable files, or errors in labeling.
Those results are counted separately. The estimate is about written handbook text in this sample. It does not show
what happens in classrooms, prove a school followed a rule, or establish that a district broke a law. A pediatric
organization's recommendation is not itself a state law; this national comparison is not a legal finding in states
without an applicable law.

## Sources and frame counts

The imported frame contains **12,835 operating regular local school districts** in the 50 states and the District of Columbia. A district was kept when NCES marks it open, classifies it as a regular local school district, reports at least one pre-K through grade 5 offering, and provides an EDGE locale code. The import skipped 5,828 non-regular agencies, 397 non-operating agencies, 464 agencies without an elementary grade, and 187 agencies outside the 50 states and DC.

NCES lists a valid website address for **11,695 of 12,835 districts (91.1%)** in this frame. “Website” means the NCES directory field contains a valid HTTP(S) URL; it does not mean the site was reachable or had a handbook. Enrollment comes from the 2024–25 membership file’s district total excluding adult education, with the education-unit total used only when that derived total is absent. Enrollment is missing for 6 districts.

### Source files

| File | NCES source | Retrieved (UTC) | ZIP bytes | SHA-256 |
|---|---|---:|---:|---|
| LEA directory (2025–26 preliminary) (`ccd_lea_029_2526_w_0a_050626.zip`) | [NCES directory release](https://nces.ed.gov/use-work/dataset/2025-26-common-core-data-ccd-preliminary-directory-files) | 2026-11-28 | 2,754,502 | `376539484b400c0c6d72d100766dc7acacc8725f464556062e2920b3a9b6a64c` |
| LEA membership (2024–25 v1a) (`ccd_lea_052_2425_l_1a_073025.zip`) | [NCES CCD files](https://nces.ed.gov/ccd/files.asp) | 2026-11-28 | 68,497,561 | `501d72720a01c26e0e041cd3b1aa6653d0a94725ba0a1e85c42c4f183bc627ba` |
| EDGE district locale codes (2024–25) (`EDGE_GEOCODE_PUBLICLEA_2425.zip`) | [NCES EDGE geocodes](https://nces.ed.gov/programs/edge/Geographic/SchoolLocations) | 2026-11-28 | 8,220,921 | `d7f89ec77c4819c62e0b37212cd4bf5d15b6e7873629f14d7fd1b01266ef287f` |

### Frame by state

| State/jurisdiction | Districts kept | NCES website listed | Share |
|---|---:|---:|---:|
| Alabama | 140 | 137 | 97.9% |
| Alaska | 52 | 52 | 100.0% |
| Arizona | 199 | 186 | 93.5% |
| Arkansas | 233 | 233 | 100.0% |
| California | 925 | 919 | 99.4% |
| Colorado | 178 | 178 | 100.0% |
| Connecticut | 157 | 157 | 100.0% |
| Delaware | 16 | 16 | 100.0% |
| District of Columbia | 1 | 1 | 100.0% |
| Florida | 67 | 67 | 100.0% |
| Georgia | 180 | 62 | 34.4% |
| Hawaii | 1 | 1 | 100.0% |
| Idaho | 115 | 0 | 0.0% |
| Illinois | 756 | 700 | 92.6% |
| Indiana | 290 | 288 | 99.3% |
| Iowa | 325 | 325 | 100.0% |
| Kansas | 285 | 285 | 100.0% |
| Kentucky | 171 | 171 | 100.0% |
| Louisiana | 69 | 0 | 0.0% |
| Maine | 249 | 213 | 85.5% |
| Maryland | 24 | 24 | 100.0% |
| Massachusetts | 278 | 274 | 98.6% |
| Michigan | 536 | 506 | 94.4% |
| Minnesota | 327 | 327 | 100.0% |
| Mississippi | 138 | 134 | 97.1% |
| Missouri | 518 | 516 | 99.6% |
| Montana | 290 | 227 | 78.3% |
| Nebraska | 243 | 0 | 0.0% |
| Nevada | 17 | 17 | 100.0% |
| New Hampshire | 154 | 42 | 27.3% |
| New Jersey | 511 | 511 | 100.0% |
| New Mexico | 89 | 89 | 100.0% |
| New York | 711 | 675 | 94.9% |
| North Carolina | 120 | 118 | 98.3% |
| North Dakota | 164 | 164 | 100.0% |
| Ohio | 613 | 612 | 99.8% |
| Oklahoma | 506 | 504 | 99.6% |
| Oregon | 172 | 168 | 97.7% |
| Pennsylvania | 499 | 498 | 99.8% |
| Rhode Island | 35 | 0 | 0.0% |
| South Carolina | 72 | 72 | 100.0% |
| South Dakota | 147 | 146 | 99.3% |
| Tennessee | 141 | 133 | 94.3% |
| Texas | 1,018 | 1,018 | 100.0% |
| Utah | 41 | 41 | 100.0% |
| Vermont | 121 | 62 | 51.2% |
| Virginia | 131 | 131 | 100.0% |
| Washington | 297 | 193 | 65.0% |
| West Virginia | 55 | 44 | 80.0% |
| Wisconsin | 410 | 410 | 100.0% |
| Wyoming | 48 | 48 | 100.0% |
| **Total** | **12,835** | **11,695** | **91.1%** |

Among states, the five highest listed-website shares are Alaska, Arkansas, Colorado, Connecticut, and Delaware (each 100%). The five lowest are Idaho, Louisiana, Nebraska, and Rhode Island (each 0%), then New Hampshire (27.3%). These are directory-field shares, not crawl success rates.

### Sample allocation

The committed seed is `by-the-book-national-2026-11-28-v1`. The 1,000 primary districts and 300 reserves were drawn once from the frame. Reserve rows are not part of the primary estimate and are never automatic replacements.

| Census region × locale | Frame districts | Primary | Reserves | Primary weight |
|---|---:|---:|---:|---:|
| Midwest-city | 179 | 29 | 4 | 6.172 |
| Midwest-rural | 2,927 | 175 | 70 | 16.726 |
| Midwest-suburb | 841 | 65 | 20 | 12.938 |
| Midwest-town | 667 | 55 | 15 | 12.127 |
| Northeast-city | 120 | 26 | 2 | 4.615 |
| Northeast-rural | 1,147 | 81 | 27 | 14.160 |
| Northeast-suburb | 1,180 | 82 | 28 | 14.390 |
| Northeast-town | 268 | 34 | 6 | 7.882 |
| South-city | 222 | 32 | 5 | 6.938 |
| South-rural | 2,016 | 127 | 48 | 15.874 |
| South-suburb | 339 | 38 | 8 | 8.921 |
| South-town | 505 | 47 | 11 | 10.745 |
| West-city | 286 | 35 | 6 | 8.171 |
| West-rural | 1,356 | 92 | 32 | 14.739 |
| West-suburb | 394 | 41 | 9 | 9.610 |
| West-town | 388 | 41 | 9 | 9.463 |

The weights are the number of frame districts in a stratum divided by the number of primary draws from that stratum. The public CSV contains only the 1,000 primary rows. The full sample, including reserves and enrollment, stays in `$DATA_DIR/national/sample.jsonl`.

## Accelerated crawl inventory

The completed crawl has one result for each of the 1,000 selected districts and 762 readable document files across 399 districts. A district is “read” when at least one handbook document yielded extracted text. “Not read” below combines no handbook found, blocked, and couldn't read; the separate columns show those reasons. This is a crawl inventory, not the recess estimate.

| Census region | Selected | Readable handbook | Not read | No handbook found | Blocked | Couldn't read |
|---|---:|---:|---:|---:|---:|---:|
| Midwest | 324 | 137 | 187 | 135 | 7 | 45 |
| Northeast | 223 | 90 | 133 | 84 | 7 | 42 |
| South | 244 | 100 | 144 | 81 | 9 | 54 |
| West | 209 | 72 | 137 | 81 | 14 | 42 |
| **Total** | **1,000** | **399** | **601** | **381** | **37** | **183** |

| NCES locale | Selected | Readable handbook | Not read | No handbook found | Blocked | Couldn't read |
|---|---:|---:|---:|---:|---:|---:|
| City | 122 | 68 | 54 | 38 | 4 | 12 |
| Suburb | 226 | 108 | 118 | 65 | 5 | 48 |
| Town | 177 | 64 | 113 | 68 | 7 | 38 |
| Rural | 475 | 159 | 316 | 210 | 21 | 85 |
| **Total** | **1,000** | **399** | **601** | **381** | **37** | **183** |

The earlier log ended at `1,463/1,000` because it added 679 retry writes to the 784 results already saved before the restart. Those were cumulative writes, not distinct districts. The result directory now contains 1,000 unique district files; the crawler's progress counter now counts unique saved districts and cannot pass the sample size.

The national recess question is a text survey, not a legal finding: does a handbook say recess can be taken away, shortened, or used for detention as a consequence? A deterministic keyword screen selects passages with “recess” near a consequence term, then the same reader question is asked for every state. Readable districts with no shortlisted passage stay unlabeled; they are not treated as “no.” The report separates those screen misses from passages the reader marked unclear, shows the reader estimate among labeled handbooks, and gives the full readable-handbook share range if every unlabeled handbook were no versus yes. Its full-readable 95% range also spans those two extreme label assignments. The screen can miss wording it does not recognize. The estimate must also be read with the unreadable districts and one handbook per district in mind.

### Completed national reading — Nov 29, 2026

The reader classified 265 shortlisted passages from 114 districts for **$0.100602**. The retry-inclusive reservation was $0.431269 against the $0.80 cap. Across the 399 readable districts, 106 had complete yes/no reader labels; 293 remain unlabeled (285 had no keyword-screen passage and 8 had an unclear reader result). The 54.2% estimate below is weighted back through the sampling strata using those 106 labeled districts. Its 95% range measures sampling uncertainty among those labeled districts; it does not remove uncertainty from the 293 unlabeled readable handbooks.

| Scope | Reader estimate among labeled handbooks | 95% range | Labeled / readable |
|---|---:|---:|---:|
| Overall | 54.2% | 19.7%–86.2% | 106 / 399 |
| Midwest | 57.7% | 28.1%–82.5% | 54 / 137 |
| Northeast | 57.7% | 19.1%–86.4% | 25 / 90 |
| South | 36.5% | 3.3%–90.4% | 7 / 100 |
| West | 43.0% | 10.9%–86.3% | 20 / 72 |

If every unlabeled readable handbook is assigned “no,” the weighted share is 15.8%; if every one is assigned “yes,” it is 86.7%. The 95% range including those same extremes is 5.6%–95.9%. These bounds apply only to the 399 readable districts. The crawl found no handbook in 381 selected districts, was blocked in 37, and could not read 183; those 601 districts are outside the readable-handbook estimate.

The reproducible handcheck selected 30 reader-yes and 30 reader-no districts with seed `by-the-book-national-recess-handcheck-2026-11-29-v1`. Codex, an AI assistant and not a person, reviewed each sampled handbook's saved source-page text and provenance against its reader label. **59 of 60 were clearly confirmed**: all 30 reader-no cases and 29 reader-yes cases. One reader-yes case used only the phrase “Restructure Recess,” which does not clearly say recess was taken away, shortened, or used for detention; it was counted as unconfirmed. The source URLs, relevant pages, Codex's labels, and the ambiguity note stay in `$DATA_DIR/national/handcheck-reviewed.jsonl`; no handbook text is included in the public report.

These results describe handbook wording in one sampled district per draw. They do not show how schools handle recess in practice, and the screen may miss policies that use other wording. The estimate also cannot speak for the 601 sampled districts without a readable handbook.

## Finder review: 30 no-handbook + 15 unreadable results

On Nov 28, Codex (an AI assistant) inspected a fixed SHA-256 sample from the first 174 saved districts: 30 marked “no handbook found” and 15 marked “couldn't read.” The audit fetched district homepages and a bounded set of handbook routes, site-search pages, linked elementary-school pages, and candidate files. It followed robots.txt and the one-request-per-second site limit. The sample is a diagnostic, not an estimate of national failure rates.

| Status in the saved crawl | What the 30 / 15 checks showed | Change made |
|---|---|---|
| No handbook found (30) | 4 districts had no website in the NCES directory. One listed site returned only 171 visible characters and no links. 15 homepages linked an elementary school or elementary resource, sometimes on a subdomain. 4 showed a strong handbook link that lacked a PDF/DOCX suffix or used a short-link/Google document URL. | Inspect up to 3 linked elementary pages; follow up to 3 strong handbook links without file suffixes and identify the returned document from its response; use Google Docs' PDF export URL where robots allows it. |
| No handbook found (30) | A current student handbook was linked from a district homepage through `5il.co`; the first finder did not recognize the short URL as a document. Other handbook links appeared only after opening an elementary page. | Use the common-route and elementary-page fallback after the shared California finder returns no readable document. |
| Couldn't read (15) | 5 sites had robots.txt that could not be read, 2 hit network timeouts, and 3 Google Drive/Docs preview pages yielded only 15–211 characters instead of handbook text. | Keep robots and network failures as “couldn't read.” Export Google Docs as PDF where allowed; do not treat a preview page as document text. |
| Couldn't read (15) | Two `/search?q=handbook` responses were ordinary district homepages, not search results with handbook text. Another district homepage contained over 5,000 characters but no handbook. | Never count the search page itself as the handbook; keep only its linked candidate documents. |

These categories overlap. Some districts expose handbooks on elementary pages or through redirects, so the 30/15 sample does not tell us how many of the remaining 1,000 will be readable. Sites with unavailable robots.txt, blocked routes, timeouts, image-only scans, or unapproved Google Drive downloads remain “couldn't read.” The optional PyMuPDF fallback is a second local PDF text parser; it does not OCR scans. **Scanned image PDFs in the 15-case audit: 0 found.** The first pass did not retain candidate-level scan details, so the full-sample count is pending the accelerated rerun.

## Crawl operation

Run `npx tsx pipeline/national/crawl.ts` from the repository with `DATA_DIR` set. The crawler defaults to 12 concurrent districts; set `NATIONAL_CONCURRENCY` from 1 to 24 to change it. Requests to each site remain at least one second apart, redirects are checked against robots.txt and private-network rules, and each district result is saved before the worker takes another district. A restart skips districts already marked `read` and retries only missing or non-readable results. The crawl saves extracted page text and metadata, not raw website responses.

The primary PDF parser is `unpdf`; if it fails or returns a scanned result, the crawler tries the optional local PyMuPDF parser (`python3` plus the `pymupdf` module). It makes no paid call. If PyMuPDF is absent, the primary result stands. A scan with no usable text stays “couldn't read.”

## Status before the accelerated pass

The planner's Nov 28, 12:30 PM PT snapshot had 160 saved results. The slower crawl then saved 15 more; at 1:09 PM PT, before restarting with the new code, the shared result folder held 175 of the 1,000 primary districts. The sample is sorted by region and locale, so this early progress covers only the Midwest and must not be read as a national pattern.

| Checkpoint | Read | No handbook found | Blocked | Couldn't read | Not processed | Saved total |
|---|---:|---:|---:|---:|---:|---:|
| 12:30 PM PT, first crawl | 42 | 83 | 4 | 31 | 840 | 160 |
| 1:09 PM PT, before acceleration | 45 | 93 | 4 | 33 | 825 | 175 |
| Accelerated pass at launch | 45 retained | 93 to retry | 4 to retry | 33 to retry | 825 new + 130 retries queued | 45 retained; 955 pending |

| Census region | Primary sample | Before acceleration: read / no handbook / blocked / couldn't read / not processed | At accelerated-pass launch |
|---|---:|---|---|
| Midwest | 324 | 45 / 93 / 4 / 33 / 149 | Keep 45 read; retry 130; 149 new queued |
| Northeast | 223 | 0 / 0 / 0 / 0 / 223 | 223 new queued |
| South | 244 | 0 / 0 / 0 / 0 / 244 | 244 new queued |
| West | 209 | 0 / 0 / 0 / 0 / 209 | 209 new queued |
| **Total** | **1,000** | **45 / 93 / 4 / 33 / 825** | **45 retained; 955 queued** |

At 1:15 PM PT, the accelerated process started in tmux session `genhacks-national` under `caffeinate` at concurrency 12. Its log is `$DATA_DIR/national/crawl-round2.log`. It reported 175 saved, 45 readable results retained, and 955 not-read/new districts pending. These are launch counts, not final after-rerun status totals; refresh this table after the unattended crawl finishes.
