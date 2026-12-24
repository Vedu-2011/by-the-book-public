import { describe, expect, it } from "vitest";
import { parseAnswers, statuteText } from "@/scripts/census-test-keys";
import { publicWording } from "@/scripts/census-test-score";

const rows = [{ id: "a1", text: "No recess for late homework.", page: "3" }, { id: "b2", text: "Recess is 20 minutes.", page: "4" }];

describe("census test answer parsing", () => {
  it("maps both prompt styles to conflict / not / unclear", () => {
    const text = 'Here: [{"id":"a1","answer":"conflict","words":"No recess","why":"x"},{"id":"b2","label":"cannot tell","words":"","why":"y"}]';
    expect(parseAnswers(text, rows).map((a) => a.label)).toEqual(["conflict", "unclear"]);
  });

  it("refuses an answer that skips a row", () => {
    expect(() => parseAnswers('[{"id":"a1","label":"not"}]', rows)).toThrow(/missing/);
  });

  it("refuses an unknown label", () => {
    expect(() => parseAnswers('[{"id":"a1","label":"maybe"},{"id":"b2","label":"not"}]', rows)).toThrow(/bad label/);
  });
});

describe("statuteText", () => {
  it("keeps only the quoted law lines of the guide's law section", () => {
    const guide = "# Guide\n## The law\nIntro line.\n> (a) No recess detention.\n> (b) Except harm.\n\n**conflict** means ...\n> not this";
    expect(statuteText(guide)).toBe("(a) No recess detention.\n(b) Except harm.");
  });
});

describe("publicWording", () => {
  it("is null when the gate failed", () => {
    expect(publicWording(false, 28, [28, 27])).toBeNull();
  });

  it("names the hidden passages and what each key decided", () => {
    expect(publicWording(true, 52, [51, 48])).toBe("Tested on 52 hidden passages against 2 AI answer keys; the keys decided 51 and 48 of them.");
  });
});
