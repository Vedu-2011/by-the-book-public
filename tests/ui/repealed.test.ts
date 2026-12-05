// /repealed and its notes: every number comes from public-data/live/deadlaw.json, every law quote is in the saved law
// file, and the wording never goes past "still prints a repealed rule".
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RepealedPage from "@/app/(en)/repealed/page";
import { RepealedNote } from "@/components/repealed-note";
import es from "@/messages/es.json";
import {
  CA_REPEAL_ID,
  billOf,
  caRepealTotal,
  newSectionOf,
  repealedForDistrict,
  repealedForSchool,
  repealedHandbooks,
  savedLawQuotes,
} from "@/lib/ui/deadlaw";
import { loadAllResults, loadDeadlaw, loadDeadlawLawText, loadSchool } from "@/lib/ui/data";

const BANNED = /illegal|violat|broke the law|breaks the law|ilegal|viola\b|infring/i;

const file = loadDeadlaw();
const results = loadAllResults();

describe("deadlaw.json → the /repealed numbers", () => {
  it("loads the published file and its California total", () => {
    expect(file).not.toBeNull();
    const total = caRepealTotal(file)!;
    expect(total.handbooks).toBe(file!.rows.filter((r) => r.citationId === CA_REPEAL_ID).length);
    expect(total.handbooks).toBeGreaterThan(0);
  });

  it("finds the schools for every handbook, as many as the file says", () => {
    const list = repealedHandbooks(file, CA_REPEAL_ID, results, loadSchool);
    expect(list).toHaveLength(caRepealTotal(file)!.handbooks);
    for (const item of list) expect(item.schools).toHaveLength(item.row.schools);
    const schools = new Set(list.flatMap((i) => i.schools.map((s) => s.cds)));
    expect(schools.size).toBe(caRepealTotal(file)!.schools);
  });

  it("puts the handbooks that state the old rule first", () => {
    const list = repealedHandbooks(file, CA_REPEAL_ID, results, loadSchool);
    const firstListOnly = list.findIndex((i) => !i.row.printsRule);
    expect(list.slice(firstListOnly).every((i) => !i.row.printsRule)).toBe(true);
  });

  it("links a district handbook used across one district to the district, not one school", () => {
    const list = repealedHandbooks(file, CA_REPEAL_ID, results, loadSchool);
    const many = list.find((i) => i.schools.length > 1)!;
    expect(many.district?.name).toBe(many.schools[0].district);
  });

  it("matches school and district pages to their handbooks", () => {
    const row = file!.rows[0];
    const result = results.find((r) => r.docs.some((d) => d.id === row.handbookId))!;
    expect(repealedForSchool(file, result).map((r) => r.handbookId)).toContain(row.handbookId);
    const other = results.find((r) => !file!.rows.some((x) => r.docs.some((d) => d.id === x.handbookId)))!;
    expect(repealedForSchool(file, other)).toEqual([]);
    expect(repealedForDistrict(file, [result, other]).map((r) => r.handbookId)).toContain(row.handbookId);
    expect(repealedForSchool(null, result)).toEqual([]);
  });

  it("reads the bill and the new section out of the file's own words", () => {
    const total = caRepealTotal(file)!;
    expect(billOf(total)).toBe("SB 291, Chapter 863, Statutes of 2023");
    expect(newSectionOf(total)).toBe("Education Code § 49056");
  });
});

describe("law quotes", () => {
  it("are all word for word in engine/laws/edc-44807-5-repealed.md", () => {
    const quotes = savedLawQuotes(loadDeadlawLawText(CA_REPEAL_ID));
    for (const q of Object.values(quotes)) expect(q).not.toBeNull();
  });

  it("are left out when the saved file does not have them", () => {
    expect(Object.values(savedLawQuotes("something else"))).toEqual([null, null, null, null]);
    expect(Object.values(savedLawQuotes(null))).toEqual([null, null, null, null]);
  });
});

describe("/repealed page", () => {
  it("renders every handbook with the may-be-updated line", () => {
    const html = renderToStaticMarkup(createElement(RepealedPage));
    const total = caRepealTotal(file)!;
    expect(html.match(/data-testid="repealed-row"/g)).toHaveLength(total.handbooks);
    expect(html).toContain("This handbook may have been updated since the date shown.");
    expect(html).toContain(`${total.handbooks} California handbooks, used by ${total.schools} schools`);
    // Our own words never go past "still prints a repealed rule" (handbook quotes are the schools' words).
    const ours = html.replace(/<blockquote[\s\S]*?<\/blockquote>/g, "");
    expect(ours).not.toMatch(BANNED);
    expect(html).toContain('lang="es"'); // a Spanish handbook is quoted in Spanish
  });

  // React's per-request cache (which carries setLang) is not active outside a server render, so the Spanish page is
  // checked through its strings here and in the browser by the e2e test.
  it("has Spanish in usted form without the banned words", () => {
    const text = JSON.stringify(es.repealed);
    expect(text).not.toMatch(BANNED);
    expect(es.repealed.mayUpdated).toBe("Es posible que este manual se haya actualizado después de la fecha indicada.");
  });
});

describe("school and district note", () => {
  it("names the old section and links that handbook's card on /repealed", () => {
    const row = file!.rows[0];
    const html = renderToStaticMarkup(createElement(RepealedNote, { rows: [row], totals: file!.totals, scope: "school" }));
    expect(html).toContain("Education Code § 44807.5");
    expect(html).toContain(`/repealed#handbook-${row.handbookId}`);
    expect(html).toContain("may have been updated since the date shown");
    expect(html).not.toMatch(BANNED);
  });

  it("shows nothing for a school with no such handbook", () => {
    expect(renderToStaticMarkup(createElement(RepealedNote, { rows: [], totals: file!.totals, scope: "district" }))).toBe("");
  });
});
