// bench/to-label.csv: read it, change one row's label, write it back in exactly the format
// scripts/sample-for-labels.ts writes and scripts/bench.ts reads (header unquoted, every cell quoted, "" escapes).
export const COLUMNS = ["passageId", "docId", "page", "text", "label", "labeler", "date"] as const;
export const LABELS = ["conflict", "not", "unclear"] as const;
export type Label = (typeof LABELS)[number];

export interface LabelRow {
  passageId: string;
  docId: string;
  page: string;
  text: string;
  label: string;
  labeler: string;
  date: string;
}

function parseCells(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("The label file has an unclosed quote.");
  if (cell.length || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

export function parseLabelCsv(source: string): LabelRow[] {
  const [header, ...rows] = parseCells(source);
  if (header?.join(",") !== COLUMNS.join(",")) throw new Error(`Expected columns: ${COLUMNS.join(",")}`);
  return rows
    .filter((cells) => cells.some((c) => c !== ""))
    .map((cells, i) => {
      if (cells.length !== COLUMNS.length) throw new Error(`Row ${i + 2} has ${cells.length} cells, expected ${COLUMNS.length}.`);
      const [passageId, docId, page, text, label, labeler, date] = cells;
      return { passageId, docId, page, text, label, labeler, date };
    });
}

const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

export function serializeLabelCsv(rows: readonly LabelRow[]): string {
  const lines = [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => quote(r[c])).join(","))];
  return `${lines.join("\n")}\n`;
}

export function isLabel(value: unknown): value is Label {
  return typeof value === "string" && (LABELS as readonly string[]).includes(value);
}

/** A new list with one row labeled (or cleared when label is null). Throws for an unknown passage. */
export function withLabel(
  rows: readonly LabelRow[],
  passageId: string,
  label: Label | null,
  labeler: string,
  date: string,
): LabelRow[] {
  if (!rows.some((r) => r.passageId === passageId)) throw new Error("Unknown passage.");
  return rows.map((r) =>
    r.passageId !== passageId ? r : label ? { ...r, label, labeler, date } : { ...r, label: "", labeler: "", date: "" },
  );
}

/** Where to continue: the first row without a label (rows.length when all are done). */
export function resumeIndex(rows: readonly LabelRow[]): number {
  const i = rows.findIndex((r) => !r.label);
  return i === -1 ? rows.length : i;
}

/** Today in California, as YYYY-MM-DD. */
export function pacificDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}
