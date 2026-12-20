// Builds public-data/research/: findings + school×law panel per state (CSV and JSON), MANIFEST.json and SHA256SUMS.txt.
// Run:  npx tsx --conditions=react-server research/dataset/build.ts
// ("react-server" lets the site's loaders, which import "server-only", run in plain Node.) No network, no AI, $0.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadAllResults, loadIndex, loadRules, loadSchools } from "@/lib/ui/data";
import { loadStateIndex, loadStateResults, loadStateSchools } from "@/lib/ui/state-data";
import { onLaws } from "@/lib/ui/laws";
import { OTHER_STATES } from "@/lib/ui/states";
import {
  DATASET_VERSION, FINDING_COLUMNS, PANEL_COLUMNS, findingRows, panelRows, toCsv,
  type StateCode, type StateInput,
} from "./rows";

const OUT = path.join(process.cwd(), "public-data", "research");
const STATE_NAMES: Record<StateCode, string> = { CA: "California", IL: "Illinois", MN: "Minnesota", OK: "Oklahoma" };

interface FileEntry { file: string; kind: "findings" | "panel"; state: StateCode; format: "csv" | "json"; rows: number; bytes: number; sha256: string }

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function load(): { input: StateInput; dataDate: string; generatedAt: string }[] {
  const rules = loadRules();
  const out: { input: StateInput; dataDate: string; generatedAt: string }[] = [];
  const ca = loadIndex();
  if (ca) out.push({ input: { state: "CA", schools: loadSchools(), results: loadAllResults(), rules: onLaws(rules, "CA") }, dataDate: ca.dataDate, generatedAt: ca.generatedAt });
  for (const code of OTHER_STATES) {
    const index = loadStateIndex(code);
    const lawsOn = onLaws(rules, code);
    if (!index || lawsOn.length === 0) continue;
    out.push({ input: { state: code, schools: loadStateSchools(code), results: loadStateResults(code), rules: lawsOn }, dataDate: index.dataDate, generatedAt: index.generatedAt });
  }
  return out;
}

function main(): void {
  mkdirSync(OUT, { recursive: true });
  const files: FileEntry[] = [];
  const states: { state: StateCode; name: string; dataDate: string; generatedAt: string; findings: number; clear: number; possible: number; panelRows: number; schoolsRead: number }[] = [];
  const write = (file: string, text: string, kind: FileEntry["kind"], state: StateCode, format: FileEntry["format"], rows: number) => {
    writeFileSync(path.join(OUT, file), text);
    files.push({ file, kind, state, format, rows, bytes: Buffer.byteLength(text), sha256: sha256(text) });
  };
  for (const { input, dataDate, generatedAt } of load()) {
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
  // Files written by hand or by other scripts (validation, the methods PDF): listed with their hash once they exist.
  const extras: { file: string; bytes: number; sha256: string }[] = [];
  for (const file of ["CODEBOOK.md", "LICENSE.md", "CITATION.cff", "validation.json", "methods.pdf"]) {
    if (!existsSync(path.join(OUT, file))) continue;
    const bytes = readFileSync(path.join(OUT, file));
    extras.push({ file, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  const manifest = { name: "By the Book research dataset", version: DATASET_VERSION, states, files, extras };
  writeFileSync(path.join(OUT, "MANIFEST.json"), `${JSON.stringify(manifest, null, 1)}\n`);
  const sums = [...files, ...extras].map((f) => `${f.sha256}  ${f.file}`);
  writeFileSync(path.join(OUT, "SHA256SUMS.txt"), `${sums.join("\n")}\n`);
  for (const s of states) console.log(`${s.state}: ${s.findings} findings (${s.clear} clear, ${s.possible} possible), ${s.panelRows} panel rows over ${s.schoolsRead} schools`);
}

main();
