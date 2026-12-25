# By the Book: design direction (redesign-ui, Dec 19 2026, lane ui1)

Source: `~/Hackathons/_coord/design/DESIGN-GUIDE.md` section 6 row "By the Book". This file refines that row; it does
not replace it. Before shots: `~/Hackathons/_coord/design/before/by-the-book-{375,1440}.jpg`.

## The artifact
**A page of a school handbook under a red pen, sitting on top of the law book.**
The real page (the evidence picture cut from the school's own PDF) is the biggest thing on the first screen. The
sentence is marked the way a teacher or a lawyer marks a page: a red-pen box and underline, with a margin note in red
that names the code section. The law is set like a page from a bound code book: Caslon text, a bold section mark,
hanging indent, a running head with the citation.

## Palette (CSS variables in `app/globals.css`, each color has one job)
| Token | Hex | Its one job |
|---|---|---|
| `--binding` | `#1c2836` | The dominant color: the law book's cloth binding. The header + hero band and the footer. |
| `--pen` | `#c8211b` | The red pen. Only marks "look here": the flagged sentence, the margin note, the conflict count, the verdict line, focus rings. 5.7:1 on white. |
| `--pen-bright` | `#ff8f80` | The same red pen, but on the dark binding (6.8:1 on `--binding`). Only used inside the dark band. |
| `--pen-tint` / `--pen-wash` | `#fde7e4` / `#fef3f1` | The faint red wash under a marked sentence (always with the red line too, never color alone). |
| `--ink` | `#121821` | Body text and the primary button. |
| `--ink-soft` | `#4a5361` | Secondary text (7.8:1 on white). |
| `--page` | `#ffffff` | Page background: plain office paper, not cream. |
| `--paper` | `#ffffff` | A real document sheet (handbook page). Lifted off the binding with a soft shadow. |
| `--desk` / `--desk-deep` | `#eef0f3` / `#dfe3e9` | The one tint for grouping (table stripes, the statute page, inputs at rest). Cool gray, not cream. |
| `--fixed` / `--fixed-soft` | `#1a6b4f` / `#ddf2e8` | Kept from before: "the school changed this text". Only the fixed status. |
| `--on-binding` | `#cfd6df` | Secondary text on the dark band (10:1). |

Removed: `--chalk`, `--chalk-deep`, `--slip`, `--slip-deep`, `--brick`, `--brick-tint`, `--marker`, `--marker-soft`
(the cream + brick "public record" palette) and the Literata + Archivo fonts.

## Type (next/font/local, Latin files in app/fonts, both assigned in section 6)
- **Libre Caslon Text** (400, 700): words that come from a real document. Handbook quotes, the statute, and the
  wordmark "By the Book" (a law-book title).
- **Public Sans** (variable): everything I write. Headlines at 800 with tight tracking, body at 400, labels at 600.
  Big jumps: hero headline 3.6rem on a laptop vs 1.0625rem body (3.4x).
- `font-variant-numeric: tabular-nums` on every count (`.tnum`).
- The serif is no longer the headline face. That kills the "big serif headline with one colored number" template.

## Signature move: the red-pen margin note
A red box drawn around the sentence on the real page, and a red note beside it that says the code section
("Ed. Code § 49056"), joined by a red bracket. On the typed quote it becomes a red pen underline. The same mark is
used on the home hero, every finding card's quote (via `.marker` / `.sheet`), the check result, and should be used on
gallery cards and in the video.

## Layout moves
- Home first screen = a dark binding band. Left: the headline in white Public Sans 800, the count in red, the
  school search (the one action), one short line of numbers + "How I got this". Right: the real handbook page as a
  white sheet tilted a hair, red-pen marks on it, the statute under it set like a code book page.
- Nav: 4 links + EN/ES (Find a school, Check a handbook, Map, How I check). "Data" moves to the footer only.
- No cards. Rows of laws are a plain table on paper. Sections are split by space and a short red-pen rule.

## What I REMOVE from today's home page (nothing factual is lost; each item moves or is restyled)
1. Cream background (`#faf8f3`) and the brick accent → white paper + the binding band + red pen.
2. Literata serif headline → Public Sans 800 headline; serif only for quoted document text.
3. The yellow-orange highlighter stroke (`.marker` fill + `.marker-draw` animation) → red-pen underline + wash.
4. The fifth nav link "Data" → footer only (it was already in the footer).
5. Three small gray caveat lines under the numbers (data date, "120 counts handbooks... 402", pending test) →
   one short line + "How I got this" link on the hero; the three-counts line moves below the hero, the full
   explanation stays on /method#three-counts.
6. The two big stat tiles with ink rules → one line of numbers in the hero.
7. The "How it works 1 / 2 / 3" numbered step row (a slop tell) → one plain paragraph and the same three links.
8. The 4 px left bars on the quote and the law (`.sheet`/`.slip` inset stripes, a "decorative colored left stripe"
   tell) → a real paper sheet with a shadow, and a statute page with a running head.

## Slop check (DESIGN-GUIDE.md section 5)
Checked on Dec 19, 2026 against the dev server on port 3111.

- [x] **Squint test.** Blurred, the home page is a dark navy band with a white paper page on the right that carries
  red boxes and a red bracket. It reads as "a document someone marked up", not "a cream page with a number".
- [x] **Swap test.** Owed, Wattch or Lights On on this page would not fit: the hero is a real school handbook page
  with the conflicting sentence boxed in red and the Education Code section in the margin. Nothing here is generic.
- [x] **Zero items from section 2.** Grep of the diff since 54aa89d for indigo|violet|purple|Inter|border-gray-200|
  hairline: one hit, a CSS comment that says "No hairlines". Fonts are Public Sans + Libre Caslon Text, neither on
  the ban list. Type scale jumps from 800 headlines to 400 body. One dominant color (binding navy) + one accent (red
  pen). Removed: the 1-2-3 step row on home, the stat tiles, the cream/brick palette, the colored left stripes, the
  highlighter, the caveat wall next to the big number (now one line + "How I got this").
- [x] **Hero shows a real document and one action.** The home hero is the real page 19 of a real handbook, with the
  boxes drawn from the app's own data, and the one action is the school search.
- [x] **Under 25 words of small text on the first screen.** Counted by script (text under 16px in the first viewport,
  outside the document itself): 7 words at 1440 (EN, ES, "See the note it drafts"), 5 at 375.
- [x] **Before/after shots** — see the handoff for paths.
- [ ] **Tests, typecheck, lint, Playwright + axe** — see the gate results in the handoff.

Honest leftovers (not fixed in this pass):
- The home hero is still text left / document right at 1440. I kept it because the document is the real artifact,
  not a white marketing card, and the page sits on a dark band with a tilt and a margin note. On phone it stacks.
- The method page keeps its numbered 1–6 list. It is the real procedure (what the code does, in order), not a
  marketing "how it works" row, so I left the content and only restyled the page head.
- Small uppercase status tags ("1 sentence to look at", "Clear match", "Coming soon") stay on the school page. They
  are statuses next to the thing they describe, not eyebrow labels above sections.
- The share picture (app/_og/card.tsx) still uses the old fonts and cream colors. It is a separate render path.

## Round 2: house style (job 020, Dec 19 2026)

Goal: the warm, huge-type, moving feel from Vedhanth's house style, on top of round 1. Inspiration only: no code, image, video, font or text copied from the reference site.

What changed
- Warm page (#f8f3ed), a soft peach edge glow, and a glass capsule header (logo chip, language, max 4 links).
- Hero: the number and "school handbooks" are huge (up to ~12rem on desktop), tight Public Sans 800; the rest of the sentence is smaller in a warm gray. The number counts up, the words rise out of a mask, a red pen stroke draws under the line. Everything is final by 2.5 s.
- Signature object: a handbook page that curls open and gets a red-pen strike (react-three-fiber). An SVG drawing of the same page is always rendered first and stays as the fallback.
- "How it works" is one pinned section: 4 steps on the left, the REAL first finding (school page, red box, law slip, buttons) on the right, revealed step by step as you scroll.

Decisions (made headless; each can be undone)
- Lenis smooth scroll runs on the home page only. Tool pages (search, school, table) stay native and fast (DESIGN-GUIDE section 7).
- The hero intro animation runs only at 1024px and wider. Phones and reduced motion get the final state at once (better LCP, nothing to wait for).
- The 3D page loads only at 768px+, with WebGL, without reduced motion, after the browser is idle (next/dynamic, ssr:false). It never covers the search. It stops rendering when off screen.
- The pinned scroll only runs at 1024px+ and 700px+ tall. Smaller screens see all steps at once.
- The first finding moved off the first screen into the pinned section. The first screen is now: headline, search, the three counts.
- No horizontal parallax row: the only list on the home page is the laws table, which people scan by column. Moving it sideways would hurt reading.
- No magnetic button: the main action is the search box, not a button.
- Inner pages keep the navy page-head band and the navy footer from round 1.
- The capsule and logo chip are round (rounded-full) because they are containers, not buttons; buttons keep their 6-10px radius.

GSAP license: GSAP is 100% free for all uses, including commercial, since Webflow made it free in 2025, and every plugin (SplitText, ScrollTrigger, CustomEase) ships in the public `gsap` npm package under the GSAP "Standard No Charge" license (gsap.com/pricing, gsap.com/standard-license). It is not MIT; the one limit is you cannot use it to build a tool that competes with Webflow's visual animation builder.
