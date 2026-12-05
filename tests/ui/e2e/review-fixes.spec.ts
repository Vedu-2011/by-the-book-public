// Judge review fixes, checked on the built site: share images point at the live site, /method's count date is the
// published data date, handbook lists show readable titles (real file name on a small line), and each school result
// says whose handbook it came from.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { formatDate, liveCases } from "./live-data";

const { dataDate } = JSON.parse(
  readFileSync(path.join(process.cwd(), "public-data", "live", "index.json"), "utf8"),
) as { dataDate: string };

// The school from the review whose list had raw file names.
const REVIEW_SCHOOL = "43693936046676";

test("og:image and twitter:image are full links to the live site, never localhost", async ({ request }) => {
  for (const path of ["/", `/school/${liveCases.clear.school.cds}`, "/es", "/method"]) {
    const html = await (await request.get(path)).text();
    const images = [...html.matchAll(/<meta (?:property|name)="(?:og:image|twitter:image)" content="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(images.length, path).toBeGreaterThan(0);
    for (const url of images) {
      expect(url).not.toMatch(/localhost|127\.0\.0\.1/);
      expect(url).toMatch(/^https:\/\/getbythebook(-next)?\.vercel\.app\//);
    }
  }
});

test("/method dates the counts with the published data date", async ({ page }) => {
  await page.goto("/method");
  await expect(page.locator("section", { has: page.locator("h2#coverage") })).toContainText(formatDate(dataDate));
});

test("the handbook list shows readable titles and keeps the real file name small", async ({ page }) => {
  await page.goto(`/school/${REVIEW_SCHOOL}`);
  const list = page.locator("section[aria-labelledby='docs']");
  const titles = await list.locator("li > a").allInnerTexts();
  expect(titles.length).toBeGreaterThanOrEqual(3);
  for (const title of titles) expect(title).not.toMatch(/^Microsoft|\.(pdf|docx?)$|_/i);
  await expect(list.getByText(/^File: .+\.pdf$/).first()).toBeVisible();
  expect(await list.innerText()).toMatch(/handbook this school uses|school's own handbook/);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("every school result says whose handbook it came from", async ({ page }) => {
  for (const { school } of [liveCases.clear, liveCases.possible]) {
    await page.goto(`/school/${school.cds}`);
    const facts = page.locator("article figcaption");
    await expect(facts.first()).toBeVisible();
    const count = await facts.count();
    const district = school.district.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (let i = 0; i < count; i++) {
      await expect(facts.nth(i)).toContainText(
        new RegExp(`school's own handbook|${district} handbook this school uses`),
      );
    }
  }
});
