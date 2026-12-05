# Minnesota: recess detention

**Checked:** November 27, 2026. Minnesota Statutes §121A.611 is in force in the 2026 edition. The official 2026
Table 2 shows the only legislative action for this section as its 2023 enactment; it lists no 2025 or 2026 amendment
or repeal. The 2025 HF 1052 / SF 2066 proposals included a repeal of §121A.611, but that repeal was not enacted.

## Official text

Source: [Minnesota Revisor of Statutes, 2026 edition, §121A.611](https://www.revisor.mn.gov/statutes/2026/cite/121A.611),
read November 27, 2026. The text below is copied from the official source.

> # 121A.611 RECESS AND OTHER BREAKS.
>
> (a) "Recess detention" as used in this chapter means excluding or excessively delaying a student from participating in a scheduled recess period as a consequence for student behavior. Recess detention does not include, among other things, providing alternative recess at the student's choice.
>
> (b) A school district or charter school is encouraged to ensure student access to structured breaks from the demands of school and to support teachers, principals, and other school staff in their efforts to use evidence-based approaches to reduce exclusionary forms of discipline.
>
> (c) A school district or charter school must not use recess detention unless:
>
> (1) a student causes or is likely to cause serious physical harm to other students or staff;
>
> (2) the student's parent or guardian specifically consents to the use of recess detention; or
>
> (3) for students receiving special education services, the student's individualized education program team has determined that withholding recess is appropriate based on the individualized needs of the student.
>
> (d) A school district or charter school must not withhold recess from a student based on incomplete schoolwork.
>
> (e) A school district or charter school must require school staff to make a reasonable attempt to notify a parent or guardian within 24 hours of using recess detention.
>
> (f) A school district or charter school must compile information on each recess detention at the end of each school year, including the student's age, grade, gender, race or ethnicity, and special education status. This information must be available to the public upon request. A school district or charter school is encouraged to use the data in professional development promoting the use of nonexclusionary discipline.
>
> (g) A school district or charter school must not withhold or excessively delay a student's participation in scheduled mealtimes. This section does not alter a district or school's existing responsibilities under section 124D.111 or other state or federal law.

**History:** 2023 c 55 art 2 s 41.

The official 2026 [Table 2 for §121A.611](https://www.revisor.mn.gov/statutes/table2?full=121A.611) lists one record: “New,”
2023 Regular Session, chapter 55, article 2, section 41. The bill proposal sources are [HF 1052](https://www.revisor.mn.gov/bills/94/2025/0/HF/1052/)
and [SF 2066](https://www.revisor.mn.gov/bills/94/2025/0/SF/2066/); their stated subject is modifying student discipline provisions.

## School directory

The school list was fetched November 27, 2026, from Minnesota Department of Education ArcGIS services. It includes
public elementary school programs and charter school programs, with grades, websites, MDE organization IDs, city,
district IDs, and point coordinates. It excludes personal contact details and street addresses. The MDE reference
layer supplies district relationships and district names; its county polygons supply the school county by a local
point-in-polygon join.

- Public school programs: `https://api.education.mn.gov/arcgis/rest/services/misc/schools_all/MapServer/0`
- Charter school programs: `https://api.education.mn.gov/arcgis/rest/services/misc/schools_all/MapServer/2`
- School-to-district reference: `https://api.education.mn.gov/arcgis/rest/services/find_school/fs_reference/MapServer/1`
- District names and websites: `https://api.education.mn.gov/arcgis/rest/services/find_school/fs_reference/MapServer/7`
- County boundaries: `https://api.education.mn.gov/arcgis/rest/services/find_school/find_sch_layers/MapServer/8`
- MDE directory overview: [Schools and Organizations (MDE-ORG)](https://education.mn.gov/MDE/about/SchOrg/)

Imported directory: 595 elementary school programs, including 46 charter programs. Of these, 493 have a school
website; 323 of 325 listed districts have a website. All 549 district-operated school programs joined to a district;
the 46 charter programs use a no-website self-scope and do not inherit an authorizer's handbook. A missing public-school
relationship falls back to the district prefix in the MDE school FORMID and retains the school's own website; the
report marks each such fallback. All 595 schools joined to one of
Minnesota's 87 county polygons. `ncesId` is retained when the MDE listing provides a 12-digit NCES identifier. Data
is in the shared local folder `$DATA_DIR/states/mn/`; it is not committed to the repository.

## Crawl and report

Run `npx tsx pipeline/states/mn/import.ts` to refresh the directory, then run
`npx tsx pipeline/states/mn/run.ts --workers 6` inside the resumable `genhacks-mn` tmux session. This uses the shared
polite crawler, which obeys robots.txt, caches responses, and caps requests at one per second per site. It does not
make AI reads. The Minnesota runner treats `k12.mn.us` as a public suffix per the [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat), checked Nov 27, 2026. Each district domain has its own polite request lane, and the crawl stays within that district's subdomains. The report records crawled sites, handbook file counts, and the estimated read cost using the same
per-file estimate as Illinois. The cost is an estimate only; no paid calls were made by the directory or crawl.

## Card scope notes

The statute applies to school districts and charter schools and has three explicit exceptions in subdivision (c).
It also separately prohibits withholding recess for incomplete schoolwork and delaying scheduled meals. A draft
card should treat recess detention for ordinary behavior as a conflict candidate only when the quoted policy does
not fit one of the statutory exceptions. The law has no grade restriction, so an elementary-only directory is a
data-collection choice, not part of the statute's scope.

## Draft card scope

The draft card covers school districts and charter schools from prekindergarten through grade 12, matching the statute's
unlimited grade scope. The directory crawl is elementary-only for data collection; that does not narrow the law. The card
asks the reader to flag a disciplinary exclusion or excessive delay of scheduled recess, with the three limited
exceptions in subdivision (c). Incomplete schoolwork is a separate, absolute prohibition under subdivision (d). It does
not decide the distinct meal-time requirement in subdivision (g). The statute took effect July 1, 2023 ([2023 c. 55 art. 2 §41](https://www.revisor.mn.gov/laws/2023/0/55/)); current text and the 2026 source check are linked above. On `next`, the card is active in a confirmed-only build: both blind census readers must say conflict for a clear result, and every other clear page is shown as possible. The results are on `next` and are not published to production. The census checks handbook wording; it is not a legal finding.

## Crawled examples for the planner

These are real excerpts from the Minnesota crawl for hand-checking, not legal findings. Fetched November 28, 2026.

- Park Brook Elementary (year unknown), p. 2, [handbook page](https://pb.osseoschools.org/student-life/handbook): “Recess detention — students serve a detention during all or part of their recess.”
- Cedar Island Elementary (2026–27), p. 12, [handbook page](https://ci.osseoschools.org/families/handbook): “Loss of Privilege: Consequence for referral results in student being unable to participate in some type of privilege. Also known as recess detention.”
- Edward Neill Elementary (2026–27), p. 11, [student handbook PDF](https://resources.finalsite.net/images/v1787249441/isd191org/f4fkhaxw32nmyffkxunv/2026-2027StudentHandbook_Final.pdf): “District 191 encourages student access to regular physical, structured breaks.”
- Hmong College Prep Academy ES (2025–26), p. 70, [handbook](https://docs.google.com/document/d/1wkjuTqRHaVDIOcg1yjxrYpIa1qYJZL7-iANJECO4MI8/edit): “Recess detention may not be used for incomplete schoolwork.”
- Anoka-Hennepin (year unknown), p. 13, [handbook page](https://www.ahschools.us/about/handbook): “The guideline for keeping children inside for recess is 0 degree temperature or 10 degrees below zero wind chill.”
