# Round 5 — scores and fixes (Arbiter General rubric 35/25/25/15)

| Judge | Round 4 | Round 5 |
|---|---|---|
| A, three-minute skim | 70 | 81 |
| B, engineer | 79 | 84 |
| C, skeptic | 72 | 79 |

Mock estimates by fresh AI subagents, not predictions. Judge B's first run was lost when the job hit its usage limit; the
report here is a second fresh judge B on the rebuilt site.

## Fixed in this branch (fix/judge-polish)
- A5: home rules table — draft rules fold under the live rules (d1f5e298a).
- Three counts: 382 = CA + IL clear findings both census readers confirmed (re-checked 481); detector drops "has" (9d4ef74b0).
- C1: repealed pages say the handbooks still *cite* the repealed law; 8 (30 schools) still print the old rule (b1836e1bf).
- C2: /method "two ways" counts labelled as handbook files (b1836e1bf).
- C3: /story AI cost labelled California (b1836e1bf).
- C6: /how-we-check census mix "about 2.5 times" (391 to 159) (b1836e1bf).
- C7: README per-law counts described as handbook families (b1836e1bf).
- C8: /method answer-key names match /judges (b1836e1bf).
- B (first run): shadcn CLI moved to devDependencies; /judges "four clicks" for its 4 demo cards (25d24b8ad).
- B1: /data covers four states and lists Minnesota and Oklahoma summaries; counts heading says California (b70843441).
- B2: /judges data date per state: Nov 26 (California, Illinois) · Nov 28 (Minnesota, Oklahoma) (b70843441).
- B5: /how-we-check "1 without a number yet" (b70843441).
- B6: /check "we read every handbook" (not "every California handbook") (b70843441).
- A6 / B7: README number line rewritten: 120 by state, all confirmed by two blind AI readers, 89 from passed benchmarks (b70843441).
- C4: /method coverage table says it is the crawl's count before non-handbooks were dropped, so /map can show fewer.

## Not fixed here (why)
- DEVPOST-arbiter items (A1–A3, B4, C9, C10 Lighthouse 100 vs 96): docs/DEVPOST-* belong to tab6. Listed for that lane.
- Voice "we" (site) vs "I" (Devpost): all three judges noticed. Changing every page's voice is a product choice for
  Vedhanth (NEEDS-VEDHANTH.md), not a cheap fix.
- /es/method credits list: kept in English on purpose (`lang="en"`, with a Spanish note saying it is copied from the
  credits file).
- Unknown school id returns 200 then streams a 404 (Cache Components); `dynamicParams = false` would break the ~5,600
  schools rendered on first visit. Bigger change.
- /map "+7" county note (C5), /api/v1/stats speed, defiance benchmark, recall, demo video: bigger or owned elsewhere.
