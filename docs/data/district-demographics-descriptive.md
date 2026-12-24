# District demographics — descriptive table

**Descriptive, not causal.** These counts describe the districts in our research dataset. They do not show that
district size or locale causes anything, and they are not a sample of all districts: they are the districts whose
handbooks we found and read. The laws checked differ by state, so pooled shares mix different laws.

Built by `npx tsx pipeline/demographics/descriptive.ts` from `data/derived/district-demographics.csv`
(codebook: [district-demographics-codebook.md](district-demographics-codebook.md)). Do not edit by hand.

- Unit: one district (NCES LEA) with at least one handbook in `handbooks.csv`. 815 districts in CA, IL, MN, OK.
- Outcome: the district has at least one handbook with a clear finding, i.e. text that appears to conflict with a state law we check (`handbooks_with_clear_finding` > 0). "Possible" findings are not counted.
- Interval: Wilson score interval, 95%.
- 0 district(s) have no NCES enrollment, so they are left out of the size-band table.

## All live states pooled

### By locale

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| city | 144 | 18 | 12.5% | 8.1% – 18.9% |
| suburb | 262 | 26 | 9.9% | 6.9% – 14.1% |
| town | 108 | 17 | 15.7% | 10.1% – 23.8% |
| rural | 301 | 36 | 12.0% | 8.8% – 16.1% |

### By district size (2024-25 enrollment)

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| under 1,000 | 353 | 44 | 12.5% | 9.4% – 16.3% |
| 1,000-4,999 | 254 | 25 | 9.8% | 6.8% – 14.1% |
| 5,000-24,999 | 176 | 22 | 12.5% | 8.4% – 18.2% |
| 25,000+ | 32 | 6 | 18.8% | 8.9% – 35.3% |

## By state

### CA — by locale

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| city | 103 | 17 | 16.5% | 10.6% – 24.9% |
| suburb | 118 | 20 | 16.9% | 11.2% – 24.7% |
| town | 47 | 7 | 14.9% | 7.4% – 27.7% |
| rural | 113 | 16 | 14.2% | 8.9% – 21.8% |

### IL — by locale

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| city | 12 | 1 | 8.3% | 1.5% – 35.4% |
| suburb | 110 | 6 | 5.5% | 2.5% – 11.4% |
| town | 22 | 7 | 31.8% | 16.4% – 52.7% |
| rural | 65 | 10 | 15.4% | 8.6% – 26.1% |

### MN — by locale

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| city | 17 | 0 | 0.0% | 0.0% – 18.4% |
| suburb | 27 | 0 | 0.0% | 0.0% – 12.5% |
| town | 29 | 2 | 6.9% | 1.9% – 22.0% |
| rural | 86 | 6 | 7.0% | 3.2% – 14.4% |

### OK — by locale

| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |
|---|---:|---:|---:|---|
| city | 12 | 0 | 0.0% | 0.0% – 24.3% |
| suburb | 7 | 0 | 0.0% | 0.0% – 35.4% |
| town | 10 | 1 | 10.0% | 1.8% – 40.4% |
| rural | 37 | 4 | 10.8% | 4.3% – 24.7% |
