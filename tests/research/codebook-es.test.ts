import { describe, expect, it } from "vitest";
import { KNOWN_LIMITS, MISSING_RULE, TABLES, WORDING_RULE, columnDoc } from "@/research/dataset/codebook";
import { CODEBOOK_ES } from "@/research/dataset/codebook-es";

function codebookStrings(): string[] {
  const all = new Set<string>([MISSING_RULE, WORDING_RULE, ...KNOWN_LIMITS]);
  for (const table of TABLES) {
    all.add(table.title);
    all.add(table.row);
    if (table.notes) all.add(table.notes);
    for (const col of table.columns) {
      const doc = columnDoc(table, col);
      if (doc) [doc.meaning, doc.allowed, doc.missing].forEach((text) => all.add(text));
    }
  }
  return [...all];
}

const codeSpans = (text: string) => (text.match(/`[^`]+`/g) ?? []).sort();

describe("Spanish codebook (/es/data/codebook)", () => {
  it("has a Spanish line for every English codebook string", () => {
    const missing = codebookStrings().filter((text) => !CODEBOOK_ES[text]);
    expect(missing).toEqual([]);
  });

  it("keeps every column name and value in `code` exactly as in English", () => {
    const changed = codebookStrings().filter((text) => CODEBOOK_ES[text] && codeSpans(CODEBOOK_ES[text]).join("|") !== codeSpans(text).join("|"));
    expect(changed).toEqual([]);
  });
});
