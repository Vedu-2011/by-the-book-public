// The "States" table on /data: one row per state from public-data/state-status.csv, joined to the law type in the
// research release's 50-state list. Only "live" means the site checks that state's handbooks.
import { readFileSync } from "node:fs";
import path from "node:path";
import { RESEARCH_DIR } from "@/lib/ui/research";
import { parseCsv } from "@/research/dataset/rows";
import { STATE_LAW_FILE } from "@/research/dataset/state-laws";

export const STATE_STATUSES = ["live", "failed_accuracy", "too_few", "collecting", "law_checked", "blocked", "not_tested"] as const;
export type StateStatus = (typeof STATE_STATUSES)[number];

export const STATE_STATUS_FILE = path.join(RESEARCH_DIR, "..", "state-status.csv");

export interface StateStatusRow {
  state: string;
  name: string;
  /** BAN / LIMIT / UNCLEAR / POLICY_ONLY / NONE from the 50-state list; empty if the state is not in it. */
  lawType: string;
  status: StateStatus;
  note: string;
  noteEs: string;
  source: string;
}

/** Rows of a CSV as objects keyed by the header. */
function csvObjects(text: string): Record<string, string>[] {
  const [head, ...rows] = parseCsv(text).filter((r) => r.some(Boolean));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

function isStatus(value: string): value is StateStatus {
  return (STATE_STATUSES as readonly string[]).includes(value);
}

/** Joins the status file to the law list. Throws on an unknown status so a typo fails the build, not the page. */
export function buildStateStatus(statusCsv: string, lawCsv: string): StateStatusRow[] {
  const lawType = new Map(csvObjects(lawCsv).map((r) => [r.state, r.type]));
  return csvObjects(statusCsv).map((r) => {
    if (!isStatus(r.status)) throw new Error(`state-status.csv: unknown status "${r.status}" for ${r.state}`);
    return {
      state: r.state,
      name: r.name,
      lawType: lawType.get(r.state) ?? "",
      status: r.status,
      note: r.note,
      noteEs: r.note_es,
      source: r.source,
    };
  });
}

export function loadStateStatus(): StateStatusRow[] {
  return buildStateStatus(readFileSync(STATE_STATUS_FILE, "utf8"), readFileSync(path.join(RESEARCH_DIR, STATE_LAW_FILE), "utf8"));
}
