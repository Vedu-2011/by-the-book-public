# Oklahoma — recess as discipline

The school list and crawl use the Oklahoma State Department of Education (OSDE) directories. The law assessment and
official source links are in [`candidates.md`](./candidates.md#oklahoma--2026-sb-1481-enrolled-text).

## Law and scope

SB 1481's enrolled text says: “No student shall be prohibited from participating in recess as a form of discipline.”
The covered schools are public elementary schools offering full-day kindergarten and grades 1–5. The act sets a daily
40-minute recess requirement and has no stated exception to the disciplinary-exclusion sentence. The source and the
separate commencement provision are documented in `docs/states/candidates.md`; do not treat this crawl as legal review
of a handbook passage.

On `next`, the card is active in a confirmed-only build: both blind census readers
must say conflict for a clear result, and every other clear page is shown as possible. The branch has not been merged
into `next` or published to production. The census checks handbook wording; it is not a legal finding.

## Official directory and websites

- OSDE [State School and District Directory](https://oklahoma.gov/education/resources/state-school-directory.html)
- [FY26 school site list workbook](https://oklahoma.gov/content/dam/ok/en/osde/documents/resources/state-directory/FY26EOYOnlineDirectorySiteList.xlsx)
- [FY26 district list workbook](https://oklahoma.gov/content/dam/ok/en/osde/documents/resources/state-directory/FY26EOYOnlineDirectoryDistrictList.xlsx)
- The linked workbook copies were downloaded and converted on November 27, 2026.

The school workbook has no website column. We join its `Co/Dist Code` to the district workbook's `Code` and retain the
district's official website as a fallback on related school records. These are **district-site fallbacks**, not
school-specific URLs. The workbook lacks school-specific URLs and a charter flag, so the importer does not infer either
from a school's name. The crawler visits these URLs at district scope; it does not attribute district-site documents
to individual schools or estimate school-level coverage. Website values with embedded user names or passwords are
dropped. The importer retains only identity, location, grade, and website fields. Staff names, emails, phone numbers,
and street addresses are dropped by the converter and are not saved in `$DATA_DIR`.

## Import the current directory

Download the two official workbooks to a temporary folder (they contain staff contacts and addresses), then convert
them immediately to the safe TSV subset. Do not keep the XLSX files in the project data folder.

```sh
mkdir -p "$DATA_DIR/states/ok/raw/directory"
python3 pipeline/states/ok/xlsx_to_tsv.py school /tmp/FY26EOYOnlineDirectorySiteList.xlsx \
  "$DATA_DIR/states/ok/raw/directory/osde-schools-YYYY-MM-DD.tsv"
python3 pipeline/states/ok/xlsx_to_tsv.py district /tmp/FY26EOYOnlineDirectoryDistrictList.xlsx \
  "$DATA_DIR/states/ok/raw/directory/osde-districts-YYYY-MM-DD.tsv"
npx tsx pipeline/states/ok/import.ts
```

`schools.jsonl` contains public OSDE school-site rows that teach kindergarten or any grade 1–5. Grades 6–8 schools
are included only when their span also includes a covered grade. Private schools and rows without a district join are
omitted. IDs combine OSDE `Co/Dist Code` and the unchanged source `Site Code`; they are OSDE identifiers, not
California CDS IDs. The report counts district sites and handbook files, not school-level coverage.

## Polite, resumable crawl

The runner reuses the shared crawler. It obeys robots.txt, requests no more than once per second per site, caches
responses, skips blocked sites and resumes from saved site results on rerun. There are no paid calls in this step.

```sh
tmux new -s genhacks-ok
caffeinate -dimsu npx tsx pipeline/states/ok/run.ts --workers 8
```

Detach with `Ctrl-b d`. The raw site cache, candidates, document text, and report go under
`$DATA_DIR/states/ok/`. Check `run.log`, then rerun the same command to resume. To rebuild only the report:

```sh
npx tsx pipeline/states/ok/run.ts --report-only
```

The report lists school and site counts, website fallback counts, crawl status buckets, picked files by read status,
and an estimated read cost of `$0.0011 × readable files`. This is a projection only; the reader has not run.
