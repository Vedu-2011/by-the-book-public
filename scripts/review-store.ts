import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, renameSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseCsv, type Answer } from "./census-lib";

export type SavedLabel = { id: string; answer: Answer; note: string };
const HEADER = "id,answer,note\n";
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\b\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/;
const ANSWERS: readonly Answer[] = ["conflict", "no conflict", "cannot tell"];

export function labelsPath(): string {
  return join(process.env.PERSON_REVIEW_DIR ?? join(process.cwd(), "bench/person"), "labels-vedhanth.csv");
}

export function loadLabels(file = labelsPath()): Record<string, SavedLabel> {
  if (!existsSync(file)) return {};
  const output: Record<string, SavedLabel> = {};
  for (const row of parseCsv(readFileSync(file, "utf8"))) {
    if (!row.id || !ANSWERS.includes(row.answer as Answer)) throw new Error("The saved answer file has a bad row.");
    output[row.id] = { id: row.id, answer: row.answer as Answer, note: row.note ?? "" };
  }
  return output;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function saveLabel(label: SavedLabel, file = labelsPath()): void {
  if (!/^[a-z0-9-]{3,80}$/.test(label.id)) throw new Error("That card id is not valid.");
  if (!ANSWERS.includes(label.answer)) throw new Error("Choose one of the three answers.");
  if (label.note.length > 240 || /[\r\n]/.test(label.note)) throw new Error("Keep the note to one line of 240 characters.");
  if (EMAIL.test(label.note) || PHONE.test(label.note)) throw new Error("Please remove email addresses or phone numbers from the note.");
  mkdirSync(join(file, ".."), { recursive: true });
  if (!existsSync(file)) writeFileSync(file, HEADER, { flag: "wx", mode: 0o600 });
  else if (statSync(file).size === 0) writeFileSync(file, HEADER, { mode: 0o600 });
  const labels = loadLabels(file);
  labels[label.id] = label;
  const rows = Object.values(labels).sort((a, b) => a.id.localeCompare(b.id));
  const temporary = join(dirname(file), `.${basename(file)}.${process.pid}.tmp`);
  writeFileSync(temporary, HEADER + rows.map((row) => [row.id, row.answer, row.note].map(csvCell).join(",")).join("\n") + "\n", { mode: 0o600 });
  renameSync(temporary, file);
}
