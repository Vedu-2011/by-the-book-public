# Illinois SOPPA district posting check — draft

Research run: December 1–2, 2026; seeded hand-check completed December 5, 2026. Draft report only; nothing is activated on the site.

## Law read from the official source

Official Illinois General Assembly text: [105 ILCS 85/27, School duties](https://www.ilga.gov/Documents/legislation/ilcs/documents/010500850K27.htm), read December 1, 2026.

Section 27(a) says:

> Each school shall post and maintain on its website or, if the school does not maintain a website, make available for inspection by the general public at its administrative office all of the following information:

It then lists (1) a plain-language explanation of covered information collected, maintained, or disclosed, how it is used, and to whom and why it is disclosed; (2) a list of operators with written agreements, a copy of each agreement, and each operator's business address; (3) operator subcontractors or a link to the operator's list; (4) parent procedures for rights under Section 33; and (5) specified breach information. Section 27(c) says:

> A school must post on its website or, if the school does not maintain a website, make available at its administrative office for inspection by the general public each written agreement entered into under this Act, along with any information required under subsection (a), no later than 10 business days after entering into the agreement.

Section 27(h) excludes nonpublic schools. The official page's source note identifies P.A. 101-516, effective July 1, 2021, and P.A. 102-558, effective August 20, 2021. The posting duty is present in the official text; schools without a website have an administrative-office alternative. This scan only assesses whether we located the described public information on the sampled district website. It cannot determine what is available at an office or whether any particular agreement exists.

## Sample and method

The source is the [ISBE Directory of Educational Entities](https://www.isbe.net/Pages/Data-Analysis-Directories.aspx), downloaded December 1, 2026 from [the workbook URL](https://www.isbe.net/_layouts/Download.aspx?SourceUrl=/Documents/dir_ed_entities.xls). We used the `1 Public Dist & Sch` sheet and selected public district rows (`RecType=Dist`) with a listed HTTP(S) website. The workbook had 785 eligible districts. A deterministic xorshift shuffle with seed `20261201` selected 100 without replacement; the selected districts and official websites are in `bench/soppa/sample.json`.

The scanner used the ISBE-listed site as its starting point, fetched robots.txt before each site, honored disallow and crawl-delay rules, used GET only, cached responses, paced requests at least one second apart per host, followed only same-host HTML/PDF links, and used sitemap URLs and visible page text to prioritize SOPPA, privacy, vendor, operator, agreement, technology, and student-data pages. It capped the crawl at eight page attempts per district plus two sitemap files and two child sitemaps. Each result's URLs looked at, including sitemap, robots, redirect, linked-list, and failed URLs, are in the ignored `$DATA_DIR/soppa/results-redacted-v3-linked.jsonl`; the committed sample contains the selected districts and official websites.

For this report, “found” means a district page directly linked to a readable, district-specific agreement or product list. A keyword match alone is not enough. The crawler identified eight lists. Follow-up by Codex, an AI assistant, found six additional lists the crawler missed, including links reached through district navigation and a cross-subdomain page. Each manual decision is recorded in `bench/soppa/manual-review.json`. Linked-list pages were fetched only when a district page linked to them; the vendor parser saves product/resource names only. The Prospect Heights SD 23 directory shows 310 items over 31 pages; the bounded GET-only fetch exposed its first 10 rows, so that partial directory is excluded from vendor-frequency counts. The other 12 readable lists are used for vendor counts. The current fetcher stores only topic links/headings, product-name columns, approved-list bullets, and labeled product lines; it pins requests to public DNS addresses. Earlier ignored local crawl caches remain untouched and may contain contact text or names; do not reuse or share those old caches until they are cleaned. New work uses a separate, minimized cache. No contact details appear in committed outputs. No AI or paid API was used. The committed machine-readable results are in `bench/soppa/results.json`.

## Results

The sample contained 13 “found,” 64 “not found where I looked,” and 23 “couldn't read” results. These are search outcomes, not legal or compliance judgments. Auburn CUSD 10 was excluded from “found” after a browser check by Codex opened a staff editor interface and did not confirm a public SOPPA list; this repeatable decision is in `bench/soppa/manual-review.json`.

The seeded hand-check was done by Codex, an AI assistant and not a person. It used seeds `20261203` (automated found results) and `20261202` (automated not-found results); IDs are in `bench/soppa/handcheck-sample.json`, with observations in `bench/soppa/handcheck.json`. The original scan produced only eight found results, so all eight were checked: six held, one was not confirmed as a public list (a false found), and one source page could not be opened. Of 10 sampled “not found where I looked” results, seven held on the checked pages and three were unverified; none of those 10 were found to be false negatives. Separate manual follow-up corrected six false negatives in the 100-district scan; their evidence is recorded in `bench/soppa/manual-review.json` and `bench/soppa/handcheck.json`. The hand-check did not meet the requested 10-found sample because the automated scan returned only eight positives.

Across the 12 complete district-specific lists, the most frequent exact product names were Blooket, Clever, Code.org, and Edpuzzle (7 lists each); Canva for Education, IXL and Quia, Nearpod, Newsela, Padlet, Remind, Screencastify, Skyward, and Wayground (formerly Quizizz) (6 each); then ClassDojo, Desmos, EverFi, Kahoot!, Khan Academy, Socrative, and SplashLearn (5 each). Counts are simple appearances in the readable lists, not market share or a count of agreements. Some list rows include descriptions; those descriptions were excluded from product-name matching.

## Limits

A bounded crawl can miss a page hidden from menus and sitemaps, a site-wide link beyond the page limit, blocked pages, inaccessible files, scanned PDFs, or content hosted on another domain. Six lists that Codex confirmed later were missed by the crawler, and 23 sampled district sites could not be read. Browser access also failed for some hand-check pages. The sample is not a statewide census. The snapshot does not establish whether a page is complete, current, legally sufficient, or whether every listed vendor has an agreement. The law's office-inspection alternative is outside this website-only sample. This is a descriptive search, not a legal review or compliance rating.

## Recommendation for planner

Keep this as a draft research report and do not publish district-level labels; clean the older ignored caches, improve coverage, and repeat a seeded hand-check with every selected page accessible before using counts publicly.
