import { describe, expect, it } from "vitest";
import { englishWords, looksEnglish } from "@/lib/ui/english-words";

describe("looksEnglish", () => {
  it("flags an English sentence", () => {
    expect(looksEnglish("Only clear results count toward the numbers on the home page.")).toBe(true);
  });

  it("passes a Spanish sentence", () => {
    expect(looksEnglish("Solo los resultados claros se suman a las cifras de la página principal.")).toBe(false);
  });

  it("passes the site's own name inside Spanish text", () => {
    expect(englishWords("Así funciona By the Book con cada manual.")).toEqual([]);
  });

  it("passes a school name with one English word", () => {
    expect(looksEnglish("Escuela: Lincoln School of the Arts")).toBe(false);
  });
});

describe("quoted words", () => {
  it("skips a handbook quote inside a Spanish sentence", () => {
    expect(looksEnglish("El manual dice «students who are late will lose their recess» en la página 4.")).toBe(false);
    expect(looksEnglish("La ley dice “the governing board shall not deny recess” y nada más.")).toBe(false);
  });
});
