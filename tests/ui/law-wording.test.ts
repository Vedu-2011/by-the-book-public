// The site's own lines about what each law says, checked against the official text (docs/LAW-AUDIT.md, step 4 table;
// the official words are in docs/law-audit/official/). Never stronger or weaker than the law.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { gradeNoteKey } from "@/components/laws";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const BANNED = /illegal|violat|broke the law|ilegal|viola\b|infring/i;
const official = (file: string) =>
  readFileSync(path.join(process.cwd(), "docs", "law-audit", "official", file), "utf8").replace(/\s+/g, " ");

describe("recess (Education Code § 49056, as amended in 2024)", () => {
  it("the official text is the one these lines follow: elementary, kindergarten to grade 6, physical safety", () => {
    const law = official("ca-edc-49056.md");
    expect(law).toContain("A public elementary school pupil shall not be denied recess");
    expect(law).toContain("immediate threat to the physical safety");
    expect(law).toContain("kindergarten or any of grades 1 to 6");
  });

  it("the short line and the plain line say kindergarten to grade 6 and the immediate physical-safety exception", () => {
    for (const line of [en.laws.short["recess-punishment"], en.laws.line["recess-punishment"]]) {
      expect(line).toMatch(/kindergarten to grade 6/);
      expect(line).toMatch(/immediate threat to (the )?physical safety/);
      expect(line).toMatch(/deny/);
      // The law bars denying recess for any reason, not only as punishment (audit step 4).
      expect(line).not.toMatch(/punish/i);
    }
    for (const line of [es.laws.short["recess-punishment"], es.laws.line["recess-punishment"]]) {
      expect(line).toMatch(/kínder a 6\.º grado/);
      expect(line).toMatch(/amenaza inmediata/);
      expect(line).toMatch(/seguridad física/);
    }
  });
});

describe("Illinois play time and California defiance", () => {
  it("Illinois says play time, kindergarten to grade 5, as discipline, and the safety exception", () => {
    const law = official("il-105-5-27-715.md");
    expect(law).toContain("kindergarten through grade 5");
    expect(law).toContain("withholding of play time as a disciplinary or punitive action");
    for (const line of [en.laws.short["il-recess"], en.laws.line["il-recess"]]) {
      expect(line).toMatch(/[Pp]lay time \(kindergarten to grade 5\)/);
      expect(line).toMatch(/discipline/);
      expect(line).toMatch(/immediate .*threat/);
    }
  });

  it("defiance names both disruption and willful defiance", () => {
    expect(en.laws.short["defiance-suspension"]).toBe("No school suspension for disruption or willful defiance");
    expect(es.laws.short["defiance-suspension"]).toMatch(/interrumpir actividades.*desafío intencional/);
  });

  it("every new line has a Spanish one, and none uses a banned word", () => {
    for (const k of Object.keys(en.laws.line)) expect(es.laws.line).toHaveProperty(k);
    for (const k of ["gradeNoteSix", "gradeNoteMany", "gradeNoteRecessAbove"]) expect(es.laws).toHaveProperty(k);
    const all = JSON.stringify([en.laws.short, en.laws.line, es.laws.short, es.laws.line, en.laws.gradeNoteSix, es.laws.gradeNoteSix, en.laws.gradeNoteRecessAbove, es.laws.gradeNoteRecessAbove]);
    expect(all).not.toMatch(BANNED);
    expect(es.home.proofLawSays).toContain("{date}");
  });
});

describe("grade note", () => {
  const six = { lawFrom: "TK", lawTo: "6", from: "6", to: "6" };
  it("a school whose only recess grade is 6 gets the middle-school PE caveat (§ 49056(c)(2)(C))", () => {
    expect(gradeNoteKey({ id: "recess-punishment" }, six)).toBe("laws.gradeNoteSix");
    expect(en.laws.gradeNoteSix).toContain("§ 51222");
  });
  it("other laws and other grade spans keep the plain note", () => {
    expect(gradeNoteKey({ id: "il-recess" }, { from: "5", to: "5", schoolTo: "8" })).toBe("laws.gradeNoteOne");
    expect(gradeNoteKey({ id: "recess-punishment" }, { from: "K", to: "6" })).toBe("laws.gradeNoteMany");
  });
  it("a California school with grades above 6 says plainly the law covers only its kindergarten to grade 6 recess", () => {
    expect(gradeNoteKey({ id: "recess-punishment" }, { from: "K", to: "6", schoolTo: "8" })).toBe("laws.gradeNoteRecessAbove");
    expect(en.laws.gradeNoteRecessAbove).toContain("kindergarten to grade 6");
    expect(es.laws.gradeNoteRecessAbove).toContain("{schoolTo}");
  });
});
