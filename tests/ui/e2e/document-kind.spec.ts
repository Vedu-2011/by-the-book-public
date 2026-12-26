// What a school page says about the document that was read, at 375 and 1440 px, on the live data.
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { School, SchoolResult } from "@/lib/schema";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { docsWithFindings, otherDocumentScope, schoolClaim } from "@/lib/ui/document-kind";

const LIVE = path.join(process.cwd(), "public-data/live");
const read = (dir: string): SchoolResult[] =>
  fs.readdirSync(path.join(LIVE, dir)).filter((f) => f.endsWith(".json")).sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(LIVE, dir, f), "utf8")) as SchoolResult);
const ca = read("results");
const schools = JSON.parse(fs.readFileSync(path.join(LIVE, "schools.json"), "utf8")) as School[];
const others = (results: SchoolResult[], scope: "school" | "district") =>
  results.find((r) => schoolClaim(r) === "other_document" && otherDocumentScope(r.docs) === scope);
const must = <T,>(value: T | undefined): T => {
  if (value === undefined) throw new Error("no such school in the live data");
  return value;
};
const usual = must(ca.find((r) => r.state === "none_found" && schoolClaim(r) === "handbook"));

async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function saysNotTheHandbook(page: Page, url: string, body: string, m: typeof en, usualBody: string, voice: "we" | "i" = "we"): Promise<void> {
  await page.goto(url);
  await expect(page.locator("main")).toContainText(body);
  await expect(page.locator("main")).toContainText(m.docKind.docsLabel);
  await expect(page.locator("main")).toContainText(m.docKind.lawsIntro[voice]);
  await expect(page.locator("main")).not.toContainText(usualBody);
  await expect(page.locator("main")).not.toContainText(m.laws.checkIntro);
  await noSideScroll(page);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${test.info().title.replace(/\W+/g, "-")}-${test.info().project.name}.png`), fullPage: true });
}

for (const scope of ["school", "district"] as const) {
  for (const [lang, m, base] of [["en", en, ""], ["es", es as typeof en, "/es"]] as const) {
    test(`CA, a document from the ${scope} website (${lang})`, async ({ page }) => {
      const { cds } = must(others(ca, scope));
      await saysNotTheHandbook(page, `${base}/school/${cds}`, m.docKind.otherBody.we[scope], m, m.school.noneBody);
      const description = await page.locator('meta[name="description"]').getAttribute("content");
      const { name, district } = must(schools.find((s) => s.cds === cds));
      expect(description).toBe(m.docKind.metaOther[scope].replace("{school}", name).replace("{district}", district));
    });
  }
}

for (const state of ["il", "mn", "ok"] as const) {
  test(`${state}, a document that is not the handbook`, async ({ page }) => {
    const results = read(`states/${state}/results`);
    const scope = others(results, "school") ? "school" : "district";
    const { cds } = must(others(results, scope));
    await saysNotTheHandbook(page, `/${state}/school/${cds}`, en.docKind.otherBody.i[scope], en, en[state].noneBody, "i");
  });
}

test("a school whose handbook was read keeps its wording", async ({ page }) => {
  await page.goto(`/school/${usual.cds}`);
  await expect(page.locator("main")).toContainText(en.school.noneBody);
  await expect(page.locator("main")).toContainText(en.school.docsLabel);
  await noSideScroll(page);
});

test("a district page and the API say the handbook was not read", async ({ page, request }) => {
  const { cds, docs } = must(others(ca, "district"));
  await page.goto(`/district/${docs[0].districtCds.slice(0, 7)}`);
  await expect(page.locator("main")).toContainText(en.status.other_document);
  await expect(page.locator("main")).toContainText(en.docKind.districtLine.district);
  await noSideScroll(page);
  const detail = await (await request.get(`/api/v1/schools/${cds}`)).json();
  expect((detail.data ?? detail).handbookStatus).toBe("other_document");
  // The build adds a code to the picture's address, so follow the link the page itself gives.
  const html = await (await request.get(`/school/${cds}`)).text();
  const image = new URL(must(html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]));
  expect((await request.get(image.pathname + image.search)).status()).toBe(200);
});

// The 11 schools whose one finding was taken down (docs/law-audit/hidden-findings-135.json).
const takenDown = (JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/law-audit/hidden-findings-135.json"), "utf8")) as { hidden: { id: string; quote: string }[] }).hidden;
for (const [lang, m, base] of [["en", en, ""], ["es", es as typeof en, "/es"]] as const) {
  test(`the 11 schools with the taken-down finding say it isn't the handbook (${lang})`, async ({ page }) => {
    test.setTimeout(180_000);
    for (const { id, quote } of takenDown) {
      const cds = id.split(":")[0];
      const scope = otherDocumentScope(must(ca.find((r) => r.cds === cds)).docs);
      await saysNotTheHandbook(page, `${base}/school/${cds}`, m.docKind.otherBody.we[scope], m, m.school.noneBody);
      await expect(page.locator("main")).not.toContainText(quote.slice(0, 40));
    }
  });
}

test("a school whose finding waits for a person still shows it", async ({ page }) => {
  const kinds = JSON.parse(fs.readFileSync(path.join(process.cwd(), "lib/ui/document-kinds.json"), "utf8")).kinds;
  const held = ca.find((r) => [...docsWithFindings(r.findings)].some((id) => id in kinds));
  test.skip(!held, "no published finding on a listed file");
  const finding = must(must(held).findings.find((f) => f.status !== "hidden"));
  await page.goto(`/school/${must(held).cds}`);
  await expect(page.locator("main")).toContainText(finding.quote.slice(0, 40));
});

for (const [lang, base] of [["en", ""], ["es", "/es"]] as const) {
  test(`/check on a saved file that isn't a handbook calls it a file (${lang})`, async ({ page }) => {
    const m = lang === "en" ? en : es;
    const { docs } = must(others(ca, "district"));
    await page.goto(`${base}/check`);
    await page.locator("input[name=url]").fill(must(docs.find((d) => d.textStatus === "ok")).url);
    await page.keyboard.press("Enter");
    const answer = page.locator('section[aria-labelledby="result"]');
    await expect(answer).toContainText(m.check.noneBodyFile);
    await expect(answer).not.toContainText(m.check.noneBody);
    await noSideScroll(page);
  });
}
