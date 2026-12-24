// Writes docs/data/district-demographics-descriptive.md: share of districts with at least one handbook that has a clear
// finding, by locale and by size band, with Wilson 95% intervals. Descriptive only. Reads the built CSV; no network.
// Run from the repo root:  npx tsx pipeline/demographics/descriptive.ts
import fs from "node:fs";
import path from "node:path";
import { parseDelimited, type CsvRow } from "../national/import";
import { wilson } from "./join";

const ROOT = process.cwd();
const IN = path.join(ROOT, "data", "derived", "district-demographics.csv");
const OUT = path.join(ROOT, "docs", "data", "district-demographics-descriptive.md");
const LOCALES = ["city", "suburb", "town", "rural"];
const BANDS = ["under 1,000", "1,000-4,999", "5,000-24,999", "25,000+"];

interface Line { group: string; n: number; k: number }

export function tally(rows: readonly CsvRow[], key: string, groups: readonly string[]): Line[] {
  return groups.map((group) => {
    const inGroup = rows.filter((r) => r[key] === group);
    return { group, n: inGroup.length, k: inGroup.filter((r) => Number(r.handbooks_with_clear_finding) > 0).length };
  });
}

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

function table(title: string, lines: readonly Line[]): string[] {
  return [
    `### ${title}`,
    "",
    "| Group | Districts | With ≥1 clear finding | Share | 95% Wilson interval |",
    "|---|---:|---:|---:|---|",
    ...lines.map((l) => {
      const ci = wilson(l.k, l.n);
      return `| ${l.group} | ${l.n} | ${l.k} | ${l.n ? pct(l.k / l.n) : "—"} | ${l.n ? `${pct(ci.low)} – ${pct(ci.high)}` : "—"} |`;
    }),
    "",
  ];
}

export function descriptiveMarkdown(all: readonly CsvRow[]): string {
  const rows = all.filter((r) => r.in_handbook_dataset === "true");
  const states = [...new Set(rows.map((r) => r.state))].sort();
  const missingBand = rows.filter((r) => !r.size_band).length;
  const out = [
    "# District demographics — descriptive table",
    "",
    "**Descriptive, not causal.** These counts describe the districts in our research dataset. They do not show that",
    "district size or locale causes anything, and they are not a sample of all districts: they are the districts whose",
    "handbooks we found and read. The laws checked differ by state, so pooled shares mix different laws.",
    "",
    "Built by `npx tsx pipeline/demographics/descriptive.ts` from `data/derived/district-demographics.csv`",
    "(codebook: [district-demographics-codebook.md](district-demographics-codebook.md)). Do not edit by hand.",
    "",
    `- Unit: one district (NCES LEA) with at least one handbook in \`handbooks.csv\`. ${rows.length} districts in ${states.join(", ")}.`,
    "- Outcome: the district has at least one handbook with a clear finding, i.e. text that appears to conflict with a state law we check (`handbooks_with_clear_finding` > 0). \"Possible\" findings are not counted.",
    "- Interval: Wilson score interval, 95%.",
    `- ${missingBand} district(s) have no NCES enrollment, so they are left out of the size-band table.`,
    "",
    "## All live states pooled",
    "",
    ...table("By locale", tally(rows, "locale_group", LOCALES)),
    ...table("By district size (2024-25 enrollment)", tally(rows, "size_band", BANDS)),
    "## By state",
    "",
  ];
  for (const s of states) {
    const inState = rows.filter((r) => r.state === s);
    out.push(...table(`${s} — by locale`, tally(inState, "locale_group", LOCALES)));
  }
  return out.join("\n");
}

if (process.argv[1]?.endsWith("descriptive.ts")) {
  fs.writeFileSync(OUT, descriptiveMarkdown(parseDelimited(fs.readFileSync(IN, "utf8"))));
  process.stdout.write(`Wrote ${path.relative(ROOT, OUT)}\n`);
}
