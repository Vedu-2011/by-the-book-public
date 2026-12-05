// The time machine's "before the law" date for a grade-band law (Education Code 48900(k), the defiance card).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lawStartOf } from "@/engine/archive/timeline";
import { RuleCardSchema } from "@/lib/schema";

const card = (id: string) => RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../../engine/cards", `${id}.json`), "utf8")));

describe("law start by grade band", () => {
  const defiance = card("defiance-suspension");
  it("a K-8 school: the K-3 ban started Jan 1, 2015 (AB 420), so nothing from 2019 is 'before the law'", () => {
    expect(lawStartOf(defiance, [[0, 8]])).toBe("2015-01-01");
  });
  it("a grade 6-8 school: July 1, 2020 (SB 419)", () => expect(lawStartOf(defiance, [[6, 8]])).toBe("2020-07-01"));
  it("a high school: July 1, 2024 (today's 48900(k)(4))", () => expect(lawStartOf(defiance, [[9, 12]])).toBe("2024-07-01"));
  it("a district file for a high school and a K-5 school: the earliest start of any of them", () => {
    expect(lawStartOf(defiance, [[9, 12], [0, 5]])).toBe("2015-01-01");
  });
  it("no grades known: the earliest band", () => expect(lawStartOf(defiance)).toBe("2015-01-01"));
  it("Illinois play time starts with P.A. 102-357 (Aug 13, 2021), not the 2025 renumbering", () => {
    expect(lawStartOf(card("il-recess"))).toBe("2021-08-13");
  });
  it("California recess: July 1 of 2024-25 (49056(a))", () => expect(lawStartOf(card("recess-punishment"))).toBe("2024-07-01"));
});
