// The /data research tables (handbooks.csv, findings.csv, laws.csv + Parquet + zip): counts match /api/v1/stats,
// no private fields, ids filled where known, CSV quoting is clean, files equal a fresh build, the codebook covers
// every column, and the /data and /data/codebook pages take their numbers from the manifest.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GET as getStats } from "@/app/api/v1/stats/route";
import { GET as getFile } from "@/app/(en)/data/files/[file]/route";
import DataPage from "@/app/(en)/data/page";
import CodebookPage from "@/app/(en)/data/codebook/page";
import { setLang } from "@/lib/ui/i18n";
import { combinedFiles, loadManifest } from "@/lib/ui/research";
import { TABLES, columnDoc } from "@/research/dataset/codebook";
import { STATE_LAW_COLUMNS, STATE_LAW_FILE, STATE_LAW_TYPES } from "@/research/dataset/state-laws";
import { STATE_LAW_SOURCE } from "@/research/dataset/build-tables";
import { ALL_FINDING_COLUMNS, HANDBOOK_COLUMNS, LAW_COLUMNS } from "@/research/dataset/tables";
import { buildTables, load } from "@/research/dataset/load";
import { suggestedCitation } from "@/components/research-dataset";

vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T,>(fn: () => T) => {
    let value: T | undefined;
    let done = false;
    return () => {
      if (!done) {
        value = fn();
        done = true;
      }
      return value as T;
    };
  },
}));

const dir = path.join(process.cwd(), "public-data", "research");
const read = (file: string) => readFileSync(path.join(dir, file), "utf8");
const DUCKDB = [process.env.DUCKDB_BIN, path.join(process.env.HOME ?? "", ".local/bin/duckdb")].find((p) => p && existsSync(p));

/** Strict RFC 4180 reader: throws on a stray quote, so a broken file cannot pass. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') {
        quoted = false;
        if (![",", "\n", undefined].includes(text[i + 1])) throw new Error(`text after a closing quote at ${i}`);
      } else cell += c;
    } else if (c === '"') {
      if (cell !== "") throw new Error(`quote inside an unquoted cell at ${i}`);
      quoted = true;
    } else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (quoted) throw new Error("file ends inside a quoted cell");
  if (cell !== "" || row.length) throw new Error("file does not end with a newline");
  return rows;
}

function table(file: string): { head: string[]; rows: Record<string, string>[] } {
  const [head, ...body] = parseCsv(read(file));
  return { head: head!, rows: body.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ""]))) };
}

async function apiStats(): Promise<{ code: string; clearFindings: number; possibleFindings: number }[]> {
  const res = await getStats(new Request("https://example.test/api/v1/stats", { headers: { "x-forwarded-for": "10.9.0.2" } }));
  return ((await res.json()) as { states: { code: string; clearFindings: number; possibleFindings: number }[] }).states;
}

const handbooks = table("handbooks.csv");
const findings = table("findings.csv");
const laws = table("laws.csv");
const manifest = loadManifest();

describe("research tables for /data", () => {
  it("has exactly the documented columns, and every CSV line has the same number of cells", () => {
    expect(handbooks.head).toEqual([...HANDBOOK_COLUMNS]);
    expect(findings.head).toEqual([...ALL_FINDING_COLUMNS]);
    expect(laws.head).toEqual([...LAW_COLUMNS]);
    for (const file of ["handbooks.csv", "findings.csv", "laws.csv"]) {
      const rows = parseCsv(read(file));
      for (const r of rows) expect(r.length, file).toBe(rows[0]!.length);
    }
  });

  it("findings.csv has one row per finding in /api/v1/stats, state by state", async () => {
    const stats = await apiStats();
    const inRelease = new Set(manifest.states.map((s) => s.state));
    // A state outside the release must have nothing to export; a state in it may have zero findings.
    for (const s of stats.filter((x) => !inRelease.has(x.code))) expect(s.clearFindings + s.possibleFindings, s.code).toBe(0);
    for (const s of stats.filter((x) => inRelease.has(x.code))) {
      const rows = findings.rows.filter((r) => r.state === s.code);
      expect(rows.filter((r) => r.decision === "clear").length, `${s.code} clear`).toBe(s.clearFindings);
      expect(rows.filter((r) => r.decision === "possible").length, `${s.code} possible`).toBe(s.possibleFindings);
    }
  }, 60_000);

  it("every finding belongs to a handbook row, and the handbook counts add up", () => {
    const key = (r: Record<string, string>) => `${r.state}|${r.state_school_id}|${r.handbook_id}`;
    const byKey = new Map(handbooks.rows.map((r) => [key(r), r]));
    expect(byKey.size, "school × handbook pairs are unique").toBe(handbooks.rows.length);
    for (const f of findings.rows) expect(byKey.has(key(f)), f.finding_id).toBe(true);
    const clear = handbooks.rows.reduce((n, r) => n + Number(r.findings_clear), 0);
    const possible = handbooks.rows.reduce((n, r) => n + Number(r.findings_possible), 0);
    expect(clear).toBe(findings.rows.filter((r) => r.decision === "clear").length);
    expect(possible).toBe(findings.rows.filter((r) => r.decision === "possible").length);
    expect(handbooks.rows.filter((r) => r.findings_clear === "0" && r.findings_possible === "0").length).toBeGreaterThan(0);
    for (const s of manifest.states) {
      const ids = new Set(handbooks.rows.filter((r) => r.state === s.state).map((r) => r.handbook_id));
      expect(ids.size, `${s.state} distinct handbook files`).toBe(s.handbookFiles);
    }
  });

  it("laws.csv has one row per switched-on law, and every rule_id in findings is in it", () => {
    const ruleIds = new Set(laws.rows.map((r) => r.rule_id));
    expect(ruleIds.size).toBe(laws.rows.length);
    for (const f of findings.rows) expect(ruleIds.has(f.rule_id), f.rule_id).toBe(true);
    for (const h of handbooks.rows) for (const id of h.laws_checked.split(";").filter(Boolean)) expect(ruleIds.has(id), id).toBe(true);
    for (const l of laws.rows) {
      expect(l.law_url, l.rule_id).toMatch(/^https:\/\//);
      if (l.key1_clear_precision) expect(Number(l.key1_clear_precision)).toBeCloseTo(Number(l.key1_clear_correct) / Number(l.key1_clear_calls), 3);
    }
  });

  it("fills ids where the source has them", () => {
    for (const r of [...handbooks.rows, ...findings.rows]) {
      expect(r.state_school_id, "state_school_id").not.toBe("");
      expect(r.handbook_id).toMatch(/^[0-9a-f]{16}$/);
      if (r.nces_school_id) expect(r.nces_school_id).toMatch(/^\d{12}$/);
      if (r.nces_district_id) expect(r.nces_district_id).toMatch(/^\d{7}$/);
      if (r.nces_school_id && r.nces_district_id) expect(r.nces_school_id.startsWith(r.nces_district_id)).toBe(true);
      expect(r.handbook_url).toMatch(/^https?:\/\//);
      expect(r.read_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const st of ["CA", "IL", "MN"]) {
      const rows = handbooks.rows.filter((r) => r.state === st);
      const filled = rows.filter((r) => r.nces_school_id).length;
      expect(filled / rows.length, `${st} NCES coverage`).toBeGreaterThan(0.98);
    }
  });

  it("holds no private fields and no contact details", () => {
    const cols = [...handbooks.head, ...findings.head, ...laws.head].join(" ");
    expect(cols).not.toMatch(/email|phone|lat\b|lng|latitude|longitude|address|why|checks|cost|prompt/i);
    const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
    const phone = /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/;
    for (const r of findings.rows) {
      expect(email.test(r.quote), r.finding_id).toBe(false);
      expect(phone.test(r.quote), r.finding_id).toBe(false);
      expect(r.quote.split(/\s+/).length, r.finding_id).toBeLessThanOrEqual(60);
    }
  });

  it("keeps spreadsheets safe from formula cells", () => {
    for (const r of [...handbooks.rows, ...findings.rows]) for (const v of Object.values(r)) expect(/^[=+@\t\r]/.test(v), v.slice(0, 40)).toBe(false);
  });

  it("the committed tables equal a fresh build from the site's data", () => {
    const { tables } = buildTables(load());
    expect(tables.handbooks.text === read("handbooks.csv"), "handbooks.csv is stale: rerun research/dataset/build.ts").toBe(true);
    expect(tables.findings.text === read("findings.csv"), "findings.csv is stale").toBe(true);
    expect(tables.laws.text === read("laws.csv"), "laws.csv is stale").toBe(true);
  }, 60_000);

  it("the manifest lists each table, its Parquet copy and the zip with true rows, bytes and SHA-256", () => {
    const files = combinedFiles(manifest);
    expect(files.map((f) => f.file).sort()).toEqual(
      ["by-the-book-data-" + manifest.version + ".zip", "findings.csv", "findings.parquet", "handbooks.csv", "handbooks.parquet", "laws.csv", "laws.parquet", STATE_LAW_FILE].sort(),
    );
    const rows: Record<string, number> = { handbooks: handbooks.rows.length, findings: findings.rows.length, laws: laws.rows.length, "state-laws": 51 };
    for (const f of files) {
      const bytes = readFileSync(path.join(dir, f.file));
      expect(createHash("sha256").update(bytes).digest("hex"), f.file).toBe(f.sha256);
      if (f.format !== "zip") expect(f.rows, f.file).toBe(rows[f.kind!]);
    }
    expect(manifest.license).toBe("CC-BY-4.0");
    expect(read("CITATION.cff")).toContain(`version: ${manifest.version}`);
    expect(read("CITATION.cff")).toContain(`date-released: ${manifest.released}`);
    expect(read("CITATION.cff")).toContain("license: CC-BY-4.0");
  });

  it("the 1.2.3 and 1.2.4 zips people may have linked are served beside the new one, byte for byte, and in the build output", async () => {
    // The SHA-256 each live manifest gave. Researchers may hold these links, so the files must never change.
    expect(manifest.earlier.map((e) => [e.file, e.sha256])).toEqual([
      ["by-the-book-data-1.2.3.zip", "a586507b39abf90135983b1e4008eaeae005cef5f5ae90727158a0c888234769"],
      ["by-the-book-data-1.2.4.zip", "f58e5bd1c32eafa781f7d230dbfa3598323637ad8ebb5a76e3c78c8e2b0bf2e4"],
    ]);
    const current = manifest.files.find((f) => f.format === "zip")!;
    const served = [...manifest.earlier, current];
    for (const { file, sha256 } of served) {
      const res = await getFile(new Request(`https://example.test/data/files/${file}`), { params: Promise.resolve({ file }) });
      expect(res.status, file).toBe(200);
      expect(createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex"), file).toBe(sha256);
      expect(read("SHA256SUMS.txt")).toContain(`${sha256}  ${file}`);
    }
    // 1.1.0 to 1.2.2 are not served.
    const old = await getFile(new Request("https://example.test/x"), { params: Promise.resolve({ file: "by-the-book-data-1.2.2.zip" }) });
    expect(old.status).toBe(404);
  });

  // The function's own file list, written by `next build`: a zip missing here answers 500 on the live site.
  const TRACE = path.join(process.cwd(), ".next/server/app/(en)/data/files/[file]/route.js.nft.json");
  it.runIf(existsSync(TRACE))("every served zip is in the build output of /data/files", () => {
    const traced = (JSON.parse(readFileSync(TRACE, "utf8")) as { files: string[] }).files.map((f) => path.basename(f));
    for (const file of ["by-the-book-data-1.2.3.zip", "by-the-book-data-1.2.4.zip", `by-the-book-data-${manifest.version}.zip`]) expect(traced, file).toContain(file);
  });

  it("/data lists the older zips under Earlier versions, with their dates", () => {
    for (const [lang, label, ...lines] of [
      ["en", "Earlier versions:", "1.2.3, released Dec 25, 2026 (zip)", "1.2.4, released Dec 28, 2026 (zip)"],
      ["es", "Versiones anteriores:", "1.2.3, publicada el 25 dic 2026 (zip)", "1.2.4, publicada el 28 dic 2026 (zip)"],
    ] as const) {
      setLang(lang);
      const html = renderToStaticMarkup(DataPage());
      expect(html).toContain(label);
      for (const v of ["1.2.3", "1.2.4"]) expect(html).toContain(`/data/files/by-the-book-data-${v}.zip`);
      for (const line of lines) expect(html, lang).toContain(line);
    }
    setLang("en");
  });

  it("the 50-state law list is the source file byte for byte, 51 rows (50 states + DC), with the documented columns", () => {
    const copy = readFileSync(path.join(dir, STATE_LAW_FILE));
    expect(copy.equals(readFileSync(STATE_LAW_SOURCE)), "rerun research/dataset/build.ts").toBe(true);
    const [head, ...body] = parseCsv(copy.toString("utf8").replace(/\r\n/g, "\n")).filter((r) => r[0]);
    expect(head).toEqual([...STATE_LAW_COLUMNS]);
    expect(body).toHaveLength(51);
    // An unquoted comma would shift every column after it.
    for (const r of body) expect(r, r[0]).toHaveLength(head.length);
    expect(new Set(body.map((r) => r[0])).size).toBe(51);
    expect(body.map((r) => r[0])).toContain("DC");
    const typeAt = head.indexOf("type");
    for (const r of body) expect(STATE_LAW_TYPES as readonly string[], r[0]).toContain(r[typeAt]);
    // The counts written in docs/LAWS-RECESS-ALL-STATES.md and the research note.
    const counts = Object.fromEntries(STATE_LAW_TYPES.map((t) => [t, body.filter((r) => r[typeAt] === t).length]));
    expect(counts).toEqual({ BAN: 7, LIMIT: 9, UNCLEAR: 1, POLICY_ONLY: 14, NONE: 20 });
    const line = `BAN ${counts.BAN} · LIMIT ${counts.LIMIT} · UNCLEAR ${counts.UNCLEAR} · POLICY_ONLY ${counts.POLICY_ONLY} · NONE ${counts.NONE}`;
    expect(readFileSync(path.join(process.cwd(), "docs/LAWS-RECESS-ALL-STATES.md"), "utf8")).toContain(line);
  });

  it("the California and North Carolina rows say what the official pages said in a browser on Dec 28, 2026", () => {
    const [head, ...body] = parseCsv(read(STATE_LAW_FILE).replace(/\r\n/g, "\n")).filter((r) => r[0]);
    const row = (state: string) => Object.fromEntries(head.map((h, i) => [h, body.find((r) => r[0] === state)![i]]));
    expect(row("CA")).toMatchObject({ type: "LIMIT", checked_date: "2026-12-28" });
    expect(row("NC")).toMatchObject({
      type: "BAN", checked_date: "2026-12-28", grades: "K-8",
      exact_text: "Recess and physical activity shall not be taken away from students as a form of punishment; furthermore, exercise shall not be assigned for use as a form of punishment for students.",
    });
    expect(row("NC").notes).toContain("not a statute");
  });

  it.runIf(Boolean(DUCKDB))("the Parquet copies have the same rows as the CSVs", () => {
    for (const name of ["handbooks", "findings", "laws"]) {
      const out = execFileSync(DUCKDB!, ["-csv", "-noheader", "-c", `SELECT count(*) FROM read_parquet('${path.join(dir, name + ".parquet")}')`], { encoding: "utf8" });
      expect(Number(out.trim()), name).toBe(rows(name));
    }
    function rows(name: string): number {
      return { handbooks: handbooks.rows.length, findings: findings.rows.length, laws: laws.rows.length }[name]!;
    }
  });

  it("the codebook documents every column of every table, with a type and a missing-value rule", () => {
    const md = read("CODEBOOK.md");
    for (const t of TABLES) {
      for (const col of t.columns) {
        expect(columnDoc(t, col), col).toBeDefined();
        expect(columnDoc(t, col)!.missing.length, col).toBeGreaterThan(0);
        expect(md, col).toContain(`\`${col}\``);
      }
    }
    expect(md).toContain("CC BY 4.0");
  });
});

describe("/data and /data/codebook pages", () => {
  it("/data shows the release, the row counts and the citation from the manifest", () => {
    setLang("en");
    const html = renderToStaticMarkup(DataPage());
    expect(html).toContain(`Release ${manifest.version}`);
    for (const f of combinedFiles(manifest).filter((x) => x.format === "csv")) {
      expect(html).toContain(`>${f.rows!.toLocaleString("en-US")}<`);
      expect(html).toContain(`/data/files/${f.file}`);
    }
    expect(html).toContain(suggestedCitation(manifest));
    expect(html).toContain("/data/codebook");
    expect(html).toContain("CC BY 4.0");
    expect(html).toContain("by-the-book-public/issues/new");
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });

  it("/es/data renders in Spanish with the same numbers", () => {
    setLang("es");
    const html = renderToStaticMarkup(DataPage());
    expect(html).toContain(`Versión ${manifest.version}`);
    expect(html).toContain("Cómo citar");
    setLang("en");
  });

  it("/data/codebook lists every column", () => {
    setLang("en");
    const html = renderToStaticMarkup(CodebookPage());
    for (const t of TABLES) for (const col of t.columns) expect(html, col).toContain(`>${col}<`);
  });

  it("serves each release file at /data/files and refuses names outside the manifest", async () => {
    for (const f of combinedFiles(manifest)) {
      const res = await getFile(new Request(`https://example.test/data/files/${f.file}`), { params: Promise.resolve({ file: f.file }) });
      expect(res.status, f.file).toBe(200);
      // Saved under the manifest's own name, so `shasum -a 256 -c SHA256SUMS.txt` finds it.
      expect(res.headers.get("content-disposition"), f.file).toBe(`attachment; filename="${f.file}"`);
      if (f.format === "parquet") expect(res.headers.get("content-type")).toBe("application/vnd.apache.parquet");
      if (f.format === "zip") expect(res.headers.get("content-type")).toBe("application/zip");
    }
    const bad = await getFile(new Request("https://example.test/data/files/..%2F.env.local"), { params: Promise.resolve({ file: "../.env.local" }) });
    expect(bad.status).toBe(404);
  });
});
