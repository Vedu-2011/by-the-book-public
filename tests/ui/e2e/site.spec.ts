import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { formatDate, liveCases, liveCountyCount, liveIndex, ruleFor } from "./live-data";

const clearFinding = liveCases.clear.result.findings.find(
  (finding) => finding.status === "open" && finding.level === "clear" && /^https?:\/\//i.test(finding.sourceUrl),
)!;
const clearDoc = liveCases.clear.result.docs.find((doc) => doc.id === clearFinding.docId)!;
const clearRule = ruleFor(clearFinding.ruleId);
const PAGES = [
  { name: "home", path: "/" },
  { name: "school-clear", path: `/school/${liveCases.clear.school.cds}` },
  { name: "school-possible", path: `/school/${liveCases.possible.school.cds}` },
  { name: "school-no-handbook", path: `/school/${liveCases.noHandbook.school.cds}` },
  { name: "school-no-finding", path: `/school/${liveCases.noneFound.school.cds}` },
  { name: "district", path: `/district/${liveCases.district.code}` },
  { name: "rule-recess", path: "/rule/recess-punishment" },
  { name: "rule-defiance", path: "/rule/defiance-suspension" },
  { name: "method", path: "/method" },
  { name: "data", path: "/data" },
  { name: "map", path: "/map" },
  { name: "check", path: "/check" },
];
const BANNED = [/illegal/i, /violat/i, /broke the law/i, /breaking the law/i];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const { name, path } of PAGES) {
  test(`${name}: no banned wording, serious axe issues, or sideways scroll`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    const body = await page.locator("body").innerText();
    for (const pattern of BANNED) expect(body).not.toMatch(pattern);

    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const serious = violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(
      serious.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`),
    ).toEqual([]);
    await noSidewaysScroll(page);
    expect(errors).toEqual([]);
  });
}

test("home counts match the live index", async ({ page, request }) => {
  const response = await request.get("/data/index.json");
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  expect(payload.source).toBe("live");
  expect(payload.index.counts).toEqual(liveIndex.counts);

  await page.goto("/");
  // The headline and the numbers under it add up every live state (the tiles on a laptop, one line on a phone).
  const others = (["il", "mn", "ok"] as const).map(stateCounts);
  const total = (k: "handbooksRead" | "handbooksWithConflict") =>
    (liveIndex.counts[k] + others.reduce((n, c) => n + c[k], 0)).toLocaleString("en-US");
  const read = total("handbooksRead");
  const conflict = total("handbooksWithConflict");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(conflict);
  const numbers = page.getByTestId("home-tiles").or(page.getByTestId("home-phone-line"));
  await expect(numbers.filter({ visible: true })).toContainText(read);
  await expect(numbers.filter({ visible: true })).toContainText(conflict);
});

/** A state's counts when it is live (its data published and its card switched on), else zero. */
function stateCounts(state: "il" | "mn" | "ok"): { handbooksRead: number; handbooksWithConflict: number } {
  const index = path.join(process.cwd(), `public-data/live/states/${state}/index.json`);
  const card = path.join(process.cwd(), `engine/cards/${state}-recess.json`);
  const on = existsSync(card) && (JSON.parse(readFileSync(card, "utf8")) as { status: string }).status === "on";
  if (!on || !existsSync(index)) return { handbooksRead: 0, handbooksWithConflict: 0 };
  return (
    JSON.parse(readFileSync(index, "utf8")) as { counts: { handbooksRead: number; handbooksWithConflict: number } }
  ).counts;
}

test("search finds a live school and opens its page", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await search.focus(); // the school list loads on focus (audit P1)
  await expect(search).toHaveAttribute("data-ready", "true");
  await search.fill(liveCases.clear.school.name);
  const schoolLink = page.locator(`[data-testid="search-results"] a[href="/school/${liveCases.clear.school.cds}"]`);
  await expect(schoolLink).toBeVisible();
  await schoolLink.click();
  await expect(page).toHaveURL(new RegExp(`/school/${liveCases.clear.school.cds}$`));
  await expect(page.getByRole("heading", { level: 1, name: liveCases.clear.school.name })).toBeVisible();
});

test("a clear live school shows the quote, page, source, date read, law and disclaimer", async ({ page }) => {
  await page.goto(`/school/${liveCases.clear.school.cds}`);
  // The same sentence can sit under two laws on one page, so it may show in more than one card.
  await expect(page.getByRole("figure").getByText(clearFinding.quote, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(new RegExp(`Page ${clearFinding.page}(?: of ${clearDoc.pages})?`)).first()).toBeVisible();
  await expect(page.getByText(`Read on ${formatDate(clearDoc.fetchedAt)}`).first()).toBeVisible();

  const sourceLink = page.getByRole("link", { name: "Open the school's file" }).first();
  await expect(sourceLink).toHaveAttribute("href", clearFinding.sourceUrl);
  await expect(
    page.getByText(new RegExp(clearRule.law.cite.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).first(),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: `Read ${clearRule.law.cite}` }).first()).toHaveAttribute(
    "href",
    clearRule.law.url,
  );
  await expect(page.getByText("This is not legal advice.").first()).toBeVisible();
});

test("keyboard only: skip link, search, open a live school, copy the note and reach the report box", async ({
  page,
  browserName,
}, info) => {
  test.skip(info.project.name !== "desktop", "keyboard path runs on desktop");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();

  const search = page.getByRole("searchbox");
  // The search sits under the first screen (the proof, the live check and the chatbot strip come first).
  for (let i = 0; i < 40 && !(await search.evaluate((element) => element === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("data-ready", "true");
  await page.keyboard.type(
    `${liveCases.clear.school.name} ${liveCases.clear.school.city} ${liveCases.clear.school.district}`,
  );
  const schoolLink = page.locator(`[data-testid="search-results"] a[href="/school/${liveCases.clear.school.cds}"]`);
  await expect(schoolLink).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(schoolLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/school/${liveCases.clear.school.cds}$`));
  await expect(page.getByText("This is not legal advice.").first()).toBeVisible();

  const copy = page.getByRole("button", { name: "Copy the note" }).first();
  await copy.focus();
  if (browserName === "chromium") await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copied.").first()).toBeVisible();
  const note = await page.getByRole("textbox", { name: "A note you can send" }).first().inputValue();
  expect(note).toContain("appears to conflict with");
  expect(note).not.toMatch(/illegal|violat|broke the law/i);

  const report = page.getByRole("textbox", { name: "What's wrong?" });
  await report.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Send report" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Write a few words first." })).toBeVisible();
});

test("reduced motion turns off search-result transitions", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("searchbox").fill(liveCases.clear.school.name);
  const link = page.locator(`[data-testid="search-results"] a[href="/school/${liveCases.clear.school.cds}"]`);
  const duration = await link.evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
  await context.close();
});

test("map: keyboard selects a live county and opens its numbers", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "keyboard path runs on desktop");
  await page.goto("/map");
  const counties = page.getByRole("group", { name: /Map of California/ }).getByRole("button");
  await expect(counties).toHaveCount(liveCountyCount);
  await counties.first().focus();
  await page.keyboard.press("Tab");
  await expect(counties.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(counties.nth(1)).toHaveAttribute("aria-pressed", "true");
  const mapPanel = page.locator('[aria-live="polite"]');
  await expect(mapPanel.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(mapPanel.getByRole("heading", { level: 3 })).toBeVisible();
});

test("data page and downloads respond", async ({ request }) => {
  for (const path of ["/data", "/data/findings.csv", "/data/results.json", "/data/schools.json", "/data/index.json"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});
