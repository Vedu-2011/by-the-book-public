# License and reuse of the research dataset

- **The data** — the rows, levels (`clear`, `possible`, `none`), `reader_agreement`, ids, the handbook, findings and law
  tables, the school-by-law panel and the codebook — is licensed under the
  **Creative Commons Attribution 4.0 International License (CC BY 4.0)**: https://creativecommons.org/licenses/by/4.0/
  You may share and adapt it for any purpose, including commercial use, as long as you give credit (see `CITATION.cff`)
  and say if you changed it.
- **The build code** (`research/dataset/`) stays under the MIT license of the repository (`LICENSE` in the repository root).
- **Quotes** are short excerpts (60 words at most) from public school and district handbooks. They remain the property of
  their authors. They are published to show where a school's own words appear to conflict with state law, with a link
  to the school's file. This dataset does not relicense them and does not include whole handbooks.
- **School names and ids** come from the states' public school files (California Department of Education, Illinois
  State Board of Education, Minnesota Department of Education, Oklahoma State Department of Education). NCES ids come
  from those files (California: CDE public school file columns NCESDist and NCESSchool).
- **Law text** is quoted from official sources; see `docs/SOURCES.md`.
- Every row says "appears to conflict", never "illegal". Keep that wording when you reuse a row. Not legal advice.
