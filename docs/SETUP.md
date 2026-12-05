# SETUP — GenHacks (By the Book)
The planner filled this in on Nov 25, 2026. It WINS over the "Three lanes" section in ~/Hackathons/CLAUDE.md.
_coord/new-lane.sh reads the port lines under "## Ports".

## Lanes
- Lanes used: claude, codex, claude-b
- Lead: claude (works in the hackathon home folder, ~/Hackathons/GenHacks)
- Split by folder (full table in ARCHITECTURE.md → "Who owns which folder"):
  claude = the website · codex = the rule engine and the bench · claude-b = the data pipeline.
- Dec 5–12 (BUILD 4 ALL week): only claude-b keeps working here (long statewide runs). claude and codex move to
  BUILD 4 ALL. From Dec 13 all three lanes are back here.

## Ports
- claude: 3010
- codex: 3011
- claude-b: 3012
- claude-c: 3013
These are 3010-range on purpose, so they never clash with BUILD 4 ALL (3000-range) while both run.
The lead sets `PORT=3010` in the home folder's `.env.local`. Dev servers: claude always; codex and claude-b check with
tests and `npm run build` and need no server. Never more than 2 dev servers at once across ALL hackathons.

## Agent team
- Off until Dec 13.
- From Dec 13, lead only: max 3 Sonnet teammates — (1) Spanish strings in `messages/`, (2) accessibility and
  keyboard pass in `components/`, (3) Playwright tests in `tests/e2e/`. Separate folders, no dev servers, no shared files.

## Stack
- Next.js 16.3 or newer + TypeScript + Tailwind + shadcn/ui, deployed on Vercel from GitHub. One language everywhere:
  the pipeline and the engine are TypeScript too (run with `tsx`), so the site, the tests and `/check` share one engine.
- Zod (the data contracts) · vitest · Playwright + axe · MiniSearch (school search in the browser, no server).
- A maintained JavaScript PDF text library (the pipeline lane picks one and records it in docs/CREDITS.md).
- Anthropic SDK in the pipeline and in server routes only. Reader model = the current small Claude model. Read the
  exact model ID and price from the Anthropic models and pricing pages before the first paid call — don't guess them.
- Upstash Redis through Vercel Marketplace (env prefix KV_): daily caps for `/check` and the "report a mistake" box.
- Raw handbooks and text live in one shared folder on the MacBook: `DATA_DIR=<DATA_DIR>`
  (set in `.env.local`, inherited by every lane, in .gitignore). The repo holds code and small JSON only.

## Plugins / skills / MCPs for this folder
- Turn ON: ECC, Codex plugin (/codex:review), frontend-design, webapp-testing, next-devtools-mcp (all already installed)
- Turn OFF: nothing
- New MCPs or plugins: none.

## Special rules
1. Wording: never "illegal", "violation", "broke the law" about a school. Always "appears to conflict with". A unit
   test scans all UI text for the banned words and fails the build if one appears.
2. Every finding shows: the exact quote, page, link to the school's own file, date read, the law text and its link,
   and the line "This is not legal advice."
3. Names: real school and district names come only from the state's public school file and the handbooks themselves.
   Vedhanth locked this idea on Nov 25, 2026 knowing that. Never type a real school, person or company name by hand
   into code, tests or sample data — samples and tests use made-up names.
4. No people: never store or show student or staff names, emails or phone numbers. The validator rejects a quote
   that contains an email address or a phone number.
5. Short quotes only: publish the flagged sentence plus a little context (60 words at most). Never republish a whole
   handbook. Always link to the original.
6. Crawling manners: obey robots.txt · at most 1 request per second per site · cache everything · never log in,
   never submit a form · skip sites that block us and mark them "couldn't read".
7. Money: no paid API call without the PAID-API LOCK on the BOARD and a budget. Total AI budget for the whole
   project is $20; the engine stops by itself at `AI_BUDGET_USD`. Tests never spend money (recorded answers).
8. Law text is never typed from memory. It is fetched from an official source and saved in `engine/laws/` with its
   link and date. A rule card without saved law text stays OFF.
9. Nothing is sent to schools by the app or by a builder. No emails, no forms. Outreach is Vedhanth's decision.
10. The repo stays PRIVATE until the planner says "make it public" (before submission; GenHacks needs a public link).
11. Vedhanth is busy with Pixel Forge Nov 28 – Dec 8. No task may wait for him. If a step truly needs him, do the
    rest, and list that step in the handoff and in ~/Hackathons/_coord/NEEDS-VEDHANTH.md.
12. Don't submit early. The planner asks him first.

## Merge gate changes
- Two long-lived branches: `main` = the live site judges see. `next` = where finished lane work comes together
  (it has its own Vercel preview URL).
- A lane may merge into `next` by itself after the gate passes:
  typecheck → vitest (engine tests run on recorded AI answers) → bench (once it exists: precision on the frozen set
  may not drop more than 2 points) → next build → webapp-testing smoke on your port + axe (0 serious or critical,
  lanes that touch the site) → /codex:review --base next → MAIN LOCK → merge into `next` → push → check the preview
  → release the lock.
- `next` → `main` happens only when Vedhanth says "merge", after he has tried the preview.
- Phase 0 is the one exception: it is the first commit, so it goes straight to `main`.
