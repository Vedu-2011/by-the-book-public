# Design plan — By the Book (step 1 of prompts/design-polish-claude-b.md)

Before screenshots: `before/` (production, Dec 3, 1440 and 390 px). `/ca` returns 404 on production, so the California
page used is `/map`. School page: Charles F. Brown Elementary (`/school/09619296005599`). Measured with a script in the
browser; the counts below are from the home page at 1440 unless a page is named.

## What looks vibecoded today
- **Boxes everywhere:** grey-blue page `#eef2f6`, grey-blue boxes `#e0e7ef`, white cards inside them, and 8 drop
  shadows on home. On the school page, a white card floats with a shadow inside a box.
- **Pills:** 30 fully rounded elements on home (buttons, badges, "On/Draft", "Nothing found"). At least 5 corner
  radii per page (home: 8, 16.8, 21.6 px and pills; school page: 3, 8, 12, 20 px and pills).
- **Too many type sizes:** 19 font sizes on home and 17 on the school page. Three families on the school page (Archivo,
  Literata, monospace) with no clear job for each.
- **No hierarchy on a finding:** the handbook sentence, the law and the verdict are the same size and weight. The
  school page shows the quote twice (card and "How this was checked") and repeats "This is what the posted handbook
  says, not what the school does."
- **Weak signals:** every button looks the same (dark pill or white pill). The comparison table uses yellow pills for
  our column. "12 of 12 Quotes found word for word" means nothing to a parent. A terminal command shows on a parent
  page (already in a fold; keep it there).
- **Contrast:** my script found no body text under 4.5:1 (helper grey `#475569` on `#eef2f6` is 6.5:1). The white
  footer text flagged at 1.33 is a false positive from my script; confirm with axe in step 2. "not counted yet" and
  table headers are a light weight at small size, so they read as faint even though they pass.

## One direction: a public record, like a good newspaper data page
Plain warm paper, black ink, one red-brown accent that means "look here". Structure comes from type, space and a few
tinted bands, not boxes.

- **Fonts (2):** **Literata** for headlines, page titles and quoted handbook text (the "document" voice). **Archivo**
  for everything else: body, tables, labels, buttons. The command stays only inside the "for people who code" fold
  (system mono there; not a design font).
- **Type scale (px, 1.25 ratio):** 13 label/caption · 16 body · 20 lead/quote · 25 section heading · 31 page title ·
  39 home headline (31 at 390 px). Weights: 400 body, 600 labels, 700 headings. Line height 1.5 body, 1.2 headings.
  Tabular numbers in tables.
- **Colours** (contrast measured on the paper background):

  | Token | Hex | Use | Contrast |
  |---|---|---|---|
  | paper | `#FAF8F3` | page background | — |
  | band | `#F1EEE6` | one tinted band per section that needs grouping | — |
  | ink | `#1C1B19` | text, headings, primary button | 16.2:1 |
  | ink-2 | `#57534E` | helper text, captions, table headers | 7.2:1 (6.6 on band) |
  | accent | `#A33A1A` | the verdict line, the found-quote marker, focus ring | 6.2:1; white on it 6.6:1 |
  | accent-tint | `#FBE3D6` | highlight behind the quoted sentence | ink on it 14.0:1 |
  | ok | keep `#1A6B4F` | only "nothing found" text, no pill | — |

- **Spacing (px, 4-base):** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 72. 72 between page sections, 32 between blocks, 16
  inside a block. Max text width 68 characters; page max 1120 px.
- **Separating sections without boxes:** a section = its heading + 72 px of space above. Where grouping is needed, use
  a full-width `band` background (no radius, no shadow). The quoted sentence gets a 4 px accent bar on its left and
  the accent-tint highlight, like a clipping. NO 1 px grey hairlines; table rows separate by spacing and zebra `band`
  rows.
- **Corners and shadows:** one radius, 4 px, on inputs and buttons only. No pills. No drop shadows (the only outline is
  the 2 px accent focus ring).
- **Buttons:** primary = ink fill, paper text, 4 px radius, 600 weight, one per screen ("Check it", "Copy the note").
  Quiet = ink text with an underline and an arrow ("Open the school's file →"). Status labels become plain small caps
  text ("ON", "DRAFT"), not badges.

## What changes on each page
- **Home `/`:** one headline in Literata, one line under it, the search box with the only primary button. One example
  finding laid out as a clipping, in the order the prompt asks: handbook sentence (largest: Literata 25 px on
  accent-tint) → the law (16 px) → the verdict line (accent, 16 px, 600). Keep today's source line as it is: whose
  handbook it is (e.g. the district's, not the school's), page, read date, and links to the handbook and the law.
  The rules table and chatbot table become plain zebra tables (no yellow
  pills). Replace "12 of 12 quotes found word for word" only with a number already on the page, or drop the row.
- **California `/map`, `/mn`:** state headline, then the counts as one sentence with large numbers; the list as a zebra
  table; the map without a card frame.
- **School page:** school name → verdict line (largest) → the handbook sentence (clipping) → the law → one quiet
  button "Open the school's file →". Say "posted handbook, not what the school does" once. "How this was checked"
  stays a calm two-column table on a band; the command stays in its fold. "What you can do" + the note: one band, one
  primary button. "Laws we check": a plain list with status words, no cards.
- **`/how-we-check`, `/judges`:** text pages: Literata headings, 68-character columns, tables on zebra rows, numbers in
  tabular figures. No cards around paragraphs.
- **`/es`:** the same layout; check that the longer Spanish lines don't push buttons onto two lines at 390 px.

Not in this plan: any change to numbers, quotes, law text or what a finding says (the prompt's rule).
