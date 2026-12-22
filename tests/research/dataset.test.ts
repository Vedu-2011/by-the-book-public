import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as getStats } from "@/app/api/v1/stats/route";
import { FINDING_COLUMNS, PANEL_COLUMNS, csvCell, readerAgreement, toCsv, TWO_READERS_NOTE } from "@/research/dataset/rows";

const dir = path.join(process.cwd(), "public-data", "research");
const read = (file: string) => readFileSync(path.join(dir, file), "utf8");
const manifest = JSON.parse(read("MANIFEST.json")) as {
  version: string;
  states: { state: string; findings: number; clear: number; possible: number }[];
  files: { file: string; rows: number; bytes: number; sha256: string }[];
  extras: { file: string; bytes: number; sha256: string }[];
};

/** Minimal CSV reader for our own output (quoted cells, doubled quotes, newlines inside quotes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  return rows;
}

async function apiStats(state: string): Promise<{ clearFindings: number; possibleFindings: number }> {
  const res = await getStats(new Request(`https://example.test/api/v1/stats?state=${state}`, { headers: { "x-forwarded-for": "10.9.0.1" } }));
  const body = (await res.json()) as { states: { code: string; clearFindings: number; possibleFindings: number }[] };
  return body.states.find((s) => s.code === state)!;
}

describe("research dataset", () => {
  it("has one findings table per published state whose row count equals /api/v1/stats", async () => {
    expect(manifest.states.map((s) => s.state).sort()).toEqual(["CA", "IL", "MN", "OK"]);
    for (const s of manifest.states) {
      const stats = await apiStats(s.state);
      expect(s.clear, `${s.state} clear`).toBe(stats.clearFindings);
      expect(s.possible, `${s.state} possible`).toBe(stats.possibleFindings);
      const csv = parseCsv(read(`findings-${s.state.toLowerCase()}.csv`));
      expect(csv.length - 1, `${s.state} csv rows`).toBe(stats.clearFindings + stats.possibleFindings);
      const json = JSON.parse(read(`findings-${s.state.toLowerCase()}.json`)) as { rows: unknown[] };
      expect(json.rows.length, `${s.state} json rows`).toBe(csv.length - 1);
    }
  }, 60_000);

  it("lists every file with its true size, row count and SHA-256", () => {
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    for (const f of manifest.files) {
      const bytes = readFileSync(path.join(dir, f.file));
      expect(createHash("sha256").update(bytes).digest("hex"), f.file).toBe(f.sha256);
      expect(bytes.length, f.file).toBe(f.bytes);
      if (f.file.endsWith(".csv")) expect(parseCsv(bytes.toString("utf8")).length - 1, f.file).toBe(f.rows);
    }
    for (const f of manifest.extras) {
      const bytes = readFileSync(path.join(dir, f.file));
      expect(createHash("sha256").update(bytes).digest("hex"), f.file).toBe(f.sha256);
      expect(bytes.length, f.file).toBe(f.bytes);
    }
    expect(manifest.extras.map((e) => e.file)).toEqual(expect.arrayContaining(["CODEBOOK.md", "LICENSE.md", "CITATION.cff", "validation.json"]));
    const sums = read("SHA256SUMS.txt");
    for (const f of [...manifest.files, ...manifest.extras]) expect(sums).toContain(`${f.sha256}  ${f.file}`);
  });

  it("writes exactly the documented columns, and the codebook names every one", () => {
    const codebook = read("CODEBOOK.md");
    for (const col of [...FINDING_COLUMNS, ...PANEL_COLUMNS]) expect(codebook, col).toContain(`\`${col}\``);
    expect(parseCsv(read("findings-il.csv"))[0]).toEqual([...FINDING_COLUMNS]);
    expect(parseCsv(read("panel-il.csv"))[0]).toEqual([...PANEL_COLUMNS]);
  });

  it("keeps quotes short, free of e-mail addresses and phone numbers, and the levels honest", () => {
    for (const s of manifest.states) {
      const [head, ...rows] = parseCsv(read(`findings-${s.state.toLowerCase()}.csv`));
      const at = (name: string) => head.indexOf(name);
      for (const r of rows) {
        const quote = r[at("quote")];
        expect(quote.split(/\s+/).length, r[at("finding_id")]).toBeLessThanOrEqual(60);
        expect(quote).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
        expect(quote).not.toMatch(/\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/);
        expect(["clear", "possible"]).toContain(r[at("level")]);
        if (r[at("level")] === "clear") expect(r[at("reader_agreement")]).toBe("both_confirmed");
        expect(r[at("handbook_url")]).toMatch(/^https?:\/\//);
        expect(r[at("saved_copy_id")]).toMatch(/^[0-9a-f]{16}$/);
        expect(r[at("read_date")]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("panel has none/possible/clear levels that agree with the findings table", () => {
    for (const s of manifest.states) {
      const code = s.state.toLowerCase();
      const [fh, ...findings] = parseCsv(read(`findings-${code}.csv`));
      const [ph, ...panel] = parseCsv(read(`panel-${code}.csv`));
      const clearPairs = new Set(findings.filter((r) => r[fh.indexOf("level")] === "clear").map((r) => `${r[fh.indexOf("school_id")]}|${r[fh.indexOf("rule_id")]}`));
      const panelClear = panel.filter((r) => r[ph.indexOf("level")] === "clear").map((r) => `${r[ph.indexOf("school_id")]}|${r[ph.indexOf("rule_id")]}`);
      expect(new Set(panelClear)).toEqual(clearPairs);
      for (const r of panel) expect(["findings", "none_found"]).toContain(r[ph.indexOf("handbook_state")]);
      expect(panel.some((r) => r[ph.indexOf("level")] === "none")).toBe(true);
    }
  });

  it("derives reader agreement from the level and the two-readers note", () => {
    expect(readerAgreement({ level: "clear", note: undefined })).toBe("both_confirmed");
    expect(readerAgreement({ level: "possible", note: TWO_READERS_NOTE })).toBe("readers_disagreed");
    expect(readerAgreement({ level: "possible", note: undefined })).toBe("not_second_read");
  });

  it("protects spreadsheets from formula cells and keeps commas, quotes and newlines intact", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell('a "b", c\nd')).toBe('"a ""b"", c\nd"');
    expect(toCsv(["a", "b"] as const, [{ a: "x,y", b: 2 }])).toBe('a,b\n"x,y",2\n');
  });
});
