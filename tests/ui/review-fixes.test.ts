// Judge review fixes (docs/REVIEW-1.md): share-image base URL, rebuilt handbook titles with a file line,
// and "whose handbook" on every result. Real examples come from the published data, not typed by hand.
import { describe, expect, it } from "vitest";
import { loadAllResults, loadResult } from "@/lib/ui/data";
import { handbookTitle, whoseHandbook, yearIn } from "@/lib/ui/doc-title";
import { PREVIEW_URL, PRODUCTION_URL, siteUrl } from "@/lib/ui/site-url";

describe("siteUrl (metadataBase for og:image / twitter:image)", () => {
  it("is production by default, the next alias on previews, and SITE_URL when set", () => {
    expect(siteUrl({}).href).toBe(`${PRODUCTION_URL}/`);
    expect(siteUrl({ VERCEL_ENV: "production" }).href).toBe(`${PRODUCTION_URL}/`);
    expect(siteUrl({ VERCEL_ENV: "preview" }).href).toBe(`${PREVIEW_URL}/`);
    expect(siteUrl({ SITE_URL: "https://example.org", VERCEL_ENV: "preview" }).href).toBe("https://example.org/");
  });

  it("never answers localhost, even when told to", () => {
    for (const SITE_URL of ["http://localhost:3000", "https://localhost:3012", "https://127.0.0.1", "not a url"]) {
      expect(siteUrl({ SITE_URL }).hostname).not.toMatch(/localhost|127\.0\.0\.1/);
    }
  });
});

describe("handbook titles (review item 3)", () => {
  // The Rosemary school page from the review: four handbooks, two of them saved under raw file names.
  const rosemary = loadResult("43693936046676");
  const docs = rosemary?.docs ?? [];
  const byRaw = (test: RegExp) => docs.find((d) => test.test(d.title));

  it("has the review's examples in the data", () => {
    expect(docs.length).toBeGreaterThanOrEqual(3);
  });

  it("rebuilds a Word file name as '<year> Parent Handbook' and keeps the real file name", () => {
    const word = byRaw(/^Microsoft Word - /);
    expect(word).toBeDefined();
    const shown = handbookTitle(word, "en");
    expect(shown.title).toBe(`${word!.schoolYear} Parent Handbook`);
    expect(shown.file).toMatch(/\.pdf$/);
  });

  it("rebuilds a bare file name the same way", () => {
    const bare = byRaw(/^parent-handbook_.*\.pdf$/);
    expect(bare).toBeDefined();
    expect(handbookTitle(bare, "en")).toEqual({ title: "2023-24 Parent Handbook", file: bare!.title });
  });

  it("keeps a real title as it is, with no file line", () => {
    const real = byRaw(/Parent\/Guardian Handbook$/);
    expect(handbookTitle(real, "en")).toEqual({ title: real!.title, file: null });
  });

  it("replaces a page title that is just the district's name", () => {
    const page = docs.find((d) => !/handbook|\.pdf|Microsoft/i.test(d.title));
    expect(page).toBeDefined();
    expect(handbookTitle(page, "en").title).toMatch(/^\d{4}-\d\d (Parent|School) Handbook$/);
  });

  it("no published handbook shows a file name, app prefix or underscores", () => {
    let checked = 0;
    for (const result of loadAllResults())
      for (const doc of result.docs ?? []) {
        const { title } = handbookTitle(doc, "en");
        expect(title, doc.title).not.toMatch(/^Microsoft|\.(pdf|docx?|pptx?|html?)$|_|Google Docs$/i);
        expect(title.length).toBeGreaterThan(3);
        checked++;
      }
    expect(checked).toBeGreaterThan(1000);
  });

  it("finds the school year in file names", () => {
    expect(yearIn("2026-2027CabrilloFamilyHandbook_1.pdf")).toBe("2026-27");
    expect(yearIn("2026_27ParentHandbookEngFINAL6_26.pdf")).toBe("2026-27");
    expect(yearIn("Handbook-21-22.pdf")).toBe("2021-22");
    expect(yearIn("StudentTechnologyHandbook2025.pdf")).toBeNull();
    expect(yearIn("Policy 5-27-26")).toBeNull();
  });

  it("names the kind of document and marks Spanish copies", () => {
    const make = (title: string, lang = "en") => handbookTitle({ title, url: "", schoolYear: null, lang }, "en").title;
    expect(make("2026-2027PARENTSRIGHTSHANDBOOKFINAL-ENG.pdf")).toBe("2026-27 Annual Notice to Parents");
    expect(make("26-27StudentHandbook_1.pdf")).toBe("2026-27 Student Handbook");
    expect(make("FamilyInformationHandbook-2024-Spanish.pdf", "es")).toBe("Family Handbook (Spanish)");
    expect(make("PowerPoint Presentation")).toBe("School Handbook");
    expect(make("")).toBe("student handbook");
  });

  it("keeps the real file name from the link when a page title is rebuilt", () => {
    const doc = {
      title: "PowerPoint Presentation",
      url: "https://example.org/docs/Handbook%2026-27.pdf",
      schoolYear: null,
    };
    expect(handbookTitle(doc, "en")).toEqual({ title: "2026-27 School Handbook", file: "Handbook 26-27.pdf" });
  });

  it("works in Spanish", () => {
    const word = byRaw(/^Microsoft Word - /);
    expect(handbookTitle(word, "es").title).toContain(word!.schoolYear!);
  });
});

describe("whose handbook (review item 4)", () => {
  it("says the school's own handbook or the district's, by name", () => {
    expect(whoseHandbook({ scope: "school" }, "Example District", "en")).toBe("From the school's own handbook.");
    expect(whoseHandbook({ scope: "district" }, "Example District", "en")).toBe(
      "From the Example District handbook this school uses.",
    );
  });
});
