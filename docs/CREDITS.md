# Credits — By the Book

GenHacks asks every project to list each open-source library, API, template and AI tool it uses.
Every lane adds to this list in the same commit that adds the tool. Versions are the ones in package-lock.json.

## App and site
| What | Version | Used for | License |
|---|---|---|---|
| [Next.js](https://nextjs.org) (create-next-app template) | 16.4.6 | The website framework, and the starter template the app began from | MIT |
| [React](https://react.dev) | 19.3.0 | UI | MIT |
| [React DOM](https://react.dev) | 19.3.0 | Renders the React app in the browser | MIT |
| [TypeScript](https://www.typescriptlang.org) | 5.9.3 | One language for the site, the engine and the pipeline | Apache-2.0 |
| [Tailwind CSS](https://tailwindcss.com) | 4.3.3 | Styling | MIT |
| [@tailwindcss/turbopack](https://www.npmjs.com/package/@tailwindcss/turbopack) | 4.3.3 | Connects Tailwind CSS to the Next.js Turbopack build | MIT |
| [shadcn/ui](https://ui.shadcn.com) (CLI + "base-nova" preset) | 4.23.0 | Component setup and theme variables | MIT |
| [Base UI](https://base-ui.com) | 1.9.0 | Accessible building blocks under shadcn/ui | MIT |
| [lucide-react](https://lucide.dev) | 1.80.0 | Icons (installed by shadcn/ui) | ISC |
| [class-variance-authority](https://cva.style) | 0.7.1 | Component variants (installed by shadcn/ui) | Apache-2.0 |
| [cn](https://www.npmjs.com/package/cn) | 0.5.2 | Class-name helper (installed by shadcn/ui) | see package |
| [tw-animate-css](https://github.com/Wombosvideo/tw-animate-css) | 1.4.0 | Animation utilities (installed by shadcn/ui) | MIT |
| [Zod](https://zod.dev) | 4.6.7 | The data contracts in lib/schema | MIT |
| [@modelcontextprotocol/server](https://github.com/modelcontextprotocol/typescript-sdk) | 2.4.0 | Read-only Streamable HTTP MCP endpoint and tool registration | Apache-2.0 |
| [@modelcontextprotocol/core](https://github.com/modelcontextprotocol/typescript-sdk) | 2.4.0 | Protocol types used by the MCP server and client packages | Apache-2.0 |
| [MiniSearch](https://lucaong.github.io/minisearch/) | 7.2.0 | School search in the browser, no server | MIT |
| [server-only](https://www.npmjs.com/package/server-only) | 0.0.1 | Keeps file-reading code out of the browser bundle | MIT |
| [Archivo](https://fonts.google.com/specimen/Archivo) (Omnibus-Type, via Google Fonts) | — | Interface font, headlines and numbers (replaced Atkinson Hyperlegible Next in design pass 1, Nov 26) | SIL OFL 1.1 |
| [Literata](https://fonts.google.com/specimen/Literata) (TypeTogether, via Google Fonts) | — | Font for words quoted from a real document (handbook sentences, law text) | SIL OFL 1.1 |
| [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible) (via Google Fonts) | — | Font used by the pipeline's local review page (`pipeline/live/page.html`) | SIL OFL 1.1 |
| [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) (via Google Fonts) | — | Font used by the pipeline's local review page (`pipeline/live/page.html`) | SIL OFL 1.1 |
| [Fontsource](https://fontsource.org) static .woff files of Archivo (600, 800) and Literata (400), saved in app/_og/fonts | — | Fonts for the generated share images (Open Graph), design pass 2, Nov 26 | SIL OFL 1.1 (the fonts) |
| [Fontsource](https://fontsource.org) static .woff file of Archivo 400, saved in extension/fonts | — | Body text in the Chrome extension popup (with the Archivo 600/800 and Literata files above), Dec 20 | SIL OFL 1.1 (the font) |
| `next/og` ImageResponse (Vercel OG / Satori, bundled with Next.js) | — | Draws the share images for the home and school pages from the data | MIT / MPL-2.0 |
| [us-atlas](https://github.com/topojson/us-atlas) (Mike Bostock) | 3.0.1 | The Census county and state shapes as TopoJSON (used once to make lib/ui/geo/ca-counties.json, il-counties.json, us-covered.json and public/us-states.svg) | ISC |
| [topojson-client](https://github.com/topojson/topojson-client) | 3.1.0 | Turns that TopoJSON into county outlines (one-time script) | ISC |
| [d3-geo](https://github.com/d3/d3-geo) | 3.1.2 | Map projection (conic equal-area) for the county outlines (one-time script) | ISC |
| [GSAP](https://gsap.com) with ScrollTrigger, SplitText and CustomEase | 3.15.1 | Home page motion: word reveals, the opening statement and the pinned "How I check a handbook" scene | GSAP Standard "no charge" license (gsap.com/standard-license) |
| [Lenis](https://lenis.darkroom.engineering) | 1.3.32 | Smooth scrolling on the home page only | MIT |
| [three.js](https://threejs.org) | 0.187.0 | An earlier 3D handbook page; the code is kept, but the site does not show it | MIT |
| [@react-three/fiber](https://r3f.docs.pmnd.rs) | 9.8.2 | Renders that 3D page from React (not shown on the site) | MIT |
| [@react-three/drei](https://drei.docs.pmnd.rs) | 10.7.9 | The soft shadow under that 3D page (not shown on the site) | MIT |
| [@types/three](https://www.npmjs.com/package/@types/three) | 0.187.0 | TypeScript types for three.js | MIT |

## Pipeline
| What | Version | Used for | License |
|---|---|---|---|
| [unpdf](https://github.com/unjs/unpdf) (wraps Mozilla [pdf.js](https://mozilla.github.io/pdf.js/)) | 2.2.2 | Turns handbook PDFs into text, page by page | MIT |
| [z3-solver](https://github.com/Z3Prover/z3) (Microsoft Research Z3, WebAssembly build) | 4.15.4 | Second, independent checker for the logic check (engine/logic): the same rules run through a real SMT solver and must agree with the plain TypeScript checker | MIT |
| [PyMuPDF](https://pymupdf.readthedocs.io/) (`pymupdf`, optional local fallback) | 1.28.2 on the crawl workstation | Second PDF text extraction attempt when unpdf cannot read a PDF; runs locally and sends no document to a service | AGPL-3.0 or Artifex Commercial License |
| [mammoth](https://github.com/mwilliamson/mammoth.js) | 1.13.0 | Turns .docx handbooks into text | BSD-2-Clause |
| [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript) (`@anthropic-ai/sdk`) | 1.14.0 | Calls the Claude model that reads shortlisted handbook passages (engine reader) | Apache-2.0 |

Pipeline notes (claude-b lane, Nov 25, 2026):
- Data: the California Department of Education "Public Schools and Districts" tab-delimited file
  (https://www.cde.ca.gov/ds/si/ds/pubschls.asp), downloaded Nov 25, 2026. Phone, fax and administrator-name
  columns are dropped on read.
- Everything else in `pipeline/` is our own code with no extra libraries: the robots.txt reader, the polite
  crawler (1 request per second per site, 10-second timeout, on-disk cache), link and sitemap reading,
  handbook scoring, school-year detection and the web-page text extractor. Node.js's built-in `fetch` does the requests.
- Google Docs are read through their public "export as PDF" link (allowed by docs.google.com's robots.txt).

## Testing and tools
| What | Version | Used for | License |
|---|---|---|---|
| [Vitest](https://vitest.dev) | 5.1.2 | Unit tests | MIT |
| [@modelcontextprotocol/client](https://github.com/modelcontextprotocol/typescript-sdk) | 2.4.0 | In-memory MCP client used to exercise every published tool in tests | Apache-2.0 |
| [esbuild](https://esbuild.github.io) (already installed with tsx and Vitest, no new package) | 0.28.2 | Bundles the Chrome extension popup (extension/build.mjs), Dec 20 | MIT |
| Chrome extension APIs, Manifest V3 (Google) | — | The extension's popup and its activeTab permission (extension/manifest.json), Dec 20 | — |
| [tsx](https://tsx.hirok.io) | 4.23.15 | Runs TypeScript scripts (pipeline and engine) | MIT |
| [ESLint](https://eslint.org) + eslint-config-next | 9.39.5 / 16.4.6 | Linting | MIT |
| TypeScript type packages (`@types/node`, `@types/react`, `@types/react-dom`, `@types/d3-geo`, `@types/topojson-client`, `@types/topojson-specification`) | 24.19.4, 19.3.3, 19.3.0, 3.1.1, 3.1.5, 1.0.5 | Type checking for Node.js, React, D3 geo and TopoJSON | MIT |
| [Playwright for Python](https://playwright.dev/python/) | 1.65.2 | Screenshots and keyboard smoke test (run locally, not in the repo) | Apache-2.0 |
| [Playwright Test](https://playwright.dev) | 1.65.1 | Browser checks: search speed with 10,000 made-up schools, keyboard path, screenshots | Apache-2.0 |
| [axe-core](https://github.com/dequelabs/axe-core) + [@axe-core/playwright](https://github.com/dequelabs/axe-core-npm) (Deque) | 4.14.1 | Accessibility check on the main pages | MPL-2.0 |
| [DuckDB CLI](https://duckdb.org) (not an npm package; run at build time only) | v2.0.1 | Writes the Parquet copies of the research tables (`research/dataset/build-tables.ts`), Dec 21 | MIT |
| [Python](https://www.python.org) + [pandas](https://pandas.pydata.org) (not in the app) | 3.14.4 / 3.1.2 | Runs the starter notebook for researchers (`notebooks/starter.ipynb`) and its test, Dec 23 | PSF-2.0 / BSD-3-Clause |
| [Jupyter nbconvert](https://nbconvert.readthedocs.io) (not in the repo) | 7.18.0 | Saved the outputs inside the starter notebook, Dec 23 | BSD-3-Clause |
| [R](https://www.r-project.org) (base R only, not in the app) | 4.6.2 | Runs the starter script for researchers (`scripts/starter.R`), Dec 23 | GPL-2.0 or GPL-3.0 |
| Info-ZIP `zip` (macOS built-in) | 3.0 | Packs the research release zip (`by-the-book-data-*.zip`), Dec 21 | Info-ZIP license |

## Hosting and services
| What | Used for |
|---|---|
| [Vercel](https://vercel.com) | Hosting and preview links |
| [GitHub](https://github.com) | Code hosting |
| [Upstash Redis](https://upstash.com) via the Vercel Marketplace | Daily limits for `/check` and the "report a mistake" box |
| [Internet Archive Wayback Machine](https://web.archive.org) (CDX API, [docs](https://github.com/internetarchive/wayback/tree/master/wayback-cdx-server)) | Saved copies of handbook pages, shown as the "saved over the years" timeline with a link to each copy (docs/ARCHIVE.md) |

## Data and law sources

| What | Used for |
|---|---|
| [California Department of Education public school directory](https://www.cde.ca.gov/ds/si/ds/pubschls.asp) | Source for the real school names, CDS codes, grades and websites in `public-data/live/`; downloaded Nov 25, 2026. The pipeline drops the phone, fax and administrator-name columns. Its `NCESDist` and `NCESSchool` columns give the NCES ids in the research tables (`research/dataset/ca-nces.json`, made by `research/dataset/ca-nces.ts`, Dec 21). |
| [California Department of Education suspension data](https://www.cde.ca.gov/ds/ad/filessd.asp) | Source for the defiance-only suspension counts beside handbook findings in `public-data/live/practice/defiance.json` `public-data/live/suspension/ca.json` and `public-data/live/suspension/ca-disability.json` (the "students with disabilities" rows of the same file; school pages, /method); raw files and hashes are documented in `docs/PRACTICE.md`. |
| [Illinois State Board of Education Report Card data](https://www.isbe.net/Pages/Illinois-State-Report-Card-Data.aspx), [Minnesota Department of Education DIRS reports](https://www.lrl.mn.gov/docs/2026/mandated/261038.pdf), [Oklahoma State Department of Education](https://oklaschools.com) | Read for the "written vs. real" check beyond California (Dec 17, 2026). Research only: no data from them is published or shown on the site. Findings and why: `docs/WRITTEN-VS-REAL-STATES.md`. |
| Public school handbooks | The public handbook links and the short, cited passages in `public-data/live/results/`. Each result links to the school's source file. The app does not publish a whole handbook. |
| [U.S. Census Bureau cartographic boundary files](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html) | County outlines used by the California and Illinois maps, and the state outlines on the home page US map; 2017 files at 1:10,000,000 scale. |
| [California Education Code § 49056](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49056.&lawCode=EDC) (official text) | The active recess rule. The official text and source details are saved in `engine/laws/edc-49056.md`. |
| [California Education Code §§ 49005–49005.8](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=49005.8&lawCode=EDC) (official text; read Dec 5, 2026) | Restraint and seclusion. A draft rule, still being tested, so the site doesn't show what it finds yet. Text saved in `engine/laws/edc-49005.md`; § 56521.1 and § 48915.5 saved too. |
| [Illinois School Code § 27-715](https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm) (official text; read Nov 26, 2026) | Illinois play-time rule. Formerly § 27-6.3; renumbered by P.A. 104-391. |
| [Illinois State Board of Education Directory of Educational Entities](https://www.isbe.net/Pages/Data-Analysis-Directories.aspx) ([download](https://www.isbe.net/_layouts/Download.aspx?SourceUrl=/Documents/dir_ed_entities.xls)) | Illinois public school and district records. File downloaded Nov 26, 2026; its `LastUpdated` field was Nov 25, 2026. The NCES ID is retained for a possible join to NCES Common Core of Data geography; NCES was not used as the Illinois school list. |
| [NCES EDGE Public School Locations 2024–25](https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_GEOCODE_PUBLICSCH_2425/MapServer/0) | Coordinates joined by NCES ID to place Illinois schools in legislative districts; retrieved Dec 1, 2026. |
| [NCES Common Core of Data LEA directory + LEA membership 2024–25](https://nces.ed.gov/ccd/files.asp) and [NCES EDGE public LEA geocodes 2024–25](https://nces.ed.gov/programs/edge/Geographic/SchoolLocations) | District enrollment, number of schools, agency type and locale (city/suburb/town/rural) in `data/derived/district-demographics.csv` (served at /data/district-demographics.csv), joined on the NCES LEA id by `pipeline/demographics/build.ts`; downloaded Dec 23, 2026. Codebook: `docs/data/district-demographics-codebook.md`. |
| [U.S. Census Bureau TIGER/Line 2026 State Legislative District files](https://www.census.gov/geographies/mapping-files/2026/geo/tiger-line-file.html) ([Illinois House](https://www2.census.gov/geo/tiger/TIGER2026/SLDL/tl_2026_17_sldl.zip); [Illinois Senate](https://www2.census.gov/geo/tiger/TIGER2026/SLDU/tl_2026_17_sldu.zip)) | Illinois House and Senate district boundary polygons for the school-location assignment; 2026 vintage, retrieved Dec 1, 2026. |
| [U.S. Census Geocoder API](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) | Official coordinate geography lookup used to independently check ten Illinois school points against the TIGER/Line district assignments; retrieved Dec 1, 2026. |
| Made-up sample data | `public-data/sample/` supplies fictional examples for development; it is separate from the real published school records in `public-data/live/`. |

Research dataset licence (Dec 21, 2026): the tables in `public-data/research/` (served at /data) are released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the code stays MIT; quoted handbook text stays the schools'.

## AI tools
| What | Used for |
|---|---|
| Claude Code (Anthropic) | Helped build the codebase across project phases |
| Claude (Anthropic, claude.ai) | Planning, architecture, task prompts, and the planner AI answer key (`Claude Opus 5.5` plus rows re-labeled with `Claude Fable 5.2`; see `public-data/live/bench.json`) |
| Codex (OpenAI) | Code, documentation, code review, and the independent blind AI answer key in `public-data/live/bench.json` |

### Engine reader
| What | Model / price | Used for |
|---|---|---|
| [Anthropic Claude Haiku](https://www.anthropic.com/claude/haiku) | `claude-haiku-5-5` · $0.10 / million input tokens and $0.50 / million output tokens for prompts up to 100K tokens (checked Nov 25, 2026) | Classifies only shortlisted handbook passages into the Reading form; the validator and decision code determine whether a finding is clear, possible or dropped |

### Law compiler (drafts only; never published)
| What | Model / price | Used for |
|---|---|---|
| [Anthropic Claude Haiku](https://www.anthropic.com/claude/haiku) | `claude-haiku-5-5` · $0.10 / $0.50 per million input / output tokens | Drafts a law's rule in the logic format from the saved official text, twice, with two differently worded instructions (engine/compiler); code checks every line |
| [Anthropic Claude Sonnet](https://www.anthropic.com/claude/sonnet) | `claude-sonnet-5-5` · $2 / $10 per million input / output tokens (checked Nov 29, 2026 on platform.claude.com/docs/en/about-claude/pricing) | One second-model compilation of Education Code 49056, compared with the Haiku drafts by Z3; reader two for the DRAFT special-ed label set (bench/special-ed, one call, $0.0472) |

### Round 3 whole-handbook test (job 081b, Dec 23, 2026; data/bench/whole-handbook-v2, $5.87 in all)
| What | Model / price | Used for |
|---|---|---|
| [Anthropic Claude Haiku](https://www.anthropic.com/claude/haiku) | `claude-haiku-5-5` · $0.10 / $0.50 per million input / output tokens | "Plain AI": read each of 100 whole handbooks with the exact law text (round 2 prompt) |
| [Anthropic Claude Sonnet](https://www.anthropic.com/claude/sonnet) | `claude-sonnet-5-5` · $2 / $10 per million input / output tokens | Answer key A: marked every recess sentence on the candidate pages, blind to which system flagged what |
| [Anthropic Claude Opus](https://www.anthropic.com/claude/opus) | `claude-opus-5-5` · $4 / $20 per million input / output tokens | Answer key B: the same job with a differently worded prompt, blind |

The current published data is in `public-data/live/`; unlike `public-data/sample/`, it contains real school records and handbook links. See [`docs/SOURCES.md`](SOURCES.md) for additional laws, source notes and example handbooks.
