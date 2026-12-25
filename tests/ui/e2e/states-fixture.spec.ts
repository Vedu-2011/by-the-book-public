// TEST-ONLY: the site with the Illinois fixture (tests/ui/fixtures/illinois.ts), made-up schools. Skips otherwise:
//   npx tsx tests/ui/fixtures/illinois.ts <out> on      (or "draft")
//   BTB_PUBLIC_DATA=<out>/public-data BTB_ENGINE_DIR=<out>/engine npm run build && … next start -p 3012
//   IL_FIXTURE=on BASE_URL=http://localhost:3012 npx playwright test states-fixture
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  IL_DISTRICT_A,
  IL_INDEX,
  IL_SCHOOLS,
  SCHOOL_FOUND,
  SCHOOL_NO_HANDBOOK,
  SCHOOL_NONE,
  ilCard,
  ilFixtureQuote,
} from "../fixtures/illinois";

const mode = process.env.IL_FIXTURE ?? "";
test.skip(mode !== "on" && mode !== "draft", "needs the Illinois fixture build (IL_FIXTURE=on|draft)");

const card = ilCard(true) as unknown as { title: string; law: { cite: string; url: string } };
const nameOf = (cds: string) => IL_SCHOOLS.find((s) => s.cds === cds)?.name ?? "";

async function noSeriousAxe(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

test.describe("card on", () => {
  test.skip(() => mode !== "on", "IL_FIXTURE=on only");

  test("Illinois school: the quote, the Illinois law slip, 'appears to conflict with Illinois law'", async ({
    page,
  }) => {
    await page.goto(`/il/school/${SCHOOL_FOUND}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(nameOf(SCHOOL_FOUND));
    await expect(page.locator("main header").first()).toContainText("Illinois");
    await expect(page.getByText("appears to conflict with Illinois law").first()).toBeVisible();
    await expect(page.getByText(ilFixtureQuote()).first()).toBeVisible();
    const group = page.locator(`section[aria-labelledby='law-il-recess']`);
    await expect(group).toContainText(card.law.cite);
    await expect(group).toContainText("withholding of play time");
    await expect(page.locator("body")).not.toContainText(/illegal|violates|broke the law/i);
    const checked = page.locator("section[aria-labelledby='laws-checked'] li");
    await expect(checked).toHaveCount(1);
    await expect(checked.first()).toContainText(card.title);
    await noSeriousAxe(page);
  });

  test("/il: counts from the Illinois index, per-law count, law slip and county map", async ({ page }) => {
    await page.goto("/il");
    await expect(page.locator("#il-counts")).toContainText(
      `I pulled the text from ${IL_INDEX.counts.handbooksRead} Illinois school documents.`,
    );
    await expect(page.locator("#il-counts")).toContainText("1 has a rule that appears to conflict with Illinois law.");
    await expect(page.getByRole("heading", { name: "The Illinois law I check" })).toBeVisible();
    await expect(page.locator("blockquote").first()).toContainText("(e) All public schools shall prohibit");
    await expect(page.locator("svg path")).toHaveCount(102);
    await expect(page.getByRole("row", { name: /Cook/ })).toBeVisible();
    await noSeriousAxe(page);
  });

  test("home: both states, and the headline adds them up", async ({ page }) => {
    await page.goto("/");
    const il = page.getByTestId("state-IL");
    await expect(il).toContainText("Text pulled from 2 documents");
    await expect(il).toContainText("1 appears to conflict");
    const caRead = Number(
      (await page.getByTestId("state-CA").innerText()).match(/Text pulled from ([\d,]+) documents/)?.[1].replace(/,/g, ""),
    );
    const headline = page.getByRole("heading", { level: 1 }).locator("..");
    await expect(headline).toContainText((caRead + IL_INDEX.counts.handbooksRead).toLocaleString("en-US"));
  });

  test("search finds an Illinois school and opens its Illinois page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("searchbox").fill("Prairie Lark");
    const hit = page.getByTestId("search-results").locator("li").first();
    await expect(hit).toContainText("Illinois");
    await hit.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/il/school/${SCHOOL_FOUND}$`));
  });

  test("Illinois district lists its schools with their status", async ({ page }) => {
    await page.goto(`/il/district/${IL_DISTRICT_A}`);
    await expect(
      page.getByRole("link", { name: new RegExp(nameOf(SCHOOL_NONE).replace(/[()]/g, "\\$&")) }),
    ).toBeVisible();
    await expect(page.locator("main")).toContainText("Cook County");
    await noSeriousAxe(page);
  });

  test("the Illinois rule page counts Illinois handbooks and quotes subsection (e)", async ({ page }) => {
    await page.goto("/rule/il-recess");
    await expect(page.locator("body")).toContainText("1 document has a clear match for this rule.");
    await expect(page.locator("body")).toContainText(
      "(e) All public schools shall prohibit the withholding of play time",
    );
    await noSeriousAxe(page);
  });

  test("/story: the Illinois step after California's numbers has Illinois counts, the quote and the 105 ILCS slip", async ({
    page,
  }) => {
    await page.goto("/story");
    const step = page.locator("section", { has: page.locator("#story-illinois") });
    await expect(step).toContainText(`I pulled the text from ${IL_INDEX.counts.handbooksRead} Illinois school documents.`);
    await expect(step).toContainText("1 has a rule that appears to conflict with Illinois law.");
    await expect(step).toContainText(ilFixtureQuote());
    await expect(step).toContainText(card.law.cite);
    await expect(step).toContainText("(e) All public schools shall prohibit the withholding of play time");
    await expect(step).not.toContainText(/Education Code/);
    // Right after California's steps: its numbers, then its second law's example when that law is on.
    const order = await page.locator("[data-slide] h2[id]").evaluateAll((hs) => hs.map((h) => h.id));
    const californiaEnd = Math.max(order.indexOf("story-numbers"), order.indexOf("story-defiance"));
    expect(order.indexOf("story-illinois")).toBe(californiaEnd + 1);
    await noSeriousAxe(page);
  });

  test("home map colours Illinois once it is live", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-testid=us-map] path[data-state="IL"]')).toHaveAttribute("data-live", "true");
  });

  test("each state page has its own share image, and it loads", async ({ page, request }) => {
    for (const url of ["/map", "/il", `/il/school/${SCHOOL_FOUND}`, "/es/il", `/es/il/school/${SCHOOL_FOUND}`]) {
      await page.goto(url);
      const image = await page.locator('meta[property="og:image"]').first().getAttribute("content");
      expect(image, url).toBeTruthy();
      const own = new URL(image as string);
      expect(own.pathname.replace(/^\/es/, "")).toMatch(new RegExp(`^${url.replace(/^\/es/, "")}/opengraph-image`));
      const response = await request.get(own.pathname + own.search);
      expect(response.status(), url).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/png");
    }
  });

  test("Spanish Illinois school page passes axe", async ({ page }) => {
    await page.goto(`/es/il/school/${SCHOOL_NO_HANDBOOK}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await noSeriousAxe(page);
  });
});

test.describe("card draft", () => {
  test.skip(() => mode !== "draft", "IL_FIXTURE=draft only");

  test("/story says Illinois: coming soon, with no Illinois quote or count", async ({ page }) => {
    await page.goto("/story");
    const step = page.locator("section", { has: page.locator("#story-illinois") });
    await expect(step.getByRole("heading", { name: "Illinois: coming soon" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(ilFixtureQuote());
    await expect(step).not.toContainText(/ILCS|I read \d/);
    await page.goto("/");
    await expect(page.locator('[data-testid=us-map] path[data-state="IL"]')).toHaveAttribute("data-live", "false");
  });

  test("school and state pages say coming soon and never show the quote", async ({ page }) => {
    for (const url of ["/il", `/il/school/${SCHOOL_FOUND}`, `/il/district/${IL_DISTRICT_A}`, "/"]) {
      await page.goto(url);
      await expect(page.locator("body")).not.toContainText(ilFixtureQuote());
      await expect(page.locator("body")).toContainText("Coming soon");
    }
  });
});
