// docs/SETUP.md special rule 1: UI text never says a school broke the law.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MESSAGES = path.resolve(__dirname, "../../messages");
const BANNED = [/illegal/i, /violat/i, /broke the law/i, /breaking the law/i];

function strings(node: unknown, where: string): { where: string; text: string }[] {
  if (typeof node === "string") return [{ where, text: node }];
  if (Array.isArray(node)) return node.flatMap((v, i) => strings(v, `${where}[${i}]`));
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) => strings(v, where ? `${where}.${k}` : k));
  }
  return [];
}

// One exact expert quote may hold a banned word: Prof. Derek Black's own caution, in his own words and in quote marks
// on /judges, that a school may never use a handbook penalty (docs/SOURCES.md lists it with his written permission).
// Only this key with exactly this text is allowed; any other wording in it still fails.
const EXPERT_QUOTES = new Map([["judges.experts.blackWarnQuote", "it is possible that no violations occur in practice."]]);

export function findBanned(messages: unknown): string[] {
  return strings(messages, "")
    .filter(({ where, text }) => EXPERT_QUOTES.get(where) !== text)
    .filter(({ text }) => BANNED.some((re) => re.test(text)))
    .map(({ where, text }) => `${where}: ${text}`);
}

describe("banned words in UI text", () => {
  const files = readdirSync(MESSAGES).filter((f) => f.endsWith(".json"));

  it("finds at least one messages file", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    it(`${file} has no banned words`, () => {
      const messages: unknown = JSON.parse(readFileSync(path.join(MESSAGES, file), "utf8"));
      expect(findBanned(messages)).toEqual([]);
    });
  }

  it("catches each banned word (the scanner itself works)", () => {
    expect(findBanned({ a: "This is Illegal." })).toHaveLength(1);
    expect(findBanned({ a: ["It violates policy"] })).toHaveLength(1);
    expect(findBanned({ a: { b: "The school broke the law" } })).toHaveLength(1);
    expect(findBanned({ a: "Breaking the law" })).toHaveLength(1);
    expect(findBanned({ a: "This handbook text appears to conflict with the law." })).toHaveLength(0);
    expect(findBanned({ judges: { experts: { blackWarnQuote: "it is possible that no violations occur in practice." } } })).toHaveLength(0);
    expect(findBanned({ judges: { experts: { blackWarnQuote: "the school violates the law" } } })).toHaveLength(1);
    expect(findBanned({ judges: { other: "it is possible that no violations occur in practice." } })).toHaveLength(1);
  });
});
