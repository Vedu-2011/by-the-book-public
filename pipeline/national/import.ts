// Builds the national school-district frame from official NCES files. ZIP contents are read in memory;
// source downloads are never written to disk.
import { createHash } from "node:crypto";
import { createInflateRaw, inflateRawSync } from "node:zlib";
import { Readable } from "node:stream";
import { createInterface } from "node:readline";
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { censusRegionOrNull, type District, type LocaleGroup } from "./draw";

const SOURCES = {
  directory: "https://nces.ed.gov/ccd/data/zip/ccd_lea_029_2526_w_0a_050626.zip",
  membership: "https://nces.ed.gov/ccd/Data/zip/ccd_lea_052_2425_l_1a_073025.zip",
  locale: "https://nces.ed.gov/programs/edge/data/EDGE_GEOCODE_PUBLICLEA_2425.zip",
} as const;

export type CsvRow = Record<string, string>;
function parseDelimitedRow(input: string, delimiter = ","): string[] {
  const row: string[] = [];
  let field = "", quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") break;
    else field += ch;
  }
  row.push(field);
  return row;
}

export function parseDelimited(text: string, delimiter = ","): CsvRow[] {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line !== "").map((line) => parseDelimitedRow(line, delimiter));
  const header = rows.shift() ?? [];
  return rows.map((cells) => Object.fromEntries(header.map((key, i) => [key.trim(), (cells[i] ?? "").trim()])));
}

/** NCES EDGE's pipe-delimited public LEA text file has no header row. */
export function parseLocaleRows(text: string): CsvRow[] {
  return text.split(/\r?\n/).filter(Boolean).map((line) => {
    const fields = parseDelimitedRow(line, "|");
    if (fields.length < 22 || !fields[0] || !fields[21]) throw new Error("NCES EDGE LEA row is missing LEAID or LOCALE");
    return { LEAID: fields[0], LOCALE: fields[21] };
  });
}

function zipEntry(buffer: Buffer, nameHint: string): { raw: Buffer; method: number; name: string } {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("NCES file is not a readable ZIP archive");
  const entries = buffer.readUInt16LE(eocd + 10), centralOffset = buffer.readUInt32LE(eocd + 16);
  let cursor = centralOffset;
  for (let i = 0; i < entries; i += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Invalid ZIP directory entry");
    const method = buffer.readUInt16LE(cursor + 10), compressed = buffer.readUInt32LE(cursor + 20);
    const nameLength = buffer.readUInt16LE(cursor + 28), extraLength = buffer.readUInt16LE(cursor + 30), commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");
    const lowerName = name.toLowerCase();
    if (lowerName.includes(nameHint.toLowerCase()) && (lowerName.endsWith(".csv") || lowerName.endsWith(".txt"))) {
      if (buffer.readUInt32LE(localOffset) !== 0x04034b50) throw new Error("Invalid local ZIP file header");
      const localName = buffer.readUInt16LE(localOffset + 26), localExtra = buffer.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localName + localExtra;
      const raw = buffer.subarray(start, start + compressed);
      return { raw, method, name };
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`Delimited file ${nameHint} was not found in the NCES ZIP`);
}

export function zipTable(buffer: Buffer, nameHint: string): { text: string; delimiter: string } {
  const entry = zipEntry(buffer, nameHint);
  const text = entry.method === 0 ? entry.raw.toString("utf8") : entry.method === 8 ? inflateRawSync(entry.raw, { maxOutputLength: 100_000_000 }).toString("utf8") : null;
  if (text === null) throw new Error(`Unsupported ZIP compression method ${entry.method}`);
  return { text, delimiter: entry.name.toLowerCase().endsWith(".txt") ? "|" : "," };
}

/** Stream a large NCES table row by row so decompressed membership data never fills RAM or disk. */
export async function* zipRows(buffer: Buffer, nameHint: string): AsyncGenerator<CsvRow> {
  const entry = zipEntry(buffer, nameHint);
  const input = entry.method === 8 ? Readable.from([entry.raw]).pipe(createInflateRaw()) : Readable.from([entry.raw]);
  if (![0, 8].includes(entry.method)) throw new Error(`Unsupported ZIP compression method ${entry.method}`);
  const delimiter = entry.name.toLowerCase().endsWith(".txt") ? "\t" : ",";
  const lines = createInterface({ input, crlfDelay: Infinity });
  let header: string[] | null = null;
  for await (const line of lines) {
    if (!header) { header = parseDelimitedRow(line.replace(/^\uFEFF/, ""), delimiter).map((key) => key.trim()); continue; }
    const cells = parseDelimitedRow(line, delimiter);
    if (cells.some((value) => value !== "")) yield Object.fromEntries(header.map((key, i) => [key, (cells[i] ?? "").trim()]));
  }
}

async function readSource(url: string, zipped: boolean, hint = "", parseRows = parseDelimited): Promise<{ rows: CsvRow[]; bytes: number; sha256: string; retrievedAt: string }> {
  const source = await downloadSource(url);
  const table = zipped ? zipTable(source.buffer, hint) : { text: source.buffer.toString("utf8"), delimiter: "," };
  return { rows: parseRows(table.text, table.delimiter), bytes: source.bytes, sha256: source.sha256, retrievedAt: source.retrievedAt };
}

export async function downloadSource(url: string): Promise<{ buffer: Buffer; bytes: number; sha256: string; retrievedAt: string }> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { "User-Agent": "ByTheBookBot/0.1 (+https://getbythebook.vercel.app/method)", Accept: "*/*" }, signal: AbortSignal.timeout(600_000) });
  } catch (error) {
    throw new Error(`NCES download failed: ${url} (${error instanceof Error ? error.message : String(error)})`);
  }
  if (!response.ok) throw new Error(`NCES download failed (${response.status}): ${url}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  return { buffer, bytes: buffer.length, sha256: createHash("sha256").update(buffer).digest("hex"), retrievedAt: new Date().toISOString() };
}

export async function readMembershipTotals(): Promise<{ enrollment: Map<string, number>; source: Omit<Awaited<ReturnType<typeof downloadSource>>, "buffer"> }> {
  const source = await downloadSource(SOURCES.membership);
  const enrollment = new Map<string, number>();
  const fallbackTotals = new Map<string, number>();
  let readRows = 0;
  for await (const row of zipRows(source.buffer, "ccd_lea_052_2425")) {
    readRows += 1;
    const id = required(row, "LEAID", "NCES LEA membership file");
    const total = membershipTotalFromRow(row);
    if (!total) continue;
    if (total.source === "derived") setUniqueMembershipTotal(enrollment, id, total.value, "derived");
    else setUniqueMembershipTotal(fallbackTotals, id, total.value, "fallback");
  }
  for (const [id, value] of fallbackTotals) if (!enrollment.has(id)) enrollment.set(id, value);
  if (readRows === 0) throw new Error("NCES membership archive contained no rows");
  return { enrollment, source: { bytes: source.bytes, sha256: source.sha256, retrievedAt: source.retrievedAt } };
}

function stateCode(row: CsvRow): string { return (row.ST ?? row.STATE ?? "").toUpperCase(); }
function safeWebsite(raw: string): string | null {
  if (!raw.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.toString().replace(/\/$/, "") : null;
  } catch { return null; }
}
export function localeGroup(raw: string): LocaleGroup | null {
  const value = raw.trim().toLowerCase();
  if (/^(11|12|13|city)/.test(value)) return "city";
  if (/^(21|22|23|suburb)/.test(value)) return "suburb";
  if (/^(31|32|33|town)/.test(value)) return "town";
  if (/^(41|42|43|rural)/.test(value)) return "rural";
  return null;
}
const elementaryFlags = ["G_PK_OFFERED", "G_KG_OFFERED", ...Array.from({ length: 5 }, (_, i) => `G_${i + 1}_OFFERED`)];

function required(row: CsvRow, key: string, source: string): string {
  const value = row[key];
  if (value === undefined) throw new Error(`${source} has no ${key} field; inspect the current NCES layout`);
  return value;
}

export function membershipTotalFromRow(row: CsvRow): { value: number; source: "derived" | "fallback" } | null {
  const indicator = required(row, "TOTAL_INDICATOR", "NCES LEA membership file");
  const rawValue = required(row, "STUDENT_COUNT", "NCES LEA membership file");
  if (indicator !== "Derived - Education Unit Total minus Adult Education Count" && indicator !== "Education Unit Total") return null;
  if (!rawValue.trim()) return null;
  const value = Number(rawValue);
  if (!Number.isFinite(value) || value < 0) return null;
  return { value, source: indicator.startsWith("Derived") ? "derived" : "fallback" };
}

export function setUniqueMembershipTotal(target: Map<string, number>, leaid: string, value: number, source: string): void {
  const existing = target.get(leaid);
  if (existing !== undefined && existing !== value) {
    throw new Error(`Conflicting NCES ${source} enrollment totals for LEA ${leaid}: ${existing} and ${value}`);
  }
  target.set(leaid, value);
}

export async function importFrame(): Promise<{ frame: District[]; stateCounts: Record<string, { districts: number; websites: number }>; sources: Record<string, unknown> }> {
  const [directory, membership, locale] = await Promise.all([
    readSource(SOURCES.directory, true, "ccd_lea_029_2526"),
    readMembershipTotals(),
    readSource(SOURCES.locale, true, "EDGE_GEOCODE_PUBLICLEA_2425", (text) => parseLocaleRows(text)),
  ]);
  const localeRows = new Map(locale.rows.map((row) => [required(row, "LEAID", "EDGE district locale file"), row]));
  const frame: District[] = [];
  const skipped: Record<string, number> = {};
  const skip = (reason: string) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  const stateCounts: Record<string, { districts: number; websites: number }> = {};
  for (const row of directory.rows) {
    const state = stateCode(row), status = row.SY_STATUS_TEXT ?? row.SY_STATUS;
    const type = row.LEA_TYPE_TEXT?.toLowerCase().startsWith("regular public school district") || row.LEA_TYPE === "1";
    const region = censusRegionOrNull(state);
    if (!region) { skip("outside 50 states and DC"); continue; }
    if (!(status === "1" || status?.toLowerCase() === "open")) { skip("not operating"); continue; }
    if (!type) { skip("not regular local school district"); continue; }
    if (!elementaryFlags.some((key) => row[key]?.toLowerCase() === "yes" || row[key] === "1")) { skip("no elementary grades offered"); continue; }
    const leaid = required(row, "LEAID", "NCES LEA directory");
    const geo = localeRows.get(leaid);
    const localeCode = geo?.LOCALE ?? geo?.LOCALE_CODE ?? "";
    const localeValue = localeGroup(localeCode);
    if (!localeValue) { skip("missing locale code"); continue; }
    const stateName = (row.STATENAME ?? state).trim();
    const stratum = `${region}-${localeValue}` as District["stratum"];
    const district: District = {
      leaid,
      name: required(row, "LEA_NAME", "NCES LEA directory"),
      state,
      website: safeWebsite(row.WEBSITE ?? ""),
      locale: localeValue,
      enrollment: membership.enrollment.get(leaid) ?? null,
      stratum,
    };
    frame.push(district);
    stateCounts[stateName] ??= { districts: 0, websites: 0 };
    stateCounts[stateName].districts += 1;
    if (district.website) stateCounts[stateName].websites += 1;
  }
  if (!frame.length) throw new Error(`No districts matched the frame; skipped: ${JSON.stringify(skipped)}`);
  const dir = path.join(dataDir(), "national");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "frame.jsonl"), frame.map((row) => JSON.stringify(row)).join("\n") + "\n");
  const missingEnrollment = frame.filter((row) => row.enrollment === null).length;
  fs.writeFileSync(path.join(dir, "population.json"), JSON.stringify({ frameRows: frame.length, stateCounts, skipped, missingEnrollment }, null, 2) + "\n");
  return {
    frame,
    stateCounts,
    sources: {
      directory: { url: SOURCES.directory, filename: "ccd_lea_029_2526_w_0a_050626.zip", schoolYear: "2025-26 preliminary", bytes: directory.bytes, sha256: directory.sha256, retrievedAt: directory.retrievedAt },
      membership: { url: SOURCES.membership, filename: "ccd_lea_052_2425_l_1a_073025.zip", schoolYear: "2024-25 v1a", bytes: membership.source.bytes, sha256: membership.source.sha256, retrievedAt: membership.source.retrievedAt },
      locale: { url: SOURCES.locale, filename: "EDGE_GEOCODE_PUBLICLEA_2425.zip", schoolYear: "2024-25", bytes: locale.bytes, sha256: locale.sha256, retrievedAt: locale.retrievedAt },
      skipped,
    },
  };
}

if (process.argv[1]?.endsWith("import.ts")) importFrame().then(({ frame, stateCounts, sources }) => {
  fs.writeFileSync(path.join(dataDir(), "national", "source-metadata.json"), JSON.stringify(sources, null, 2) + "\n");
  process.stdout.write(`Frame districts: ${frame.length}\nStates: ${Object.keys(stateCounts).length}\n`);
}).catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
