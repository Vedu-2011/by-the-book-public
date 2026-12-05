# West Virginia — recess and informal physical activity

**Official sources read:** November 29, 2026.

The official [WVBE policies directory](https://wveis.k12.wv.us/wvboe/policies/) lists current Policy 2520.5 and links its PDF and Word versions. I opened the official policy entry and PDF on November 29, 2026; the PDF endpoint returned an internal error when extracting the text. The official WVDE [Policy 2510 (September 2025)](https://wvde.us/sites/default/files/2025-09/35363%20Policy%202510%203%204%20and%205-v3.pdf) cites Policy 2520.5 and states that recess or informal physical activity must be provided for at least 30 minutes daily for all students, and may not be withheld as discipline or to complete assignments. The WVBE [June 11, 2025 minutes](https://wvde.us/sites/default/files/2025-07/WVBE%20Minutes%206.11.25.pdf) say revised Policy 2520.5 was approved and becomes effective 30 days after final filing. The exact final-filing date and direct current Policy 2520.5 text still need confirmation.

The quoted rule is specific enough to compare with handbook text about withholding recess or informal physical activity for discipline or assignments. The draft card stays unpublished and does not represent a legal conclusion.

## Directory and crawl

The official [WV School Directory](https://wveis.k12.wv.us/school-directory/) links to a downloadable [WV Education Directory CSV](https://wveis.k12.wv.us/school-directory/download.php?dl=). Its 906 records include school, district-office, and nonpublic entries. The importer streamed the CSV directly into a safe subset, retaining 650 identified public school records from public-school type codes, 65 district records, and no addresses, ZIP codes, phone numbers, or fax numbers. Of those school records, 508 have a school-site URL. A resumable polite crawl is running in tmux session `genhacks-wv`; no handbook reads or findings exist yet.
