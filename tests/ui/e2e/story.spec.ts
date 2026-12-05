// /story: the page recorded for the video. Steps move with the keyboard, the page fits a 1920×1080 frame, axe is clean.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

test("/story steps with the arrow keys and fits each step on screen", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/story");
  const slides = page.locator("[data-slide]");
  const count = await slides.count();
  expect(count).toBe(11); // how it was checked is step 3; the second California law step 6, the repealed rule 7, Illinois 8
  const counter = page.locator("[data-slide] ~ nav [aria-live]");
  await expect(counter).toHaveText(`1 of ${count}`);
  // The deck focuses its region in a client effect; wait for that hydration signal before sending keys.
  const deck = page.getByRole("region", { name: /^Story, eleven steps/ });
  await expect(deck).toBeFocused();
  for (let i = 1; i < count; i++) {
    await page.keyboard.press("ArrowDown");
    await expect(counter).toHaveText(`${i + 1} of ${count}`);
    const box = await slides.nth(i).boundingBox();
    expect(Math.round(box!.y)).toBe(0);
    expect(Math.round(box!.height)).toBe(1080);
  }
  await page.keyboard.press("Home");
  await expect(counter).toHaveText(`1 of ${count}`);
  await page.keyboard.press("h");
  await expect(page.getByRole("button", { name: "Next step" })).toHaveCount(0);
  // The site header behind the frame can't be reached with Tab.
  expect(await page.locator("body > header").evaluate((el) => (el as HTMLElement).inert)).toBe(true);
});

test("/story shows 'not legal advice' once, never 'illegal', and passes axe", async ({ page }) => {
  await page.goto("/story");
  const text = await page.getByRole("region", { name: /^Story, eleven steps/ }).innerText();
  expect(text.match(/not legal advice/gi)?.length).toBe(1);
  expect(text).not.toMatch(/illegal|violat|broke the law/i);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("/story is linked from /method only, not the nav", async ({ page }) => {
  await page.goto("/method");
  await expect(page.locator("header a[href='/story']")).toHaveCount(0);
  await expect(page.locator("article a[href='/story']")).toHaveCount(1);
});

test("/story's accuracy step shows California's test beside Illinois's, each from its own bench file", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/story");
  const step = page.locator("[data-slide]").filter({ has: page.locator("#story-accuracy") });
  await expect(step.locator("[data-bench-state]")).toHaveCount(2);
  const ca = step.locator("[data-bench-state=CA]");
  const il = step.locator("[data-bench-state=IL]");
  await expect(il).toContainText("Illinois");
  const [caBox, ilBox] = [await ca.boundingBox(), await il.boundingBox()];
  expect(Math.round(caBox!.y)).toBe(Math.round(ilBox!.y)); // side by side, not stacked
  await expect(il.locator("li")).toHaveCount(2);
});
