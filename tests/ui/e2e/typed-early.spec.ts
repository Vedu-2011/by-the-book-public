// A slow phone shows the page before its scripts run. Text typed in that gap must not be lost (job btbx1 600).
// The scripts are held back on purpose here, so this doesn't depend on how busy the computer is.
import { expect, test, type Page } from "@playwright/test";

const LINK = "https://schools.example.org/files/handbook-2026-27.pdf";

/** Opens the page with its scripts held back; call the returned function to let them run. */
async function openAsleep(page: Page, path: string) {
  let wake = () => {};
  const awake = new Promise<void>((resolve) => (wake = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await awake;
    await route.continue().catch(() => {});
  });
  await page.goto(path, { waitUntil: "commit" });
  return wake;
}

for (const [path, label, button] of [
  ["/check", "Link to the handbook", "Check it"],
  ["/es/check", "Enlace al manual", "Revisar este manual"],
] as const) {
  test(`${path}: a link pasted before the page is awake is the one that gets checked`, async ({ page }) => {
    const sent: string[] = [];
    await page.route("**/api/check", (route) => {
      sent.push(route.request().postDataJSON().url);
      return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "private" }) });
    });
    const wake = await openAsleep(page, path);
    const box = page.getByLabel(label);
    await box.fill(LINK);
    wake();
    await page.waitForLoadState("networkidle");
    await expect(box).toHaveValue(LINK);
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByTestId("check-error")).toBeVisible();
    expect(sent).toEqual([LINK]);
  });
}

test("tapping Check it before the page is awake keeps the link", async ({ page }) => {
  const wake = await openAsleep(page, "/check");
  await page.getByLabel("Link to the handbook").fill(LINK);
  await page.getByRole("button", { name: "Check it", exact: true }).click({ noWaitAfter: true });
  await page.waitForURL(/\/check\?url=/, { waitUntil: "commit" });
  wake();
  await expect(page.getByLabel("Link to the handbook")).toHaveValue(LINK);
});

test("a school typed on the home page before it is awake still gets results", async ({ page }) => {
  const wake = await openAsleep(page, "/");
  const box = page.getByRole("searchbox");
  await box.fill("elementary");
  wake();
  await expect(page.getByTestId("search-results").locator("li").first()).toBeVisible();
  await expect(box).toHaveValue("elementary");
});

test("a sample opened after /check was already visited still runs, and the next one too", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/check", (route) => {
    sent.push(route.request().postDataJSON().url);
    return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "private" }) });
  });
  // In-page moves only (no reload), because Next keeps the old /check form alive between them.
  await page.goto("/check", { waitUntil: "networkidle" });
  for (const [n, name] of ["A handbook with a match", "A clean handbook"].entries()) {
    await page.locator("header a[href='/']").first().click();
    await page.getByRole("link", { name }).click();
    await expect(page.getByTestId("check-error")).toBeVisible();
    await expect.poll(() => sent.length).toBe(n + 1);
  }
  expect(new Set(sent).size).toBe(2);
});
