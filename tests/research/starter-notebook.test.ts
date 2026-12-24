// The starter notebook and R script (job 099) must print the site's own numbers. Three checks:
// 1. the outputs saved in the notebook match the site's files (needs no Python);
// 2. the notebook's code, run now on the local files, prints exactly those saved outputs (needs Python + pandas);
// 3. the R script prints the same tables (needs Rscript).
// Point NOTEBOOK_PYTHON / NOTEBOOK_RSCRIPT at other programs if yours are not on the PATH. CI installs
// pandas and R, so checks 2 and 3 can never be skipped there.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it } from "vitest";
import DataPage from "@/app/(en)/data/page";
import { GET as getNotebook } from "@/app/(en)/data/starter.ipynb/route";
import { GET as getR } from "@/app/(en)/data/starter.R/route";

const ROOT = process.cwd();
const RUN_TIMEOUT_MS = 180_000;
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

interface Cell { cell_type: string; source: string | string[]; outputs?: { output_type: string; name?: string; text?: string | string[] }[] }
const joined = (text: string | string[] = "") => (Array.isArray(text) ? text.join("") : text);
const cells = (JSON.parse(read("notebooks/starter.ipynb")) as { cells: Cell[] }).cells;
const codeCells = cells.filter((c) => c.cell_type === "code");
const code = codeCells.map((c) => joined(c.source)).join("\n\n");
const savedOutput = codeCells.flatMap((c) => c.outputs ?? []).map((o) => joined(o.text)).join("");

/** Every printed table row as its cells, so column padding does not matter. */
const rowsOf = (output: string) => output.split("\n").map((line) => line.trim().split(/\s+/)).filter((r) => r[0] !== "");
const lineSet = (output: string) => new Set(rowsOf(output).map((r) => r.join(" ")));

interface ManifestState { state: string; handbookFiles: number; clear: number; possible: number }
const manifest = JSON.parse(read("public-data/research/MANIFEST.json")) as { version: string; states: Record<string, unknown>[] };
const INDEX: Record<string, string> = {
  CA: "public-data/live/index.json",
  IL: "public-data/live/states/il/index.json",
  MN: "public-data/live/states/mn/index.json",
  OK: "public-data/live/states/ok/index.json",
};
const states = manifest.states as unknown as ManifestState[];
const counts = Object.entries(INDEX).map(([state, file]) => {
  const c = (JSON.parse(read(file)) as { counts: { handbooksRead: number; handbooksWithConflict: number } }).counts;
  return [state, c.handbooksRead, c.handbooksWithConflict] as const;
});
const total = <T,>(rows: readonly T[], pick: (row: T) => number) => rows.reduce((sum, row) => sum + pick(row), 0);

/** The two locale tables as published in docs/data/district-demographics-descriptive.md. */
function publishedLocaleRows(): string[] {
  const out: string[] = [];
  let state: string | null = null;
  let byLocale = false;
  for (const line of read("docs/data/district-demographics-descriptive.md").split("\n")) {
    const heading = /^### (?:([A-Z]{2}) — by locale|By locale|.*)$/.exec(line);
    if (heading) {
      state = heading[1] ?? null;
      byLocale = state !== null || line === "### By locale";
    }
    const row = /^\| (city|suburb|town|rural) \| (\d+) \| (\d+) \| ([\d.]+%) \| ([\d.]+%) – ([\d.]+%) \|$/.exec(line);
    if (byLocale && row) out.push([...(state ? [state] : []), ...row.slice(1)].join(" "));
  }
  return out;
}

/** Every table row the starter must print, from the site's own files. */
const expectedRows = [
  ...states.map((s) => [s.state, s.handbookFiles, s.clear, s.possible].join(" ")),
  ["All", total(states, (s) => s.handbookFiles), total(states, (s) => s.clear), total(states, (s) => s.possible)].join(" "),
  ...counts.map((c) => c.join(" ")),
  ["All", total(counts, (c) => c[1]), total(counts, (c) => c[2])].join(" "),
  ...publishedLocaleRows(),
];

function expectSiteNumbers(output: string) {
  const printed = lineSet(output);
  expect(expectedRows.filter((row) => !printed.has(row))).toEqual([]);
  // Nothing extra: every row that starts with a state, "All" or a locale is one of the expected ones.
  const tableRows = [...printed].filter((row) => /^(?:CA|IL|MN|OK|All|city|suburb|town|rural) /.test(row));
  expect(tableRows.sort()).toEqual([...expectedRows].sort());
  const files = total(states, (s) => s.handbookFiles).toLocaleString("en-US");
  const rows = (read("public-data/research/handbooks.csv").trim().split("\n").length - 1).toLocaleString("en-US");
  expect(output).toContain(`handbooks.csv: ${rows} rows, ${files} different handbook files`);
  const districts = total(publishedLocaleRows().filter((r) => /^[a-z]/.test(r)), (r) => Number(r.split(" ")[1]));
  expect(output).toContain(`${districts} districts with at least one handbook in the dataset`);
  expect(output).toMatch(new RegExp(`^Dataset version: ${manifest.version.replaceAll(".", "\\.")} ?$`, "m"));
}

const python = process.env.NOTEBOOK_PYTHON ?? "python3";
const hasPandas = spawnSync(python, ["-c", "import pandas"]).status === 0;
const rscript = process.env.NOTEBOOK_RSCRIPT ?? "Rscript";
const hasR = spawnSync(rscript, ["--version"]).status === 0;
const skipped: string[] = [];
if (!hasPandas) skipped.push(`the notebook was not re-run: ${python} has no pandas (set NOTEBOOK_PYTHON)`);
if (!hasR) skipped.push("starter.R was not run: no Rscript here (set NOTEBOOK_RSCRIPT)");
afterAll(() => {
  if (skipped.length) console.warn(`starter-notebook.test.ts: ${skipped.join("; ")}`);
});

describe("starter notebook and R script", () => {
  it("finds the 20 published locale rows to compare with", () => {
    expect(publishedLocaleRows()).toHaveLength(20);
  });

  it("has saved outputs equal to the site's numbers, with no errors or home paths", () => {
    expect(codeCells.flatMap((c) => c.outputs ?? []).every((o) => o.output_type === "stream" && o.name === "stdout")).toBe(true);
    expectSiteNumbers(savedOutput);
    expect(read("notebooks/starter.ipynb") + read("scripts/starter.R")).not.toMatch(/\/Users\/|\/home\//);
  });

  it("says how many districts no law was checked against, as the data has it", () => {
    const table = (file: string) => {
      const [head, ...rows] = read(file).trim().split("\n").map((line) => (line.match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g) ?? []).map((v) => v.replace(/,$/, "").replace(/^"|"$/g, "")));
      return rows.map((row) => Object.fromEntries(head.map((name, i) => [name, row[i]])));
    };
    // Oklahoma handbook rows have no NCES ids: the part of state_school_id before ":" is the state district id.
    const checked = new Set(table("public-data/research/handbooks.csv").filter((r) => r.laws_checked !== "")
      .map((r) => (r.state === "OK" ? `OK-${r.state_school_id.split(":")[0]}` : r.nces_district_id)));
    const unchecked = table("public-data/derived/district-demographics.csv").filter((r) => r.in_handbook_dataset === "true")
      .filter((r) => !checked.has(r.state === "OK" ? r.st_leaid : r.leaid));
    const oklahoma = unchecked.filter((r) => r.state === "OK").length;
    expect(unchecked.every((r) => r.handbooks_with_clear_finding === "0")).toBe(true);
    const sentence = `Of the 815 districts, ${unchecked.length} (${oklahoma} of them in Oklahoma)`;
    expect(cells.map((c) => joined(c.source)).join("\n")).toContain(sentence);
    expect(read("scripts/starter.R")).toContain(sentence);
  });

  it("uses pandas and the standard library only", () => {
    const imports = [...code.matchAll(/^\s*(?:from|import) (\w+)/gm)].map((m) => m[1]);
    expect([...new Set(imports)].sort()).toEqual(["json", "pandas", "pathlib", "urllib"]);
    expect(read("scripts/starter.R")).not.toMatch(/library\(|require\(/);
  });

  it.runIf(hasPandas || process.env.CI)("runs on the local files and prints the saved outputs exactly", () => {
    const run = spawnSync(python, ["-"], { cwd: ROOT, input: code, encoding: "utf8", timeout: RUN_TIMEOUT_MS });
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(run.stdout).toBe(savedOutput);
    expectSiteNumbers(run.stdout);
  }, RUN_TIMEOUT_MS);

  it.runIf(hasR || process.env.CI)("prints the same tables in R", () => {
    const run = spawnSync(rscript, ["scripts/starter.R"], { cwd: ROOT, encoding: "utf8", timeout: RUN_TIMEOUT_MS });
    expect(run.status, run.stderr).toBe(0);
    expectSiteNumbers(run.stdout);
  }, RUN_TIMEOUT_MS);
});

describe("starter files on /data", () => {
  // setLang() only works inside a real server request, so this renders English; the Spanish words are checked by key.
  it("links both files on /data and has the line in English and Spanish", () => {
    const html = renderToStaticMarkup(DataPage());
    const words = (lang: string) => (JSON.parse(read(`messages/${lang}.json`)) as { data: Record<string, string> }).data;
    expect(html).toContain('href="/data/starter.ipynb"');
    expect(html).toContain('href="/data/starter.R"');
    for (const key of ["starterIntro", "starterPython", "starterR"]) {
      expect(html).toContain(words("en")[key]);
      expect(words("es")[key]).toBeTruthy();
      expect(words("es")[key]).not.toBe(words("en")[key]);
    }
  }, RUN_TIMEOUT_MS);

  it("serves the repo's own copies as downloads", async () => {
    expect(await getNotebook().text()).toBe(read("notebooks/starter.ipynb"));
    expect(await getR().text()).toBe(read("scripts/starter.R"));
    expect(getNotebook().headers.get("Content-Disposition")).toContain('filename="by-the-book-starter.ipynb"');
    expect(getR().headers.get("Content-Disposition")).toContain('filename="by-the-book-starter.R"');
  });
});
