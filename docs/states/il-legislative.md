# Illinois school locations by state legislative district

Built December 1, 2026 from the committed Illinois school snapshot and official federal geography sources. No paid AI calls were used.

## Sources and method

- School coordinates: [NCES EDGE Public School Locations 2024–25 layer](https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_GEOCODE_PUBLICSCH_2425/MapServer/0). Retrieved December 1, 2026 with `STFIP='17'`, selecting `NCESSCH,STATE,STFIP,LAT,LON`. The layer provides NCES school IDs and point coordinates. The downloaded source extract is kept outside git at `$DATA_DIR/states/il/legislative/source/nces-points-2024-25.jsonl`.
- District boundaries: [Census Bureau TIGER/Line 2026](https://www.census.gov/geographies/mapping-files/2026/geo/tiger-line-file.html), Illinois lower chamber [SLDL shapefile](https://www2.census.gov/geo/tiger/TIGER2026/SLDL/tl_2026_17_sldl.zip) and upper chamber [SLDU shapefile](https://www2.census.gov/geo/tiger/TIGER2026/SLDU/tl_2026_17_sldu.zip), retrieved December 1, 2026. TIGER/Line 2026 boundaries and names are as of January 1, 2026. The source files are kept outside git under `$DATA_DIR/states/il/legislative/source/2026-sld{l,u}/`.
- Independent check: [Census Geocoder coordinate geography API](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html), queried on December 1, 2026 with benchmark `Public_AR_Current` and vintage `Current_Current`. It returned the 2026 upper and lower state legislative districts for the sampled coordinates.

NCES 2024–25 points were matched to the Illinois school snapshot by exact NCES ID. The TIGER shapefile polygons are parsed directly by [the local point-in-polygon implementation](../../pipeline/states/il/legislative.ts); it handles multipart polygons and holes, and records points on boundaries, outside all districts, or matching multiple districts as not placed instead of guessing. Census `ZZZ` records denote undefined legislative districts and are not listed as actual districts. No extra package was added.

## Output and totals

The generated data is [legislative.json](../../public-data/live/states/il/legislative.json). It has a district row for each published House and Senate district, school IDs, school counts, current handbook family counts, conflict family counts, provenance, seeded hand-check results, and an explicit not-placed list.

Of 2,537 schools in the state snapshot, 2,509 were placed in both chambers. Twenty-eight were not placed: 18 lack an NCES ID in the snapshot and 10 IDs were not in the official point-layer extract. Every snapshot record is represented either in both chambers or in `notPlaced`.

The 30 handbook families that appear to conflict in the output match `states/il/index.json` (30). The index has 388 readable handbook families; 368 are associated with school results and 20 have no school-result association in the pipeline's current published data. Those 20 have no campus to assign to a legislative district. Per-district read counts include the 368 associated families; a handbook serving schools across legislative districts is counted once in each district, so district rows are not additive.

## Ten seeded checks

Codex, an AI assistant and not a person, ran this check. Seed: `190731`. It sorted the placed schools by CDS, shuffled them with Mulberry32 using that seed, and checked the first ten. For each, the TIGER point-in-polygon assignment matched the Census Geocoder's returned 2026 SLDL and SLDU codes. The geocoder URLs and coordinates are also preserved in `legislative.json`.

| Illinois school CDS | School | NCES latitude, longitude | TIGER House | Geocoder House | TIGER Senate | Geocoder Senate | Result |
|---|---|---|---:|---:|---:|---:|---|
| 310451310222015 | Edna Rollins Elem School | 41.757202, -88.292034 | 050 | 050 | 025 | 025 | match |
| 340491020042002 | Earl Pritchett School | 42.157353, -87.94785 | 059 | 059 | 030 | 030 | match |
| 160194250262002 | Indian Creek Elementary School | 41.7659, -88.8746 | 074 | 074 | 037 | 037 | match |
| 010690010262006 | Franklin Elementary School | 39.623571, -90.04715 | 100 | 100 | 050 | 050 | match |
| 211000010262002 | Washington Middle School | 37.822962, -88.926386 | 117 | 117 | 059 | 059 | match |
| 56099033C042006 | Luther J Schilling School | 41.597078, -87.977569 | 037 | 037 | 019 | 019 | match |
| 150162990252220 | Johann W von Goethe Elementary School | 41.9228, -87.6931 | 039 | 039 | 020 | 020 | match |
| 070161300022008 | Paul Revere Intermediate School | 41.669101, -87.678101 | 028 | 028 | 014 | 014 | match |
| 15016904025202C | Barbara A Sizemore Campus | 41.775011, -87.634407 | 006 | 006 | 003 | 003 | match |
| 150162990252636 | John Hay Elementary Community Academy | 41.8995, -87.7561 | 008 | 008 | 004 | 004 | match |

## Minnesota and Oklahoma census summaries

The planner assigned census summaries to separate `census.json` files because the public index schema is strict. The generated files under `public-data/live/states/{mn,ok}/census.json` are computed from the saved pre-publication finding sets and both blind-reader label files. Minnesota has 14 of 17 checked clear findings confirmed by both readers, across 9 handbooks; Oklahoma has 6 of 11, across 5 handbooks. The existing state index snapshots remain unchanged.
