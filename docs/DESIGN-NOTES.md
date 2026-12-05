# Design notes — By the Book (design pass 1, Nov 25–26, 2026, lane claude-b)

Before screenshots: `docs/design-shots/before/` (375 + 1440, every page). After: `docs/design-shots/after/`.
Axe on the old look: 0 serious or critical on every page. The old look was correct and accessible, just forgettable.

## 1. What is wrong today (5 honest problems per page)

### Home
1. The proof is missing. The page says "76 have a rule that appears to conflict" but shows no rule. A judge has to search first to see a single quote.
2. The numbers print as "1387" with no comma, and the UI font draws zero with a slash ("2Ø26"), which reads like code, not a report.
3. The hero has no picture of the subject. Nothing on screen looks like a handbook.
4. "How it works" is three identical grey cards with big numbers 1/2/3: the generic template look.
5. Pasting a handbook link into the search says "No school matches" (Vedhanth's phone test). It should offer to check the link.

### School page (Capri Elementary)
1. The badge says "Clear" with "Every check passed." Read fast, that sounds like the school is fine. It means the opposite.
2. The quote and the law sit in the same grey box, the same weight. The quote doesn't look like a page from the real handbook.
3. Page, year, date read and "from the district handbook" are four grey lines that look the same. The page number, the key proof, isn't strong.
4. The copy-a-note box is as loud as the finding. It pushes "This is not legal advice." to the bottom of a long column.
5. On 375 px the law block is about 2 screens below the quote; you lose the link between "this sentence" and "this law".

### District page (Campbell)
1. 12 school cards with the same black "Appears to conflict" pill: a wall of sameness, nothing to scan.
2. Handbook titles are raw file names ("Microsoft Word - ParentBook_cover_2018-19_final.docx") at full weight.
3. The summary sentence ("12 have handbook text…") is small body text; it should be the headline of the page.
4. No sign of which handbook the finding came from, or the quote itself; you must click a school to see anything.
5. On 1440 the page is one long left column with lots of empty space on the right.

### Rule page (recess-punishment)
1. The law text starts with the saved file's header ("Official source URL… Source note: LegInfo returned HTTP 403…"), printed as if it were law.
2. "500 clear results / 75 possible results" counts schools' findings, not handbooks, and doesn't say so; it doesn't match the home page's 76.
3. The law box is a white card the same as every other card; the law should feel like an official document.
4. The title is big but there's no example of a handbook sentence this law catches.
5. "What you can do" repeats what the school page says and adds little.

### Check a handbook
1. The grey form box with a white input looks like a settings page, not the main tool.
2. The native "Choose File" button doesn't match the site.
3. "What happens to your file" sits as plain body text, though it's the trust promise.
4. No hint of what a result looks like before you run one.
5. On 1440 the right half of the screen is empty.

### Map
1. The legend's pale yellow ("Up to 10%") and the "read, nothing found" green are close in lightness; hard on a projector.
2. The county panel says "Tap or select a county" in a grey box with nothing else; the right column is empty until you click.
3. The headline numbers are a bold sentence, not the same treatment as the home page.
4. The table sits in a fixed-height scroll box that cuts a row in half ("Humboldt").
5. Numbers in the table use the slashed-zero font.

### Method
1. A very long single column (6,700 px at 1440); no way to jump to a section.
2. The coverage table has 11 columns at small size; on a phone it's a sideways-scroll trap.
3. The "Tools we used" grid is 40 identical grey tiles: the heaviest part of the page is the least important.
4. "The accuracy test: Not run yet." is a small pill; it should be one of the most honest, visible parts.
5. The 7-step pipeline list is a plain numbered list with no picture of the flow.

### Data
1. Four identical grey cards with identical "Download" buttons; you can't tell which file you want.
2. "7680" and "575" print without commas.
3. The file size and format aren't shown.
4. "Using this data" (the wording rule for reusers) is the most important note and sits last.
5. On 1440 the page uses about half the width.

### Not found
1. Plain text only; no search box to recover.
2.–5. Same chrome issues as every page: weak header, footer with only one sentence, no active nav state, wordmark is plain text.

## 2. Three directions

### A. "Marked up" (CHOSEN)
- Mood: a parent at the kitchen table with a handbook and a highlighter. Calm, exact, a bit hand-made.
- One rule that carries it: **serif = words from a real document** (handbook quotes, law text); **sans = our words**.
  You can always tell what we said from what the school or the state said.
- Type: Archivo (variable, with a width axis: condensed heavy for the big numbers and headlines, normal width for UI)
  + Literata (handbook and law text). Archivo draws a plain zero and has tabular figures.
- Colors: ink #172338 · ink soft #475569 · chalk #eef2f6 · paper #ffffff · highlighter #ffdd3c ·
  law slip #e1e9f4 · fixed green #1a6b4f.
- Sample screen: the school page as a real handbook page (white, small radius, a page number in the corner, faint
  text bars above and below the one highlighted sentence), with the law printed on a blue "slip" tucked beside it.

### B. "Public record"
- Mood: a state registry or a court docket: sober, very trustworthy, a little cold.
- Type: Public Sans (the U.S. government's typeface) + Source Serif 4.
- Colors: deep teal #0f4c5c · paper #fafafa · slate #334155 · signal amber #b45309 · mint #d1fae5.
- Sample screen: the district page as a docket: each school a row with a status column, a case-number-style ID.
- Why not: it fights the friendly "for parents" voice, and amber-on-white is weak on a projector.

### C. "Recess yard"
- Mood: the playground the law protects: chalkboard green, chalk white, hopscotch numbers.
- Type: Bricolage Grotesque + Literata.
- Colors: chalkboard #24463a · chalk #f4f7f2 · sun #ffcf33 · brick #b4442e · sky #cfe6f5.
- Sample screen: home hero on a chalkboard with the count drawn in chalk, kids' recess clock beside it.
- Why not: only fits the recess law. Law 2 (defiance suspensions) and later laws would look wrong in it.

## 3. The system (direction A)
- Surfaces mean something. **Paper** (white, 6–10 px radius, soft two-layer shadow) = a real document.
  **Law slip** (blue tint) = law text. **Chalk-deep** (tinted grey, 20 px radius, no shadow) = our own panels and forms.
  **Ink** (dark) = the one main action on a screen.
- No borders anywhere. Separation = space, tint, shadow.
- Highlighter is used for exactly two things: the flagged handbook sentence, and the headline counts.
  On load, the hero sentence is "highlighted" once (one stroke, 0.9 s). Off for prefers-reduced-motion.
- Numbers: always with commas (`1,387`), tabular figures in tables.
- Labels are sentence case, never all-caps eyebrows.
- Width: 72 rem frame for layout, 65 ch for reading text.

## 4. What pass 1 changed
- Fonts: Archivo (ours) + Literata (quoted documents). Numbers with commas everywhere (`tCount` now formats {n}).
- Home: big narrow headline counts from index.json, and a real proof card (the hand-checked Capri / Campbell
  sentence, chosen by school code in app/_lib/proof.ts, with page "31 of 85", date read, link, law sentence, "not
  legal advice"). The sentence gets highlighted once on load (off with reduced motion).
- Search: a pasted link or .pdf/.docx name shows "Check this handbook instead" → /check?url=… (filled in).
- School page: the quote on a handbook sheet, the law on a blue slip beside it (the actual law sentence, picked
  by lawExcerpt), "Clear match" instead of "Clear", a one-line summary that separates clear from maybe.
- District: the sentence the schools share, schools with something to read first, handbooks at the bottom.
- Rule: law text without our source note (now behind "Where this copy of the law comes from"), handbook count
  that matches the home page (76), law on a slip.
- Method: contents sidebar, numbered flow, accuracy test in a yellow panel, lighter credits list.
- Data, check, map, not-found: same system. Header with a mark and current-page fill; dark footer with links.

## 5. What I would still improve
1. Map colors: "up to 10%" yellow and "read, nothing found" green are still close (colors live in lib/ui/map.ts,
   not my lane). Suggest a darker green or a pattern for "nothing found".
2. Method coverage table: 8 columns still scroll sideways on a phone; a stacked "card per county" view would be kinder.
3. District page with no clear finding: no shared sentence, so the top is plain. Could show the possible ones as a maybe.
4. Check page results (the streamed list) got the new type but not a full redesign; the progress steps could be a
   handbook sheet "being read".
5. School header on 375 px wraps "Grades K to 5" onto its own line; fine, but a two-line layout would be cleaner.
6. Spanish: every new string is in messages/en.json only.
7. OG image / share card for a school page (the handbook sheet as an image) would help the demo video and links.

## 6. Pass 2 (Nov 26, after the planner looked at the preview)
Before: `docs/design-shots/before-2/`. After: `docs/design-shots/after-2/` (both 375 + 1440, gitignored).
- Proof card: the grey "text bars" are gone (they read as a loading skeleton). The sheet is just its header and the
  highlighted sentence. The back sheet no longer sits at an angle.
- Handbook + law: `ProofPair` puts the page and the law slip side by side on wide screens, stacked on phones, with
  "Compare with the law" and an arrow pointing back at the sentence. No overlap. Used on home, school pages.
  The home proof now has its own full-width row under the headline and search.
- "None of them has removed the rule yet." is gone. A fixed count shows only when the data has a real fixed
  status (home, rule page pill, /method counts).
- /method accuracy test: numbers come from public-data/live/bench.json. Not passed yet → honest "We test on 100
  hidden passages against two independent answer keys; a person labelled the 41 practice passages. The test hasn't
  passed yet…" (100 and 41 read from the file). Passed → the report's own `publicWording` plus a table: per answer
  key, passages scored and "clear matches that were right" (hidden set when that key labelled it).
- Map: "read, nothing found" is now mid blue #7ea6d6 (was pale green, too close to the "up to 10%" yellow).
  Lightness 67 vs 93; still far apart in deuteranopia / protanopia / tritanopia simulations.
- /method coverage: on phones, an "All counties" card plus "See each of the 58 counties" (cards); table on md+.
- District with only "possible" results: the summary says "might conflict … treat it as a maybe" instead of
  "appears to conflict", and the top shows "A sentence that might conflict" with a Possible match badge.
  Handbook list drops exact duplicate links.
- New engine fields, shown only when present: `handbookYear` + `newerVersionUnread` → "From the 2025-26 handbook —
  the newest one we could read."; `alsoOnPage` → "+2 more sentences on this page" (opens to the sentences).
- Share images: /opengraph-image (headline counts + the featured sentence) and /school/<code>/opengraph-image
  (school, "appears to conflict" / "might conflict", the sentence, the law). Text only, no photos.
- /check: the wordless picture is now the real featured sentence and the law line, stacked.
