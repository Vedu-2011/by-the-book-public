// ui-3-claude-b.md: every finding note shown on the site has Spanish words (messages "findingNote"), matched word for
// word to the card's English note.
import { describe, expect, it } from "vitest";
import { loadAllResults } from "@/lib/ui/data";
import { loadIlResults } from "@/lib/ui/state-data";
import { noteText } from "@/lib/ui/i18n";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const notes = new Set(
  [...loadAllResults(), ...loadIlResults()].flatMap((r) =>
    r.findings.flatMap((f) => {
      const raw = f as { note?: unknown; alsoOnPage?: unknown };
      const also = Array.isArray(raw.alsoOnPage) ? raw.alsoOnPage.map((a) => (a as { note?: unknown })?.note) : [];
      return [raw.note, ...also].filter((n): n is string => typeof n === "string" && n.trim() !== "").map((n) => n.trim());
    }),
  ),
);

describe("finding notes in Spanish", () => {
  it("every note on the site has a Spanish text", () => {
    expect(notes.size).toBeGreaterThan(0);
    for (const note of notes) {
      const out = noteText(note, "es");
      expect(out.lang, note).toBe("es");
      expect(out.text).not.toBe(note);
    }
  });

  it("English pages show the card's own words; every key exists in both files", () => {
    for (const note of notes) expect(noteText(note, "en")).toEqual({ text: note, lang: "en" });
    expect(Object.keys(es.findingNote).sort()).toEqual(Object.keys(en.findingNote).sort());
  });

  it("an unknown note stays English", () => {
    expect(noteText("Something new.", "es")).toEqual({ text: "Something new.", lang: "en" });
  });
});

describe("How we check ourselves: numbers from files, stale files show nothing", async () => {
  const sc = await import("@/lib/ui/self-checks");
  const { loadSelfCheckFiles } = await import("@/lib/ui/data");
  const files = loadSelfCheckFiles();

  it("a file is current only when it names today's findings indexes", () => {
    const idx = { CA: "2026-11-29T08:50:27.480Z", IL: "2026-11-29T08:50:57.300Z" };
    expect(sc.freshness({ sourceFindingsGeneratedAt: "CA:2026-11-29T08:50:27.480Z;IL:2026-11-29T08:50:57.300Z" }, idx)).toBe("current");
    expect(sc.freshness({ sourceFindingsGeneratedAt: "CA:2026-11-29T08:50:27.480Z" }, idx)).toBe("rebuilding");
    expect(sc.freshness({ sourceFindingsGeneratedAt: "CA:2026-11-28T00:00:00Z;IL:2026-11-29T08:50:57.300Z" }, idx)).toBe("rebuilding");
    expect(sc.freshness({}, idx)).toBe("rebuilding"); // a newer generatedAt alone is not enough
    expect(sc.freshness(null, idx)).toBe("rebuilding");
  });

  it("reads trap, same-words, compiler and census numbers from their files", () => {
    const trap = sc.trapSummary(files.trap)!;
    expect(trap.total - trap.passed).toBe(trap.failed.length);
    const same = sc.consistencySummary(files.consistency)!;
    expect(same.agree + same.disagree).toBe(same.checked);
    const compiler = sc.compilerSummary(files.compilerResults, files.compilerReplay)!;
    expect(compiler.laws).toBe((files.compilerResults as unknown[]).length);
    expect(compiler.draftsAgree).toBeLessThanOrEqual(compiler.laws);
    const checkers = sc.checkersAgree(files.logicRows)!;
    expect(checkers.total).toBeGreaterThan(0);
    console.info(
      `self-checks: trap ${trap.passed}/${trap.total} (${trap.failed.map((f) => f.id).join(", ")}) · same ${same.agree}/${same.checked} · ` +
        `drafts ${compiler.draftsAgree}/${compiler.laws} · replay ${compiler.replayAgree}/${compiler.replayPages}, ${compiler.replayChanged} changed · ` +
        `checkers ${checkers.agree}/${checkers.total} · census ${JSON.stringify(sc.censusSummary(files.censusDoc))}`,
    );
  });

  it("census: the score line, or nothing while there is no score", () => {
    expect(sc.censusSummary("Published clear findings: 481; both readers say conflict on 382.")).toEqual({ of: 481, confirmed: 382 });
    expect(sc.censusSummary("no score yet")).toBeNull();
    expect(sc.censusSummary(null)).toBeNull();
  });

  it("no banned words in the page's strings", () => {
    const all = JSON.stringify([en.selfChecks, es.selfChecks]);
    expect(all).not.toMatch(/\b(proof|proved|guaranteed|first|copied|illegal|violat\w*)\b/i);
    expect(Object.keys(es.selfChecks).sort()).toEqual(Object.keys(en.selfChecks).sort());
  });
});
