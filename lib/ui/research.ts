// Loads the research release (public-data/research) for the /research page and its download route.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const RESEARCH_DIR = path.join(process.cwd(), "public-data", "research");

export interface ManifestFile {
  file: string;
  kind?: string;
  state?: string;
  format?: string;
  rows?: number;
  bytes: number;
  sha256: string;
}
export interface ManifestState {
  state: string;
  name: string;
  dataDate: string;
  findings: number;
  clear: number;
  possible: number;
  panelRows: number;
  schoolsRead: number;
  /** Headline count: newest edition per handbook title and owner (matches /api/v1/stats). */
  handbooksRead?: number;
  /** Distinct readable handbook files attached to a school (the handbooks.csv denominator). */
  handbookFiles?: number;
}
export interface EarlierZip extends ManifestFile {
  version: string;
  released: string;
}
export interface Manifest {
  name: string;
  version: string;
  released?: string;
  license?: string;
  states: ManifestState[];
  files: ManifestFile[];
  extras: ManifestFile[];
  /** Older release zips still served at their old links. */
  earlier: EarlierZip[];
}

export interface EngineRow {
  rule: string;
  key: string;
  keyKind: "ai" | "person";
  set: string;
  labeled: number;
  decided: number;
  cannotTell: number;
  cannotTellRate: number;
  clearDecided: number;
  clearCorrect: number;
  clearPrecision: number | null;
  clearPrecisionCi: { low: number; high: number } | null;
  clearRecall: number | null;
}
export interface CensusRow {
  set: string;
  rows: number;
  agree: number;
  agreeRate: number;
  kappa: number;
  readerOneCannotTellRate: number;
  readerTwoCannotTellRate: number;
}
export interface HandCheckRow {
  doc: string;
  what: string;
  rows: number;
  real: number;
  notReal: number;
  unclear: number;
  realOfDecided: number | null;
  realOfDecidedCi: { low: number; high: number } | null;
}
export interface Validation {
  engineVsKeys: EngineRow[];
  censusReaders: CensusRow[];
  handChecks: HandCheckRow[];
  traps: { total: number; passed: number; failed: { id: string; why: string }[] };
}

const read = <T,>(name: string): T => JSON.parse(readFileSync(path.join(RESEARCH_DIR, name), "utf8")) as T;

export const loadManifest = (): Manifest => read<Manifest>("MANIFEST.json");
export const loadValidation = (): Validation => read<Validation>("validation.json");

/** Every file the release lists (data files + extras + the older zips still served) plus the manifest and checksum list themselves. */
export function releaseFileNames(): string[] {
  const m = loadManifest();
  return [...m.files, ...m.extras, ...m.earlier].map((f) => f.file).concat(["MANIFEST.json", "SHA256SUMS.txt"]);
}

export function hasFile(name: string): boolean {
  return existsSync(path.join(RESEARCH_DIR, name));
}

const TYPES: Record<string, string> = {
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  cff: "text/plain; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  pdf: "application/pdf",
  parquet: "application/vnd.apache.parquet",
  zip: "application/zip",
};
export const contentType = (name: string): string => TYPES[name.split(".").pop() ?? ""] ?? "application/octet-stream";

/** The download name: always starts with "by-the-book-", never twice. */
export const downloadName = (name: string): string => (name.startsWith("by-the-book-") ? name : `by-the-book-${name}`);

/** The all-state research tables (handbooks, findings, laws) and the zip, as listed in the manifest. */
export function combinedFiles(m: Manifest): ManifestFile[] {
  return m.files.filter((f) => f.state === "ALL");
}
