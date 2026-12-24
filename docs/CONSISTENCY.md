# Consistency: the same words, the same answer

When the same words appear in multiple handbooks, compare the saved answers.
Compare only within the same state, rule, grade side, and rule-start year side.
Every disagreement is listed for a person to review; this audit changes no answers.

## Current snapshot

The refreshed live comparison has 119 checked groups: 100 where every saved answer agrees and 19 with disagreement. It uses 268 sentence families and 54 families with comparable saved reads. See `public-data/live/consistency.json` for current generated details.

## Earlier audit, read by an AI assistant

Codex, an AI assistant and not a person, read the pages in this audit.

The detailed examples and cause analysis below describe the earlier `next` snapshot at commit `be4048ba11a068f125fc4b01e731bbf41a94f7dd8`, which had 34 disagreement groups. They are retained as historical review notes; they do not describe the current generated counts.

| Earlier audit measure | Count |
|---|---:|
| Groups checked | 119 |
| Every answer agrees | 85 |
| Answers disagree | 34 |
| Page / grade groups with an unknown grade record excluded | 0 |
| Published findings excluded because no answer could be read | 0 |
| Disagreement groups containing clear | 23 |
| Disagreement groups containing possible | 32 |
| Disagreement groups containing none | 13 |
| Pair: clear / possible | 21 |
| Pair: clear / none | 2 |
| Pair: possible / none | 11 |

Answer-category totals overlap: a group with three answer levels appears in more than one row. The list below contains the previous examples that Codex checked; the earlier generated list had 34 disagreements; the JSON publishes up to the 50 largest.

## Ten groups checked against handbook pages

### cg-0917b9737fbefcd73806 · 3 handbooks · IL · `il-recess`

> Lunch/Recess/After-school detention

Answers: clear, possible. Saved output difference: **grades** (3-5; K-5).
The phrase appears in the discipline sections. The handbooks show different grade ranges within the Illinois K–5 band; saved answers are clear/possible.

- [26-27 Parent Student Handbook_July2026, p. 50](https://resources.finalsite.net/images/v1784216436/sd74org/qmsatkqtjcmsjmbzt4ob/26-27ParentStudentHandbook_July2026.pdf#page=50): **clear**, 2026-27, grades 3-5; logic-check none/clear.
- [2026-2027 Student Handbook Elementary - FINAL, p. 38](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2026-2027%20Student%20Handbook%20Elementary%20-%20FINAL%20.pdf#page=38): **possible**, 2026-27, grades K-5; logic-check none/possible.
- [2025-2026 Student Handbook Elementary, p. 37](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2025-2026%20Student%20Handbook%20Elementary%20.pdf#page=37): **clear**, 2025-26, grades K-5; logic-check none/clear.

### cg-5e4cac800d52a40b76a2 · 3 handbooks · CA · `recess-punishment`

> 30 minutes on regular instructional days and at least 15 minutes on early release days for all K-8

Answers: none, possible. Saved output difference: **fact** (consequence=recess_lost; force=forbidden; grades=K-8; reader safetyExceptionOnly=false; reader safetyExceptionOnly=true).
The three pages contain the same VUSD recess-minutes sentence. Saved facts differ on consequence, force, grade scope, and safety-exception reading; answers are possible/none.

- [Empresa Elementary VUSD 2025-26 School Handbook, p. 49](https://docs.google.com/document/d/1SfHoOCZgWDaPKRl_07kTtt29tRQLXXPKNTJrHlur7k8/edit#page=49): **possible**, 2025-26, grades K-5; logic-check none/possible.
- [LAKE Elementary VUSD 2026-27 School Handbook - ENGLISH, p. 44](https://resources.finalsite.net/images/v1794506639/vistausdorg/dgcnwocwkjlfit6eccqx/LAKEElementaryVUSD2026-27SchoolHandbook-ENGLISH.pdf#page=44): **none**, 2026-27, grades K-5.
- [Mission Meadows Elementary VUSD 2025-26 School Handbook (Update), p. 52](https://docs.google.com/document/d/1OzBVA1YozPpOMUkTSlxETV3arJCvEQ3h8k0WirHXw2Y/edit#page=52): **none**, 2025-26, grades K-5.

### cg-78480545d024881e4ad1 · 3 handbooks · IL · `il-recess`

> Lunch/Recess/After-school detention

Answers: clear, possible. Saved output difference: **grades** (PK-2; PK-5).
The phrase appears in the same discipline-section context. These school grade ranges cross the Illinois K–5 line; saved answers are clear/possible.

- [26-27 Parent Student Handbook_July2026, p. 50](https://resources.finalsite.net/images/v1784216436/sd74org/qmsatkqtjcmsjmbzt4ob/26-27ParentStudentHandbook_July2026.pdf#page=50): **clear**, 2026-27, grades PK-2; logic-check none/clear.
- [2026-2027 Student Handbook Elementary - FINAL, p. 38](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2026-2027%20Student%20Handbook%20Elementary%20-%20FINAL%20.pdf#page=38): **possible**, 2026-27, grades PK-5; logic-check none/possible.
- [2025-2026 Student Handbook Elementary, p. 37](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2025-2026%20Student%20Handbook%20Elementary%20.pdf#page=37): **clear**, 2025-26, grades PK-5; logic-check none/clear.

### cg-aaf2fe08589059e23ab4 · 3 handbooks · CA · `recess-punishment`

> restrict for disciplinary purposes the time a pupil is allowed for recess.

Answers: none, possible. Saved output difference: **fact** (consequence=recess_lost; force=forbidden; grades=K-8; reader safetyExceptionOnly=false; reader safetyExceptionOnly=true).
The handbook text states SB 291 removes discipline-based recess restriction authority, followed by minimum recess minutes. Saved facts differ; answers are possible/none.

- [Empresa Elementary VUSD 2025-26 School Handbook, p. 49](https://docs.google.com/document/d/1SfHoOCZgWDaPKRl_07kTtt29tRQLXXPKNTJrHlur7k8/edit#page=49): **possible**, 2025-26, grades K-5; logic-check none/possible.
- [LAKE Elementary VUSD 2026-27 School Handbook - ENGLISH, p. 44](https://resources.finalsite.net/images/v1794506639/vistausdorg/dgcnwocwkjlfit6eccqx/LAKEElementaryVUSD2026-27SchoolHandbook-ENGLISH.pdf#page=44): **none**, 2026-27, grades K-5.
- [Mission Meadows Elementary VUSD 2025-26 School Handbook (Update), p. 52](https://docs.google.com/document/d/1OzBVA1YozPpOMUkTSlxETV3arJCvEQ3h8k0WirHXw2Y/edit#page=52): **none**, 2025-26, grades K-5.

### cg-14c91ef22ada18161fc8 · 2 handbooks · IL · `il-recess`

> for unsafe behavior and are served during the recess period in locations arranged by the teacher or the Administration.

Answers: clear, possible. Saved output difference: **year** (2025-26; 2026-27).
Both Dunlap editions contain the same unsafe-behavior recess-detention sentence on the listed pages. Saved answers are possible/clear; the school year differs.

- [2026-2027 Student Handbook Elementary - FINAL, p. 38](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2026-2027%20Student%20Handbook%20Elementary%20-%20FINAL%20.pdf#page=38): **possible**, 2026-27, grades PK-5; logic-check none/possible.
- [2025-2026 Student Handbook Elementary, p. 37](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2025-2026%20Student%20Handbook%20Elementary%20.pdf#page=37): **clear**, 2025-26, grades PK-5; logic-check none/clear.

### cg-17273808ec14ca699a8c · 2 handbooks · CA · `defiance-suspension`

> Any student who engages in misconduct, disrupts school bus travel,

Answers: clear, none. Saved output difference: **fact** (condition=other; consequence=other; consequence=suspension; force=allowed; force=forbidden; reason=defiance; reason=misbehavior).
The two VCPS editions contain the same school-bus rule sentence. Saved logic facts differ; answers are clear/none. Logic-check verdict/decision for the 2025–26 finding: possible/clear.

- [VCPS Parent Student Handbook 2025-2026, p. 30](https://vistalagoglobalacademy.org/files/galleries/VCPS_Parent_Student_Handbook_2025-26_(Final).pdf#page=30): **clear**, 2025-26, grades K-12; logic-check possible/clear.
- [VCPS Parent Student Handbook 2026-2027, p. 31](https://vistacharterpublicschools.org/files/galleries/VCPS_Parent_Student_Handbook_2026-27_(3).pdf#page=31): **none**, 2026-27, grades 6-8, K-12, K-5, K-6.

### cg-1938f94c28db6f956510 · 2 handbooks · CA · `recess-punishment`

> Students who do not meet behavior expectations at school may

Answers: none, possible. Saved output difference: **fact** (consequence=recess_changed; force=allowed; reader punishment=false; reader punishment=true; reason=misbehavior).
The Kingsbury and Judson & Brown pages contain the same opening behavior-expectations wording, followed by different consequence lists. Saved facts differ; answers are possible/none.

- [Kingsbury 26-27 Parent Student Handbook.doc, p. 6](https://resources.finalsite.net/images/v1787008075/redlandsusdnet/zzqx3midaoygo75y6cwz/KingsburyParentStudentHandbook.pdf#page=6): **possible**, 2026-27, grades K-5; logic-check possible/possible.
- [Judson & Brown 25-26 Parent-Student Handbook.docx - Google Docs, p. 7](https://resources.finalsite.net/images/v1764975902/redlandsusdnet/o6j4intofmru7xur2f4u/JudsonBrown25-26Parent-StudentHandbook.pdf#page=7): **none**, 2025-26, grades K-5.

### cg-2f0a0f81ff835c840452 · 2 handbooks · IL · `il-recess`

> Recess detentions are given by the teacher or the Administration

Answers: clear, possible. Saved output difference: **year** (2025-26; 2026-27).
Both Dunlap editions contain the same recess-detention sentence. Saved answers are possible/clear; the school year differs.

- [2026-2027 Student Handbook Elementary - FINAL, p. 38](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2026-2027%20Student%20Handbook%20Elementary%20-%20FINAL%20.pdf#page=38): **possible**, 2026-27, grades PK-5; logic-check none/possible.
- [2025-2026 Student Handbook Elementary, p. 37](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2025-2026%20Student%20Handbook%20Elementary%20.pdf#page=37): **clear**, 2025-26, grades PK-5; logic-check none/clear.

### cg-355098d3f989aa8a3f8e · 2 handbooks · CA · `defiance-suspension`

> SUSPENSION FOR UNRULY OR DISRUPTIVE CONDUCT

Answers: clear, possible. Saved output difference: **grades** (K-12; K-5).
Both pages use the same suspension heading. Their saved school-grade profiles differ, while both are grouped within the card scope; answers are possible/clear.

- [Dinuba Unified School District, p. 28](https://resources.finalsite.net/images/v1783959301/dinubak12caus/fpzwyakkqm5ynarm1jxd/DUSDParentHandbook26-27ENGLISH.pdf#page=28): **possible**, 2026-27, grades 6-8, K-12, K-5; logic-check none/possible.
- [2026-27 ANTP-English, p. 22](https://www.slocoe.org/wp-content/uploads/2026/08/2026-27-ANTP-English.pdf#page=22): **clear**, 2026-27, grades 6-12, K-12; logic-check none/clear.

### cg-441a86432c0b3f7e914e · 2 handbooks · IL · `il-recess`

> for unsafe behavior and are served during the recess period in locations arranged by the teacher or the Administration.

Answers: clear, possible. Saved output difference: **year** (2025-26; 2026-27).
Both Dunlap editions contain the same unsafe-behavior recess-detention passage. Saved answers are possible/clear; the school year differs.

- [2026-2027 Student Handbook Elementary - FINAL, p. 38](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2026-2027%20Student%20Handbook%20Elementary%20-%20FINAL%20.pdf#page=38): **possible**, 2026-27, grades K-5; logic-check none/possible.
- [2025-2026 Student Handbook Elementary, p. 37](https://res.dunlapcusd.net/UserFiles/Servers/Server_2741713/File/About/Handbook/2025-2026%20Student%20Handbook%20Elementary%20.pdf#page=37): **clear**, 2025-26, grades K-5; logic-check none/clear.

## answers to look at again

Finding IDs from saved published records for each disagreement group, sorted by handbook count. A `none` member has no active published finding ID; its saved reader output remains in the JSON.

- **cg-0917b9737fbefcd73806** (3 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-5e4cac800d52a40b76a2** (3 handbooks; none, possible): `37684526108708:bb36f40d5b3e3d4f:recess-punishment:p49`
- **cg-78480545d024881e4ad1** (3 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-aaf2fe08589059e23ab4** (3 handbooks; none, possible): `37684526108708:bb36f40d5b3e3d4f:recess-punishment:p49`
- **cg-14c91ef22ada18161fc8** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-17273808ec14ca699a8c** (2 handbooks; clear, none): `33103300162792:4f11a9449e68bfc0:defiance-suspension:p30`
- **cg-1938f94c28db6f956510** (2 handbooks; none, possible): `36678436067060:0d86f2ff0dccd80b:recess-punishment:p6`
- **cg-2f0a0f81ff835c840452** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-355098d3f989aa8a3f8e** (2 handbooks; clear, possible): `40104056106769:e89adab653453916:defiance-suspension:p22`, `54755316107650:22b74cef4fca2c79:defiance-suspension:p28`
- **cg-441a86432c0b3f7e914e** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-50ffe6e120c623102c88** (2 handbooks; none, possible): `43695186047377:cb15dd65878bcd9c:recess-punishment:p11`
- **cg-51a3df04ce7d99296ab4** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-585de61030233d077e2b** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-5a5f5698e2e3bb9a6c97** (2 handbooks; none, possible): `43695186047377:cb15dd65878bcd9c:recess-punishment:p11`
- **cg-5b0996fb66dab06b4500** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-6418e0a01c83f3be52d0** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-71a58382075b8a03ae82** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-7811fac3342c2f281f32** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-813c6f50f5a9521860ba** (2 handbooks; clear, possible): `51714236053318:866335e4950f04e0:defiance-suspension:p9`
- **cg-87565959de5362b5aeb2** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-8f7731dee82c6e462f4d** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-91a12684c89f50bc0897** (2 handbooks; clear, none): `37683386039259:4d796720d914c4ce:recess-punishment:p24`
- **cg-a22cff5f915936ff540e** (2 handbooks; clear, possible): `480723230262006:be7f3071c559a4a2:il-recess:p37`
- **cg-bb8d63da64bb35fc3225** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-c3e1f8bc623df255d201** (2 handbooks; clear, none): `33103300162792:4f11a9449e68bfc0:defiance-suspension:p30`
- **cg-c716e9100bde7da5906b** (2 handbooks; none, possible): `41690056044556:8407b431f8c9db1a:recess-punishment:p2`
- **cg-c78651d4a9caa707e995** (2 handbooks; clear, none): `10767781030774:f086b6d4bdb43bc5:defiance-suspension:p27`
- **cg-d4359cdf8f229d555a46** (2 handbooks; clear, none): `33103300162792:4f11a9449e68bfc0:defiance-suspension:p30`
- **cg-e9003353caa04a9b02cc** (2 handbooks; none, possible): `43695186047377:cb15dd65878bcd9c:recess-punishment:p4`
- **cg-f8caa02d5862e6300235** (2 handbooks; clear, possible): `480723230262006:add2af50b9f265a6:il-recess:p38`
- **cg-267b7bb4e7cd0e1d2070** (1 handbook; none, possible): `42691796118434:206f3511eaeba001:recess-punishment:p12`

## Method and limits

Groups use exact normalized wording from the sentence-family data, grouped by family, state, rule, whether school grades fall below/within/above/cross the card grade scope, and whether the school year starts before or on/after the rule start. A handbook page counts once in a group even when linked to several schools; all linked grade profiles are retained. Pages without a matching school grade record are not compared. “None” means the saved reader record has no active published clear/possible finding. Logic-check verdict and published decision are both shown when a matching logic record exists.

This is a saved-output consistency check, not a correctness judgment. The match method in [REUSE.md](REUSE.md) can miss the same idea in different words. No answers were changed.


## What caused each difference

The earlier regenerated comparison had 34 groups (21 clear/possible pairs, 2 clear/none pairs, and 11 possible/none pairs; groups with three levels overlap these pair totals). Codex read the saved extracted text for all 27 distinct source pages linked by the 34 groups, including the surrounding consequence or exception text. The JSON holds the source URL, page number, school profile, and saved reader output for each member. No answer was changed.

| Cause | Groups | What the page text supports and why the other answer appeared |
|---|---:|---|
| No visible cause in identical or materially identical pages | 21 | **`cg-0917b9737fbefcd73806`, `cg-78480545d024881e4ad1`, `cg-14c91ef22ada18161fc8`, `cg-2f0a0f81ff835c840452`, `cg-441a86432c0b3f7e914e`, `cg-f8caa02d5862e6300235`, `cg-51a3df04ce7d99296ab4`, `cg-585de61030233d077e2b`, `cg-bb8d63da64bb35fc3225`**: the 2022–23, 2025–26, and 2026–27 Illinois pages repeat the same recess-detention language. “For unsafe behavior” leaves open whether the behavior is an immediate safety threat, so **possible** is supported; the 2025–26 “clear” readings overstate what the text says. The applicable law and text do not materially change between those school years. **`cg-5b0996fb66dab06b4500`, `cg-6418e0a01c83f3be52d0`, `cg-71a58382075b8a03ae82`, `cg-7811fac3342c2f281f32`, `cg-87565959de5362b5aeb2`, `cg-8f7731dee82c6e462f4d`, `cg-a22cff5f915936ff540e`**: the same Illinois pages define corporal punishment or say it will not be used. Those words do not describe denying recess; **none** is supported, and both clear/possible results are off-topic reader matches. **`cg-4af084ce45cac8617f9b`, `cg-631a6029bcf54c9765f4`, `cg-ad425ea184d7310e2115`, `cg-d754cc9fcccf5832365e`**: the PUESD pages repeat the same consequence list and the saved facts match. A “time out at recess” supports **clear** for an in-scope elementary school; a “Think Sheet” alone supports at most **possible** because the page does not say it happens during recess. Different answers remain despite the same text and facts. **`cg-c78651d4a9caa707e995`**: Carter G and W.E.B. DuBois show the same suspension step under defiance for K–12 schools. The listed school suspension supports **clear** for covered grades; the `none` copy has no visible wording or grade difference to explain it. |
| Saved-fact or scope extraction differed | 10 | **`cg-5e4cac800d52a40b76a2`, `cg-aaf2fe08589059e23ab4`**: the three VUSD pages restate SB 291’s recess rule and its safety exception; **none** is supported. One read treated the quoted statute as a handbook rule and changed the punishment/exception facts. **`cg-17273808ec14ca699a8c`, `cg-c3e1f8bc623df255d201`, `cg-d4359cdf8f229d555a46`**: the VCPS bus pages have the same conditional bus-discipline sentence. **Possible** fits because the page does not say that every bus offense is defiance or show which suspension provision applies; the 2025 read extracted defiance/suspension facts that the 2026 read omitted. The recorded K–12 and 6–8 profiles also differ, though both include grades covered by the rule. **`cg-1938f94c28db6f956510`**: “Alternative Recess” is listed for unmet behavior expectations; **possible** fits because the page does not define what changes, while `none` omitted the consequence. **`cg-50ffe6e120c623102c88`**: the same Almond page explicitly lists recess detention as a consequence, supporting **clear**; `none` lost that item in extraction. **`cg-5a5f5698e2e3bb9a6c97`**: “loss of privileges or activity” does not identify recess, so **none** is supported; `possible` added an unsupported recess consequence. **`cg-e9003353caa04a9b02cc`**: the page says tardy students must make up time at recess or after school. **Possible** is supported because it does not say how much recess is lost; `none` omitted the recess option. **`cg-c716e9100bde7da5906b`**: the cell-phone discipline list explicitly includes recess detention, supporting **clear**; `none` omitted the listed consequence. |
| Surrounding exception text differs | 1 | **`cg-813c6f50f5a9521860ba`**: one page explicitly says no suspension for K–8 and separately allows a teacher to suspend from class; that copy supports **none**. The other page lists one- and five-day suspensions under defiance for K–8 without that exception, supporting **clear**. The different surrounding text explains the split. |
| Page continuation differs by edition | 1 | **`cg-91a12684c89f50bc0897`**: the 2025 page ends mid-sentence (“a reflection slip will be”), so it does not establish a recess consequence. The 2026 page completes the sentence with “required at the next recess.” That supports **possible** because the page does not say the entire recess is denied; `clear` overstates the wording. |
| Same handbook wording is attached to adjacent pages | 1 | **`cg-267b7bb4e7cd0e1d2070`**: the Santa Ynez page says community service or detention may occur at lunch or recess, supporting **possible**. The adjacent-page `none` member has no active finding and does not show contrary wording; this is a page/finding association difference, not a different policy. |

Cause counts are 21 with no visible explanation in same-scope text, 10 with a saved-fact or scope extraction difference, 1 with a meaningful exception-context difference, 1 with a page continuation difference, and 1 with an adjacent-page/finding association difference.

**Proposal for the planner:** for identical wording in the same state, rule, grade scope, and school-year scope, show the most common answer across copies; when the text or saved facts do not explain a split, show “possible” and surface the differing facts. Keep genuine grade, year, and exception differences in separate groups. Do not infer a recess consequence from unrelated punishment text or from the law quoted in a handbook.
