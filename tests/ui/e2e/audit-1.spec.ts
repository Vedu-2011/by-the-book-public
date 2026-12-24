// Audit 1 fixes (docs/AUDIT-1.md, prompts/audit-fixes-claude-b.md): the school list waits for the visitor, the nav
// doesn't prefetch /map or /method, the story deck shows a focus ring, and only the font files in use load.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home does not download the school list until the search box is used", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(new URL(r.url()).pathname + new URL(r.url()).search));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(requested.filter((u) => u.startsWith("/search-index.json"))).toEqual([]);

  const search = page.getByRole("searchbox");
  await expect(search).toHaveAttribute("data-ready", "false");
  await search.focus();
  await expect(search).toHaveAttribute("data-ready", "true");
  await search.fill("elementary");
  await expect(page.getByTestId("search-results").locator("li").first()).toBeVisible();
  await search.fill("elementary school");
  expect(requested.filter((u) => u.startsWith("/search-index.json"))).toHaveLength(1);
});

test("typing before the list arrives still finds schools", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").pressSequentially("elementary");
  await expect(page.getByTestId("search-results").locator("li").first()).toBeVisible();
});

test("if the school list fails to load, using the box again retries it", async ({ page }) => {
  let calls = 0;
  await page.route("**/search-index.json", async (route) => {
    calls += 1;
    if (calls === 1) await route.fulfill({ status: 503, body: "" });
    else await route.continue();
  });
  await page.goto("/");
  // Start awake: React repeats a focus from before the page woke up, and that counts as using the box again.
  await page.waitForLoadState("networkidle");
  const search = page.getByRole("searchbox");
  await search.fill("elementary");
  await expect(page.getByText("The school list didn't load", { exact: false }).first()).toBeVisible();
  await search.fill("elementary school");
  await expect(search).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("search-results").locator("li").first()).toBeVisible();
  expect(calls).toBe(2);
});

test("the nav does not prefetch /map or /method, and they still open", async ({ page }) => {
  const rsc: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("_rsc=")) rsc.push(new URL(r.url()).pathname);
  });
  await page.goto("/check");
  await page.waitForLoadState("networkidle");
  expect(rsc).not.toContain("/map");
  expect(rsc).not.toContain("/method");
  await page.getByRole("navigation").first().getByRole("link", { name: "Map" }).click();
  await expect(page).toHaveURL(/\/map$/);
});

test("the story deck shows a visible focus ring when it takes focus", async ({ page }) => {
  await page.goto("/story");
  const deck = page.getByRole("region").first();
  await expect(deck).toBeFocused();
  const outline = await deck.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThanOrEqual(2);
  // Same rule set as the audit (WCAG 2.0/2.1 A + AA).
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations).toEqual([]);
});

test("only the fonts in use load: no italic quote font", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".woff2")) fonts.push(r.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(fonts.length).toBeLessThanOrEqual(2);
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.style === "italic").length)).toBe(0);
});
