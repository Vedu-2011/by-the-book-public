// Builds public-data/research/: findings + school×law panel per state (CSV and JSON), the combined tables for /data
// (handbooks.csv, findings.csv, laws.csv + Parquet + a zip), CODEBOOK.md, MANIFEST.json and SHA256SUMS.txt.
// Needs the DuckDB CLI (Parquet) and zip. The version and release day live in rows.ts (DATASET_VERSION, RELEASE_DATE).
// Run:  npx tsx --conditions=react-server research/dataset/build.ts
// ("react-server" lets the site's loaders, which import "server-only", run in plain Node.) No network, no AI, $0.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  DATASET_VERSION, EARLIER_ZIPS, RELEASE_DATE, FINDING_COLUMNS, PANEL_COLUMNS, findingRows, panelRows, parseCsv, toCsv,
  type StateCode,
} from "./rows";
import { ALL_FINDING_COLUMNS, HANDBOOK_COLUMNS, LAW_COLUMNS } from "./tables";
import { codebookMarkdown } from "./codebook";
import { STATE_LAW_SOURCE, writeParquet, writeZip } from "./build-tables";
import { STATE_LAW_FILE } from "./state-laws";
import { CHANGELOG_FILE, changelogMarkdown } from "./changelog";
import { buildTables, load } from "./load";

const OUT = path.join(process.cwd(), "public-data", "research");
const STATE_NAMES: Record<StateCode, string> = { CA: "California", IL: "Illinois", MN: "Minnesota", OK: "Oklahoma" };

interface FileEntry { file: string; kind: "findings" | "panel" | "handbooks" | "laws" | "state-laws"; state: StateCode | "ALL"; format: "csv" | "json" | "parquet" | "zip"; rows: number; bytes: number; sha256: string }

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** CITATION.cff with this build's version and release day (the rest of the file is written by hand). */
function citationCff(text: string): string {
  return text.replace(/^version: .*$/m, `version: ${DATASET_VERSION}`).replace(/^date-released: .*$/m, `date-released: ${RELEASE_DATE}`);
}

function main(): void {
  mkdirSync(OUT, { recursive: true });
  const loaded = load();
  const files: FileEntry[] = [];
  const states: { state: StateCode; name: string; dataDate: string; generatedAt: string; findings: number; clear: number; possible: number; panelRows: number; schoolsRead: number }[] = [];
  const write = (file: string, text: string, kind: FileEntry["kind"], state: FileEntry["state"], format: FileEntry["format"], rows: number) => {
    writeFileSync(path.join(OUT, file), text);
    files.push({ file, kind, state, format, rows, bytes: Buffer.byteLength(text), sha256: sha256(text) });
  };
  for (const { input, dataDate, generatedAt } of loaded) {
    const code = input.state;
    const lower = code.toLowerCase();
    const findings = findingRows(input);
    const panel = panelRows(input);
    const meta = { dataset_version: DATASET_VERSION, state: code, data_date: dataDate, built_from: generatedAt };
    write(`findings-${lower}.csv`, toCsv(FINDING_COLUMNS, findings), "findings", code, "csv", findings.length);
    write(`findings-${lower}.json`, `${JSON.stringify({ ...meta, columns: FINDING_COLUMNS, rows: findings }, null, 1)}\n`, "findings", code, "json", findings.length);
    write(`panel-${lower}.csv`, toCsv(PANEL_COLUMNS, panel), "panel", code, "csv", panel.length);
    write(`panel-${lower}.json`, `${JSON.stringify({ ...meta, columns: PANEL_COLUMNS, rows: panel }, null, 1)}\n`, "panel", code, "json", panel.length);
    states.push({
      state: code, name: STATE_NAMES[code], dataDate, generatedAt,
      findings: findings.length,
      clear: findings.filter((r) => r.level === "clear").length,
      possible: findings.filter((r) => r.level === "possible").length,
      panelRows: panel.length,
      schoolsRead: new Set(panel.map((r) => r.school_id)).size,
    });
  }
  // The combined tables for /data: every state in one file each, plus Parquet copies and one zip.
  const { tableInputs, tables } = buildTables(loaded);
  const binary = (file: string, kind: FileEntry["kind"], format: FileEntry["format"], rows: number) => {
    const bytes = readFileSync(path.join(OUT, file));
    files.push({ file, kind, state: "ALL", format, rows, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  };
  const combined = [
    { file: "handbooks.csv", kind: "handbooks", columns: HANDBOOK_COLUMNS, table: tables.handbooks },
    { file: "findings.csv", kind: "findings", columns: ALL_FINDING_COLUMNS, table: tables.findings },
    { file: "laws.csv", kind: "laws", columns: LAW_COLUMNS, table: tables.laws },
  ] as const;
  for (const c of combined) {
    write(c.file, c.table.text, c.kind, "ALL", "csv", c.table.rows);
    binary(writeParquet(OUT, c.file, c.columns), c.kind, "parquet", c.table.rows);
  }
  // The 51-row recess law list (50 states + DC), copied byte for byte so its SHA-256 matches the source file.
  const stateLaws = readFileSync(STATE_LAW_SOURCE);
  writeFileSync(path.join(OUT, STATE_LAW_FILE), stateLaws);
  const stateLawRows = parseCsv(stateLaws.toString("utf8")).slice(1).filter((r) => r[0]).length;
  binary(STATE_LAW_FILE, "state-laws", "csv", stateLawRows);
  writeFileSync(path.join(OUT, "CODEBOOK.md"), codebookMarkdown(DATASET_VERSION));
  writeFileSync(path.join(OUT, CHANGELOG_FILE), changelogMarkdown());
  writeFileSync(path.join(process.cwd(), "docs", "DATA-CHANGELOG.md"), changelogMarkdown());
  writeFileSync(path.join(OUT, "CITATION.cff"), citationCff(readFileSync(path.join(OUT, "CITATION.cff"), "utf8")));
  const zipName = `by-the-book-data-${DATASET_VERSION}.zip`;
  writeZip(OUT, zipName, [...combined.flatMap((c) => [c.file, c.file.replace(/\.csv$/, ".parquet")]), STATE_LAW_FILE, "CODEBOOK.md", CHANGELOG_FILE, "LICENSE.md", "CITATION.cff"]);
  binary(zipName, "handbooks", "zip", 0);
  // Files written by hand or by other scripts (validation, the methods PDF): listed with their hash once they exist.
  const extras: { file: string; bytes: number; sha256: string }[] = [];
  for (const file of ["CODEBOOK.md", CHANGELOG_FILE, "LICENSE.md", "CITATION.cff", "validation.json", "methods.pdf"]) {
    if (!existsSync(path.join(OUT, file))) continue;
    const bytes = readFileSync(path.join(OUT, file));
    extras.push({ file, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  // Older zips that stay on the site: only hashed and listed, and refused if a byte changed.
  const earlier = EARLIER_ZIPS.map(({ version, released, sha256: pinned }) => {
    const file = `by-the-book-data-${version}.zip`;
    const bytes = readFileSync(path.join(OUT, file));
    const sha = createHash("sha256").update(bytes).digest("hex");
    if (sha !== pinned) throw new Error(`${file} changed: it must stay the released file`);
    return { file, version, released, bytes: bytes.length, sha256: sha };
  });
  const handbookFiles = (code: StateCode) => new Set(tableInputs.filter((t) => t.state === code).flatMap((t) => t.results.flatMap((r) => r.docs.filter((d) => d.textStatus === "ok").map((d) => d.id)))).size;
  const statesOut = states.map((s) => ({ ...s, handbooksRead: loaded.find((l) => l.input.state === s.state)!.handbooksRead, handbookFiles: handbookFiles(s.state) }));
  const manifest = { name: "By the Book research dataset", version: DATASET_VERSION, released: RELEASE_DATE, license: "CC-BY-4.0", states: statesOut, files, extras, earlier };
  writeFileSync(path.join(OUT, "MANIFEST.json"), `${JSON.stringify(manifest, null, 1)}\n`);
  const sums = [...files, ...extras, ...earlier].map((f) => `${f.sha256}  ${f.file}`);
  writeFileSync(path.join(OUT, "SHA256SUMS.txt"), `${sums.join("\n")}\n`);
  console.log(`handbooks.csv ${tables.handbooks.rows} rows · findings.csv ${tables.findings.rows} rows · laws.csv ${tables.laws.rows} rows · ${STATE_LAW_FILE} ${stateLawRows} rows`);
  for (const s of states) console.log(`${s.state}: ${s.findings} findings (${s.clear} clear, ${s.possible} possible), ${s.panelRows} panel rows over ${s.schoolsRead} schools`);
}

main();
