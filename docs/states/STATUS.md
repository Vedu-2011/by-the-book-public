# State recess-law readiness

Checked November 29, 2026. “Handbooks read” counts distinct files with at least one saved model passage prediction; text-extracted files with no candidate passage are not counted as model-read. Finding counts are draft engine output and do not establish a legal violation. District counts use the imported directories, except where marked unavailable.

The generated state index uses a different `handbooksRead` metric: distinct handbook families retained in that state’s output. It is not the model-read count shown in this table.

| State | Law / official source (read date) | Effective | Grades and rule / exceptions | Directory districts | Handbooks found / read | Draft clear / possible | Readiness and blockers |
|---|---|---|---|---:|---:|---:|---|
| MN | Minn. Stat. § 121A.611, [2026 Revisor text](https://www.revisor.mn.gov/statutes/2026/cite/121A.611) (checked 2026-11-29; matches [`mn.md`](./mn.md)) | 2023-07-01 | Districts and charter schools, all grades. Recess detention is barred except serious physical-harm risk, parent/guardian consent, or IEP-team determination; withholding for incomplete schoolwork is separately barred without exception. | 325 | 414 found; 95 model-read; 408 text-readable, 6 scanned-only | 17 / 28 (13 unique clear passages) | Confirmed-only output on `next` (commit `a53bbf1d5`): 14 clear findings across 9 handbooks; 3 census findings demoted to possible with the two-reader note. Index covers 595 unique school sites. Existing possible findings stay possible. Not published to production. |
| CT | Conn. Gen. Stat. § 10-221o(a)-(b), [2025 General Statutes](https://prdext3.cga.ct.gov/2025/pub/chap_170.htm) (read 2026-11-27; see [`ct.md`](./ct.md)) | 2022-07-01 (school-year policy requirement) | Public elementary students: at least 20 minutes daily exercise. Discipline restrictions must allow danger or shortest-period conditions, ordinarily at most once a week; no restriction for late/incomplete work or academic performance. PPT/IDEA schedule exception; Chapter 164 controls conflicts. | 201 directory records | 439 school sites crawled; 689 candidate links; 188 files fetched (184 text-readable); 212 reader calls across 144 documents; 28 possible findings in 21 documents, 0 clear; $0.086101 | 0 / 0 | Not census-ready. No clear findings; the 28 possible passages need board-policy and context review, so no blind census was made and the card stays draft. |
| OK | 70 O.S. § 11-103.9(D), [SB 1481 enrolled act](https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/SB/SB1481%20ENR.PDF) (read 2026-11-27; bill page records approval 2026-04-22; see [`candidates.md`](./candidates.md#oklahoma--2026-sb-1481-enrolled-text)) | 2026-07-01 in §2; §3 emergency clause also appears in the act | Public elementary schools: full-day K and grades 1–5. No student may be prohibited from recess as discipline; no exception appears in that sentence. | 546 | 158 found; 28 model-read; 150 text-readable, 8 scanned-only | 11 / 4 (7 unique clear passages) | Confirmed-only output on `next` (commit `a53bbf1d5`): 6 clear findings across 5 handbooks; 5 census findings demoted to possible with the two-reader note. Index covers 1,020 unique school sites. Existing possible findings stay possible. Only 2026–27+ handbooks were included. Not published to production. |
| NJ | N.J.S.A. 18A:35-4.31, [2018 P.L. ch. 73](https://pub.njleg.gov/bills/2018/PL18/73_.HTM) (read 2026-11-27; see [`candidates.md`](./candidates.md#new-jersey--njsa-18a35-431)) | 2018-08-10 | Public K–5. Recess may be denied for a district code-of-conduct violation; statutory text also states medical/nurse advice and 504 grounds, a twice-weekly limit, and restorative activity requirements. Clear rule is narrow: no conduct reason, unfinished work, or lateness. | Not imported | 0 / 0 | 0 / 0 | Draft card and tests added. Not census-ready: NJDOE directory endpoint returned 403 on the last recorded attempt; no NJ-owned data import or crawl has been completed. Obtain a usable official directory source before attributing handbook coverage. Too few findings to check. |
| TN | Tenn. Code Ann. § 49-6-1021, as amended by [Public Chapter 306](https://publications.tnsosfiles.com/acts/114/pub/pc0306.pdf) (official Secretary of State act read 2026-11-29; General Assembly [bill history](https://wapp.capitol.tn.gov/apps/Billinfo/Default?BillNumber=SB0158&ga=114)) | 2025-07-01 | LEA elementary students: 40 minutes’ physical activity per full day, including outdoor unstructured play except adverse weather; PE/electronic-device time excluded. A student may not be withheld from physical activity as punishment. Scope should follow “elementary school students,” not an inferred grade span. | Not imported | 0 / 0 | 0 / 0 | Draft card and tests added. Not census-ready: the official TNSD public site was offline during this run, so its directory could not be imported; the K–5 draft scope is provisional pending legal review of “elementary.” The shared engine parser also needs TN support before reads. |
| WV | WVBE Policy 2520.5, listed in the official [WVBE policies directory](https://wveis.k12.wv.us/wvboe/policies/); summary in official [WVDE Policy 2510 (Sept. 2025)](https://wvde.us/sites/default/files/2025-09/35363%20Policy%202510%203%204%20and%205-v3.pdf). Policy 2520.5 was adopted June 11, 2025, effective 30 days after final filing ([official minutes](https://wvde.us/sites/default/files/2025-07/WVBE%20Minutes%206.11.25.pdf); sources read 2026-11-29) | 30 days after final filing; exact filing date not verified | Policy 2510 states 30 minutes daily recess or informal physical activity for all students and says it may not be withheld for discipline or assignments. Policy 2520.5 is the controlling standards policy; its official PDF endpoint returned an internal error during text extraction. | 65 | 650 public schools imported; 547 sites crawled; 35 candidate links; fetch pending; 0 handbooks read | 0 / 0 | Not census-ready. Verify direct Policy 2520.5 text/effective date; fetch the 35 candidate links after the legal text/date is settled; the shared engine parser now accepts WV rows. No handbook findings yet. |

## Paid reads

The saved state ledgers record MN $0.160941 and OK $0.020788, $0.181729 combined. CT has no paid-read ledger entry yet. No new paid reads were made in this continuation; the remaining task cap is therefore at least $1.318271. The existing reports’ `$0.0011 × readable files` values are estimates, not actual API spend.

## Census card freeze

- MN census set uses the draft card at commit `7c494cef1ea921efe7b9661ecca3c26476da40bd`.
- OK census set uses the draft card at commit `f52ba56a74849d2b69b85b92e7963d0a7c9882aa`.
- The files contain no engine labels or class hints. No labels have been assigned. Seeds are fixed (MN `190729`, OK `190730`).

## Hidden accuracy test on the census sets (December 23, 2026, job btbx2 108)

Two new blind AI keys labelled every census row (`scripts/census-test-keys.ts`, files in `bench/census-test/<state>/`):
Claude Opus 5.5 with the census reading guide as its prompt, and Claude Sonnet 5.5 with a different, statute-only prompt.
Neither prompt held an engine level, a finding id or the earlier census readers' answers. No Codex key: the Codex
review limit (until Dec 27) allows one review per project. Scored with the CA/IL gate (`scripts/census-test-score.ts`,
`public-data/live/states/<state>/bench.json`). Spend $0.31.

| State | Hidden passages | Engine clear | Clear right (Opus · Sonnet) | 95% range | Clear calls both keys decided | Gate |
|---|---:|---:|---|---|---:|---|
| MN | 52 | 13 | 12 of 12 · 10 of 10 | 76–100% · 72–100% | 10 | passed (just at the minimum of 10) |
| OK | 28 | 7 | 7 of 7 · 6 of 6 | 65–100% · 61–100% | 6 | **not passed** (need 10) |

Keys agreed on 49 of 52 MN rows and 27 of 28 OK rows; every disagreement was one key saying "unclear", never conflict vs. not. Independence caveat: the new Opus key used the same guide as the earlier Claude census reader and matched it on 52 of 52 MN rows (27 of 28 OK). Against the earlier blind Codex census reader, MN engine clear calls score 10 of 11 (one "no conflict", two "cannot tell"), still at or above 0.9; OK scores 6 of 6 (one "cannot tell"). MN passed exactly at the minimum of 10 clear calls both keys decided.
Every engine clear call that a key decided was a conflict for that key; neither key found a conflict the engine called none.
Oklahoma's census sample cannot reach 10 clear calls (it has only 7); passing needs a bigger Oklahoma sample.

## Census-confirmed passage recheck (November 29, 2026)

I re-read each clear passage that both blind readers labeled `conflict` against its saved source-page extraction under
`$DATA_DIR/states/<state>/text/`. The quoted words appear on the listed page. MN covers 14 of the 17 clear findings
across 10 distinct source passages; OK covers 6 of 11 across 5 passages. These are draft findings, not legal conclusions.

### Minnesota (14 findings, 10 source passages)

| School year | Page | Handbook | Exact passage checked | Finding IDs |
|---|---:|---|---|---|
| 2026–27 | 28 | [handbook](https://docs.google.com/document/d/1zi38fK3OAtEJCncNiQtg6jl0c6zJNO3w/edit) | “Loss of one or more recess periods” | `41370701000000:a95bad04b05a37cf:mn-recess:p28` |
| 2026–27 | 33 | [handbook](https://docs.google.com/document/d/1o6Fo5Fn_kFEzOXPq5opoLJ6B-FD6PXzWATUH6QChHu8/edit) | “The Dean or Principal may also remove a student from recess or other activity, especially if the misbehavior took place on the playground, and students will be given an alternative recess.” | `07120100100000:3043fb162161d019:mn-recess:p33` |
| 2024–25 | 8 | [handbook](https://swanrivermontessori.org/wp-content/uploads/2025/01/Parent-Student-Handbook-204-2025.pdf) | “● Observation by another teacher ● Loss of 1+ recesses ● 1+ Lunch detentions ● Restitution” | `41370701000000:1005bb24fcc2c05a:mn-recess:p8` |
| 2025–26 | 16 | [handbook](https://rst6-livesite.rschooltoday.com/sites/isd2142.net/files/files/Cristin%20Files/2025-2026%202142%20Code%20of%20Conduct%20Student%20Handbook%20(1).pdf) | “The Dean or Principal may also remove a student from recess or other activity, especially if the misbehavior took place on the playground, and students will be given an alternative recess.” | `21420101000000:6838d09f7007b935:mn-recess:p16`, `21420102000000:6838d09f7007b935:mn-recess:p16`, `21420104000000:6838d09f7007b935:mn-recess:p16`, `21420105000000:6838d09f7007b935:mn-recess:p16`, `21420109600000:6838d09f7007b935:mn-recess:p16` |
| 2026–27 | 12 | [handbook](https://www.clearbrook-gonvick.k12.mn.us/vimages/shared/vnews/stories/611bdae940245/26-27%20Elem%20Student%20Handbook%20(Final).pdf) | “Students misbehaving or violating these rules will face a sequence of consequences including: warning or reminder of the rule(s), verbal reprimand, time out from an activity, report to parent, call to parent, conference with behavior interventionist, detention during recess” | `23110101000000:3ff02c42dc8cbacb:mn-recess:p12` |
| 2024–25 | 10 | [handbook](https://swanrivermontessori.org/wp-content/uploads/2025/01/Parent-Student-Handbook-204-2025.pdf) | “All consequences as listed above ● Office visit ● Parent phone call ● Loss of one or more recess periods” | `41370701000000:1005bb24fcc2c05a:mn-recess:p10` |
| 2026–27 | 17 | [handbook](https://hancock.k12.mn.us/wp-content/uploads/2026/08/2026-27-Elem-Student-Handbook.pdf) | “Catch-Up: As needed, students will be excused from recess for the purpose of catching up on missed assignments, projects, or coursework.” | `07680101000000:c74c820df68fd129:mn-recess:p17` |
| 2026–27 | 20 | [handbook](https://rst6-livesite.rschooltoday.com/sites/lyle.k12.mn.us/files/files/Private_User/cmaschka/26-27%20Student-Family%20Handbook%20-%20Approved%20(1).pdf) | “Students who choose not to follow the rules will have a logical consequence which may include a time out on the playground (on the bench) or alternate form of recess.” | `04970101000000:fc72464129909a32:mn-recess:p20` |
| 2026–27 | 4 | [handbook](https://resources.finalsite.net/images/v1786558876/minneotaschoolsorg/bgt2fdawmpjsczrfkphu/MinneotaElementaryStudentandFamilyHandbook26-27.pdf) | “Failure to receive this approval will result in loss of recess time, after-school detention, or the local law enforcement being contacted.” | `04140100100000:090eb84c49d5ccb9:mn-recess:p4` |
| 2026–27 | 10 | [handbook](https://cdnsm5-ss19.sharpschool.com/UserFiles/Servers/Server_659374/File/ECES/2026-27%20Elementary%20Handbook.pdf) | “If students do not follow playground rules, a student may receive a major or a minor discipline report and lose recess privileges.” | `25800101000000:4219314f2c57a903:mn-recess:p10` |

The two “alternative recess” passages (MN pages 33 and 16) include that alternative in the same context as removal.
I verified the exact text and school years; keep the source context visible if these are published because whether the
alternative avoids exclusion or delays the scheduled recess depends on how it is provided.

### Oklahoma (6 findings, 5 source passages)

| School year | Page | Handbook | Exact passage checked | Finding IDs |
|---|---:|---|---|---|
| 2026–27 | 33 | [handbook](https://www.andersontrojans.org/pages/uploaded_files/Student%20Hand%20Book%2027%20ADA%2011%205.pdf) | “After the 6th tardy, students will sit out 5 minutes of recess.” | `57-C052:105:5691e167acffe465:ok-recess:p33` |
| 2026–27 | 18 | [handbook](https://docs.google.com/document/d/1NV5j42jKQ4NAnmuJYMQucOapR4bvbEZ_yIRw_gLbLI8/edit) | “Students who do not do or complete their homework may be kept inside during recess to complete their assignments” | `66-C009:105:52f1d67afe510882:ok-recess:p18` |
| 2026–27 | 31 | [handbook](https://www.hilldale.k12.ok.us/vimages/shared/vnews/stories/5603fe22e3854/26-27%20Elementary%20Student%20Handbook.pdf) | “2nd Offense: Device confiscated, held for parent/guardian retrieval; loss of recess.” | `51-I029:105:13103fff3d99410d:ok-recess:p31` |
| 2026–27 | 11 | [handbook](https://docs.google.com/document/d/1UNZXiShfqoqOsZmcxWVzJd1UHfnvrqDC/edit) | “6 Corporal punishment 7 No recesses 8 Financial restitution 9 In-School Detention 10 Involvement with local authorities 11 Lunch Detention” | `08-I064:105:0522282876652ca0:ok-recess:p11` |
| 2026–27 | 11 | [handbook](https://www.newcastle.k12.ok.us/Downloads/26-27%20ES%20Student%20Handbook.pdf) | “Consequences for continued failure to follow cafeteria rules: ● The students may be removed from the group, recess privilege may be removed and/or cafeteria” | `47-I001:105:05d500f55a304273:ok-recess:p11`, `47-I001:110:05d500f55a304273:ok-recess:p11` |

All five OK passages are from handbooks marked 2026–27, within the law's earliest covered school year. The six
associated finding IDs are in the saved `findings.jsonl`; source pages and quotes were checked against the matching
page records. The confirmed-only state outputs are staged on `feat/mn-ok-codex`; the prompt's `106 live` gate is met,
but the state cards and results have not been merged into `next` or published to production.
