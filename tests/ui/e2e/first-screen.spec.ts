// The 15-second first screen (prompts/first-screen-claude-b.md), checked in a real browser at 1440×900 and on a phone,
// plus the mock-judge fixes that live on other pages. Numbers come from the published files, never typed here.
import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";

const live = (file: string) => JSON.parse(readFileSync(path.join(process.cwd(), "public-data", "live", file), "utf8"));
const baseline = live("baseline.json") as {
  handbooks: { rows: { system: string; foundKnown: number; ofKnown: number; flagsOnClean: number; ofClean: number }[] };
};
const row = (system: string) => baseline.handbooks.rows.find((r) => r.system === system)!;

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("laptop 1440×900: result, numbers, the school's page, the law and both buttons show without scrolling", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "laptop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toContainText("school handbooks print a rule that appears to conflict with state law.");
  await expect(h1).not.toContainText("?");
  for (const target of [
    h1,
    page.getByTestId("home-tiles"),
    page.getByTestId("first-proof-meta"),
    page.getByTestId("first-proof-pdf"),
    page.getByRole("link", { name: "See all findings" }),
  ]) {
    const box = await target.boundingBox();
    expect(box, await target.innerText()).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  }
  // Polish 2: the example is the school in lib/ui/home-example.ts (page 19), checked by school code, not by name.
  await expect(page.getByTestId("first-proof-meta").locator(`a[href="/school/${HOME_EXAMPLE_CDS}"]`)).toHaveCount(1);
  await expect(page.getByTestId("first-proof-meta").locator('a[href^="/district/"]')).toHaveCount(1);
  await expect(page.getByTestId("first-proof-pdf")).toHaveAttribute("href", /#page=19$/);
  await expect(page.getByTestId("first-proof")).toContainText(
    "This is what the posted handbook says, not what the school does.",
  );
});

test("phone: two-line headline, both numbers, the page, one line of law and a check-it-yourself button", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  const lines = await h1.evaluate((el) => {
    const shown = [...el.children].find((c) => getComputedStyle(c).display !== "none")!;
    return Math.round(shown.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
  });
  expect(lines).toBeLessThanOrEqual(2);
  await expect(page.getByTestId("home-phone-line")).toBeVisible();
  await expect(page.getByTestId("first-proof-law-line")).toBeVisible();
  // The laptop label is in the same link but hidden (display: none), so read what is shown.
  expect(await page.getByTestId("first-proof-pdf").innerText()).toBe("Check it yourself");
  await expect(page.getByTestId("home-tiles")).toBeHidden();
});

test("nothing on the first screen moves by itself", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  expect(running).toBe(0);
});

test("the live-check box and both samples go to /check", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Handbook link" }).fill("https://example.org/handbook.pdf");
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page).toHaveURL(/\/check\?url=https%3A%2F%2Fexample\.org%2Fhandbook\.pdf/);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "A handbook with a match" })).toHaveAttribute("href", "/check?example=clear");
  await expect(page.getByRole("link", { name: "A clean handbook" })).toHaveAttribute("href", "/check?example=clean");
});

test("the chatbot strip says both numbers from baseline.json", async ({ page }) => {
  await page.goto("/");
  const strip = page.getByTestId("chatbot-strip");
  const bot = row("plain-ai-with-law");
  const btb = row("by-the-book");
  await expect(strip).toContainText(`${bot.foundKnown} of ${bot.ofKnown}`);
  await expect(strip).toContainText(`${bot.flagsOnClean} of ${bot.ofClean}`);
  await expect(strip).toContainText(`${btb.flagsOnClean} of ${btb.ofClean}`);
  await expect(strip).toContainText("We only show what anyone can check on the school's own page.");
});

for (const route of ["/", "/judges", "/es", "/es/judges"]) {
  test(`${route}: zero accessibility errors`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await noAxeErrors(page);
  });
}

test("/accuracy opens the accuracy test on /method", async ({ page }) => {
  await page.goto("/accuracy");
  await expect(page).toHaveURL(/\/method#accuracy$/);
  await expect(page.locator("#accuracy")).toBeVisible();
  await expect(page.getByTestId("key-maker").first()).toBeVisible();
  await expect(page.getByTestId("cost-ca")).toContainText("California");
});

test("/data lists the Illinois files", async ({ page, request }) => {
  await page.goto("/data");
  for (const file of ["/data/il-results.json", "/data/il-schools.json", "/data/il-index.json"]) {
    await expect(page.locator(`a[href="${file}"]`)).toBeVisible();
    expect((await request.get(file)).ok()).toBeTruthy();
  }
});

test("a school a law only partly covers says which grades", async ({ page }) => {
  // Parkside Middle School, Peru ESD 124 (grades 5–8) under Illinois's K–5 recess law.
  await page.goto("/il/school/350501240021001");
  await expect(page.getByTestId("grade-note")).toHaveText("This law covers grades K–5; this school has grade 5.");
});

test("search results name the district first", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("Capri");
  await expect(page.getByTestId("search-district").first()).toBeVisible();
  await expect(page.getByTestId("search-results")).toContainText("Campbell Union");
});

test("a finding with saved copies shows the dated time row, each mark a link to its copy", async ({ page }) => {
  await page.goto("/school/01611430141655");
  const row = page.getByTestId("time-row").first();
  await expect(row).toContainText("Earliest copy we found");
  await expect(row.locator('a[href^="https://web.archive.org/web/"]').first()).toBeVisible();
  await expect(row).not.toContainText(/fixed|origin/i);
});

test("a card with the fuller saved-copies box shows no second, shorter time row", async ({ page }) => {
  await page.goto("/school/43693936046536");
  const card = page.locator("article").filter({ has: page.locator("#saved-copies") });
  await expect(card.locator("#saved-copies")).toBeVisible();
  await expect(card.getByTestId("time-row")).toHaveCount(0);
});

test("/method puts the honest range next to small test counts", async ({ page }) => {
  await page.goto("/method");
  await expect(page.getByTestId("small-test-range").first()).toContainText("With a test this small");
  await noAxeErrors(page);
});

test("the home page says who it is for, under the headline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-for")).toHaveText("For families reading a school handbook without a lawyer.");
});
