import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const en = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/en.json"), "utf8")) as unknown;
const es = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/es.json"), "utf8")) as unknown;
const BANNED_SPANISH = [
  /\bilegal(?:es)?\b/i,
  /\bviol(?:a|an|aron|aría|arían|ado|ada|ados|adas|ación|aciones)\b/i,
  /\binfring(?:e|en|ió|ieron|ido|ida|idos|idas|ir|iría|irían)\b/i,
];

function entries(node: unknown, prefix = ""): [string, string][] {
  if (typeof node === "string") return [[prefix, node]];
  if (Array.isArray(node)) return node.flatMap((value, index) => entries(value, `${prefix}[${index}]`));
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([key, value]) => entries(value, prefix ? `${prefix}.${key}` : key));
  }
  return [];
}

function keys(node: unknown, prefix = ""): string[] {
  if (Array.isArray(node)) return node.flatMap((value, index) => keys(value, `${prefix}[${index}]`));
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([key, value]) => {
      const current = prefix ? `${prefix}.${key}` : key;
      return [current, ...keys(value, current)];
    });
  }
  return [];
}

describe("Spanish messages", () => {
  it("has exactly the same keys as English", () => {
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it("keeps every interpolation placeholder", () => {
    const english = new Map(entries(en));
    for (const [key, text] of entries(es)) {
      const placeholders = (value: string) => [...value.matchAll(/\{\w+\}/g)].map(([match]) => match).sort();
      expect(placeholders(text), key).toEqual(placeholders(english.get(key) ?? ""));
    }
  });

  it("uses the required Spanish legal wording and keeps the official-law note", () => {
    const spanish = new Map(entries(es));
    expect(spanish.get("school.conflictLine")).toContain("parece estar en conflicto con");
    expect(spanish.get("rule.lawTextLabel")).toBe("Texto de la ley (en inglés)");
    expect(spanish.get("school.notAdvice")).toBe("Esto no es asesoría legal.");
  });

  it("does not use prohibited Spanish legal claims", () => {
    const violations = entries(es).flatMap(([key, text]) =>
      BANNED_SPANISH.some((pattern) => pattern.test(text)) ? [`${key}: ${text}`] : [],
    );
    expect(violations).toEqual([]);
  });

  // Job btbx1 640: "coincidencia clara" reads as "agrees with the law", and "revisados según la ley" as "revised to follow it".
  it("never says a finding matches the law or that handbooks were revised to follow it", () => {
    const misleading = [/coincidencias? claras?/i, /posibles? coincidencias?/i, /manual(?:es)?[^.]*,? revisad[oa]s? (?:según|con) la ley/i];
    const found = entries(es).flatMap(([key, text]) => (misleading.some((p) => p.test(text)) ? [`${key}: ${text}`] : []));
    expect(found).toEqual([]);
  });

  it("says plainly that no native speaker has checked the Spanish yet", () => {
    expect(new Map(entries(es)).get("site.translationNote")).toContain("todavía no lo ha revisado un hablante nativo");
  });
});
