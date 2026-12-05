# By the Book — current architecture

Snapshot of the `next` branch at `bba54ab4` (Nov 28, 2026). This describes the implementation and published data at that revision. The detailed event plan and legal source notes live in [`SETUP.md`](SETUP.md), [`SOURCES.md`](SOURCES.md), and [`CREDITS.md`](CREDITS.md).

## Product

By the Book searches public school handbooks for short passages that appear to conflict with a saved state rule. A result links to the original handbook and the official rule text. The interface keeps a clear match, a possible match, and no result distinct. It is not a legal decision and does not contact a school.

The current live snapshot covers California and Illinois. California has three active checks: recess restrictions, suspension for willful defiance, and a repealed-law finder that is a separate research panel/data output. Illinois has its active recess check. Connecticut, Minnesota, and Oklahoma rule cards remain drafts; they are not included in the current live headline counts. Other draft cards are research only until their law text, scope, and evidence gates are complete.

The published index dated Nov 26, 2026 reports 7,680 California schools, 1,381 handbooks read, 114 unique handbooks with a clear match, and zero marked fixed. The Illinois index reports 2,537 schools, 414 handbooks read, 42 with a clear match, and zero marked fixed. The combined count is 1,795 handbook files read and 156 with a clear match. California's count deduplicates handbooks appearing under both California laws. A district handbook can be attached to more than one school; these are handbook counts, not student counts. Always use the JSON index files as the source of truth.

## Request and data flow

```mermaid
flowchart LR
  A[State directory] --> B[Find handbook links]
  B --> C[Fetch and fingerprint source]
  C --> D[Extract page text]
  D --> E[Search shortlist]
  E --> F[AI returns structured reading]
  F --> G[Validator checks quote and scope]
  G --> H[Decision: clear, possible, or omitted]
  H --> I[Build small public JSON]
  I --> J[Next.js pages and downloads]
```

- **Directory and discovery:** `pipeline/directory/` loads state school records. `pipeline/find/` looks for school and district handbook links and applies crawling controls.
- **Fetch and text:** `pipeline/fetch/` downloads documents and records metadata. `pipeline/text/` extracts PDF, HTML, and DOCX text page by page. Scanned or failed files are marked rather than guessed at.
- **State pipelines:** `pipeline/states/il/`, `ct/`, `mn/`, and `ok/` contain imports and parsers for the state datasets. These state modules do not mean every state's rule is active. `pipeline/practice/` builds the California practice result from suspension data.
- **Rule cards and laws:** `engine/cards/` stores active and draft JSON rule cards. Official text used by active cards is saved in `engine/laws/` with its source and retrieval date. `engine/deadlaw/` holds the pattern-based repealed/renumbered-law scan, separate from active conflict cards.
- **Engine:** `engine/retrieve/` selects passages; `engine/reader/` calls Claude Haiku for a structured `Reading`; `engine/validate/` verifies exact quote, personal-data, grade/year scope, and context; `engine/decide/` maps evidence to clear, possible, or omitted. `engine/check/` runs the live URL/PDF check route using the same core pipeline.
- **Publishing:** `scripts/build-public-data.ts` writes small validated snapshots under `public-data/live/`; the website reads those files. The separate benchmark publisher writes `public-data/live/baseline.json` from saved test answers. Raw documents, extracted text, crawl logs, and ledgers belong in the ignored `DATA_DIR`, not in Git.
- **Website:** `app/` contains English and Spanish routes, search, school/district/rule pages, map, method, data downloads, `/check`, and the report endpoint. `components/`, `lib/ui/`, and `messages/` contain interface, read-only data access, and translations.

## Core records

The strict Zod contracts live in `lib/schema/index.ts`. Unknown fields are rejected. The main records are:

- **School:** state code, name, district, county, city, grades, charter status, website, and optional map coordinates.
- **Doc:** content fingerprint, school/district scope, source URL, title, school year, fetch date, format, page count, text status, and language.
- **Reading:** AI-proposed verdict, quote, punishment flag, grades, safety-exception flag, and explanation. It is an input to checks, never the published verdict by itself.
- **Finding:** source and law identifiers, quote and page, year, clear/possible level, check results, dates, review/status metadata, and optional notes for uncertainty or rechecks.
- **RuleCard:** jurisdiction, law citation/source, effective and sunset dates, grade scope, passage triggers, overrides, questions, bilingual explanation, and card-specific positive/negative examples.

A district document can serve multiple schools, but published totals count the handbook document once. Public results contain short cited excerpts and metadata, never an entire handbook.

## Validation and uncertainty

A model reading must pass code checks before it can become a finding. Code verifies that the short quote appears in extracted page text, rejects phone/email patterns, checks grade and year scope, and looks for nearby override language. A failed quote or personal-data check is dropped. Missing or uncertain scope/context stays possible or is omitted according to the card. Only clear findings feed the headline count. The site links the underlying source so a person can inspect context.

California's recess and Illinois recess cards have published benchmark gates. California's willful-defiance card also has a benchmark dataset. The baseline comparison in `public-data/live/baseline.json` compares By the Book with word search and plain AI on saved passage sets and whole handbooks; its limits and measured differences are documented in [`BASELINE.md`](BASELINE.md). Baseline answers are saved so the comparison can be republished without another paid model run.

The repealed-law finder uses code patterns over extracted text and does not call the AI reader. Its current snapshot reports 14 California handbooks across 34 schools that mention repealed Education Code § 44807.5; 8 print the old rule itself, across 30 schools. It also records zero Illinois hits for the old § 27-6.3 number in its scanned set. These figures are separate from the active-law headline totals. The California practice snapshot also publishes state and school-level counts of suspensions tied only to disruption, from the California Department of Education; it does not claim those counts prove a school policy caused those events. The current `public-data/live/practice/defiance.json` includes 8,574 statewide incidents for 2025–26 and 21,465 for 2021–22, as provided by the source data and definition.

## Storage, limits, and privacy

The application repository stores code, small public JSON, and documentation. The shared `DATA_DIR` stores raw files, extracted text, candidate lists, documents ledger, results ledger, and AI spend ledger outside Git. `.gitignore` excludes `/data/` and `.env*`; credentials belong only in local environment settings or the hosting provider. Tests replay saved responses and do not call paid APIs.

The reader's total project budget is $20, guarded by `AI_BUDGET_USD` and a ledger. `/check` reads no more than 80 pages and uses Upstash limits for each visitor and for the daily total. Crawling observes robots instructions, rate limits requests per host, caches responses, and avoids authentication or form submission. The app never asks for student or staff names, emails, or phone numbers and does not send messages to schools.

## Run and verify

```sh
npm ci
npm run dev
```

The default app port is 3010. CI runs typecheck, lint, and unit tests on every push and pull request. For the full local gate, run:

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

For policy and source details, see [`SETUP.md`](SETUP.md), [`SOURCES.md`](SOURCES.md), [`COVERAGE.md`](COVERAGE.md), [`DEADLAW.md`](DEADLAW.md), and [`BASELINE.md`](BASELINE.md).
