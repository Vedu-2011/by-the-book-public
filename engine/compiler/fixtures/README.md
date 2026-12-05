# Compiler fixtures

## edc-49056-older.md — the older text of Education Code 49056 (kept for the law-change replay)
- Where it came from: `git show origin/main:engine/laws/edc-49056.md`, copied byte for byte on Nov 29, 2026, 12:20 AM PT
  (origin/main = 191424d9f; the file was last changed in 73f066aca, Nov 25, 2026).
- What it is: the text added by SB 291 (Stats. 2023), transcribed from the chaptered bill because leginfo refused
  scripted fetches that day. It says "public school" and "A pupil shall not be denied recess", with no
  "public elementary school" definition and no grade 6 rule.
- Why it is kept: the law audit found it is not the current text. The current official text (amended by Stats. 2024,
  Ch. 38, Sec. 54, SB 153, effective June 29, 2024) is engine/logic/laws/edc-49056.md. Its law words match
  docs/law-audit/official/ca-edc-49056.md word for word (only the header lines differ).
- claude-d replaces engine/laws/edc-49056.md on Nov 29. This copy stays as it is, so the replay
  (`npx tsx scripts/compile.ts replay`) can always be run again.
