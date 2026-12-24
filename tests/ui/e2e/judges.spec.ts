// /judges: the 60-second path. Numbers come from the published files they link to; each of the four demos opens
// with one click (no typing) and is ready in under 3 seconds; the /check demo runs a published example by itself.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { liveIndex } from "./live-data";

const READY_MS = 3000;
const n = (x: number) => x.toLocaleString("en-US");
// Prof. Black's exact words (quoted with permission, docs/SOURCES.md). The only allowed match of the wording scan.
const EXPERT_QUOTE = "it is possible that no violations occur in practice.";

test("/judges is linked from the footer (English and Spanish) and not from the top nav", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("footer a[href='/judges']")).toHaveCount(1);
  await expect(page.locator("header a[href='/judges']")).toHaveCount(0);
  await page.goto("/es");
  await expect(page.locator("footer a[href='/es/judges']")).toHaveCount(1);
  const res = await page.goto("/es/judges");
  expect(res?.status()).toBe(200);
});

test("/judges numbers match the files they link to, and every file link responds", async ({ page, request }) => {
  await page.goto("/judges");
  const numbers = page.locator("section[aria-labelledby=numbers]");
  // Every state's own counts file, added up (California's index.json plus Illinois, Minnesota and Oklahoma).
  const others = await Promise.all(
    ["il", "mn", "ok"].map(async (s) => (await (await request.get(`/data/${s}-index.json`)).json()).index),
  );
  const add = (k: "handbooksRead" | "handbooksWithConflict") =>
    others.reduce((sum, o) => sum + (o?.counts[k] ?? 0), liveIndex.counts[k]);
  const read = add("handbooksRead");
  const conflict = add("handbooksWithConflict");
  await expect(numbers).toContainText(n(read));
  await expect(numbers).toContainText(n(conflict));
  const links = numbers.locator("a[href^='/data/']");
  const hrefs = [...new Set(await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!)))];
  expect(hrefs.sort()).toEqual([
    "/data/baseline.json",
    "/data/bench.json",
    "/data/calls.json",
    "/data/il-index.json",
    "/data/index.json",
    "/data/mn-index.json",
    "/data/ok-index.json",
    "/data/saved-copies.json",
  ]);
  for (const href of hrefs) {
    const res = await request.get(href);
    expect(res.ok(), href).toBeTruthy();
    const body = (await res.json()) as Record<string, unknown>;
    for (const [key, value] of Object.entries(body)) expect(value, `${href} ${key}`).not.toBeNull();
  }
  const copies = (await (await request.get("/data/saved-copies.json")).json()).timeline.copies.length;
  await expect(numbers).toContainText(n(copies));
});

test("/judges passes axe, has no banned wording and no sideways scroll", async ({ page }) => {
  await page.goto("/judges");
  const text = await page.locator("main").innerText();
  expect(text.split(EXPERT_QUOTE).length - 1).toBeLessThanOrEqual(1);
  expect(text.replace(EXPERT_QUOTE, "")).not.toMatch(/illegal|violat|broke the law/i);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("demo 1 opens the saved copies of the proof sentence in under 3 s", async ({ page }) => {
  await page.goto("/judges");
  const started = Date.now();
  await page.getByRole("link", { name: /saved copies/ }).click();
  await expect(page.locator("#saved-copies")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(READY_MS);
});

test("demo 2 opens a school page with its quote and page in under 3 s", async ({ page }) => {
  await page.goto("/judges");
  const started = Date.now();
  await page.getByRole("link", { name: /A school page and its proof/ }).click();
  await expect(page).toHaveURL(/\/school\/\d{14}$/);
  await expect(page.locator("blockquote").first()).toBeVisible();
  expect(Date.now() - started).toBeLessThan(READY_MS);
});

test("demo 3 runs the published example on /check by itself, with no typing, in under 3 s", async ({ page }) => {
  await page.goto("/judges");
  const started = Date.now();
  await page.getByRole("link", { name: /Check a handbook yourself/ }).click();
  await expect(page).toHaveURL(/\/check\?example=clear$/);
  await expect(page.getByText(/passages? (appears?|might) .*conflict with California law/)).toBeVisible();
  expect(Date.now() - started).toBeLessThan(READY_MS);
});
