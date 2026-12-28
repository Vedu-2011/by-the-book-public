// The 51-row recess law list (50 states + DC) in the research release: its file name, columns and codebook text.
// Pure data, safe anywhere. The source is data/laws/recess-withholding-states.csv; build.ts copies it byte for byte.
import type { ColumnDoc } from "./codebook";

export const STATE_LAW_FILE = "recess-withholding-states.csv";

export const STATE_LAW_COLUMNS = [
  "state", "citation", "official_url", "exact_text", "effective_date", "grades", "exceptions", "type", "notes",
  "school_directory", "checked_date",
] as const;

export const STATE_LAW_TYPES = ["BAN", "LIMIT", "UNCLEAR", "POLICY_ONLY", "NONE"] as const;
export type StateLawType = (typeof STATE_LAW_TYPES)[number];

/** Same words as the note on /data (messages: data.aiNoteList + data.aiNoteLink); a test keeps them equal. */
export const STATE_LAW_NOTE = "An AI (Claude) sorted this list and re-checked it on December 28, 2026, but it can be wrong: two states' official pages could not be opened, and some state rules were read on public copies or not read at all. Check the official link in each row before you rely on it. Found a mistake? Open an issue on the public GitHub repository.";

const NEVER = "Never empty.";

/** Column docs for this one file. Some names (state, type, grades) mean something different here than in laws.csv. */
export const STATE_LAW_DOCS: Record<(typeof STATE_LAW_COLUMNS)[number], ColumnDoc> = {
  state: { type: "string", meaning: "State, or DC (two-letter code). One row each.", allowed: "51 codes: the 50 states and `DC`.", missing: NEVER },
  citation: { type: "string", meaning: "The statute, rule or state policy the row is based on, as cited by its official source.", allowed: "Text.", missing: "Empty when we found no state rule about recess." },
  official_url: { type: "string", meaning: "The official page we read (legislature, state board or state agency). For states with no rule, the page we checked.", allowed: "`https://` URL.", missing: NEVER },
  exact_text: { type: "string", meaning: "The sentence about taking recess or physical activity away, copied from the official page.", allowed: "Text.", missing: "Empty when the source has no such sentence." },
  effective_date: { type: "string", meaning: "When the rule took effect, as the source gives it: a day, a year or a school year, sometimes with the bill.", allowed: "Free text, e.g. `2024-25 school year`.", missing: "Empty when the source does not say or there is no rule." },
  grades: { type: "string", meaning: "Grades the rule covers, in the source's own words.", allowed: "For example `K-5`, `elementary`.", missing: "Empty when the source does not say or there is no rule." },
  exceptions: { type: "string", meaning: "Cases where the rule lets a school keep a student in, separated by `;`.", allowed: "Text.", missing: "Empty when the source lists none." },
  type: { type: "string", meaning: "What kind of rule it is. BAN = recess (or physical activity) may not be taken away as punishment, with any listed exceptions. LIMIT = allowed only within limits, or schools must discourage it (Washington, Rhode Island). UNCLEAR = we could not settle it from official text. POLICY_ONLY = the state requires recess or a district recess or activity policy, but does not limit taking recess away. NONE = no state rule found.", allowed: "`BAN`, `LIMIT`, `UNCLEAR`, `POLICY_ONLY`, `NONE`.", missing: NEVER },
  notes: { type: "string", meaning: "Plain-words notes: scope, how binding the source is, and anything we could not check.", allowed: "Text.", missing: "Empty when there is nothing to add." },
  school_directory: { type: "string", meaning: "The state's official school list we would use to find handbooks, with its link.", allowed: "Text with a URL.", missing: "Empty when we have not looked for one." },
  checked_date: { type: "date", meaning: "Day we last checked the row against the official source.", allowed: "`YYYY-MM-DD`.", missing: NEVER },
};
