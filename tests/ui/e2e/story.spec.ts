// /story: the page recorded for the video. Steps move with the keyboard, the page fits a 1920×1080 frame, axe is clean.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

test("/story steps with the arrow keys and fits each step on screen", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/story");
  const slides = page.locator("[data-slide]");
  const count = await slides.count();
  expect(count).toBe(10); // the saved copies sit under the sentence (step 1); how it was checked is step 3
  const counter = page.locator("[data-slide] ~ nav [aria-live]");
  await expect(counter).toHaveText(`1 of ${count}`);
  // The deck focuses its region in a client effect; wait for that hydration signal before sending keys.
  const deck = page.getByRole("region", { name: /^Story, ten steps/ });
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
  const text = await page.getByRole("region", { name: /^Story, ten steps/ }).innerText();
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

test("/story's first step names the handbook, the day it was read and links the school's own file", async ({ page }) => {
  await page.goto("/story");
  const source = page.getByTestId("story-source");
  await expect(source).toContainText(/Read on /);
  const link = source.getByRole("link", { name: "Open the school's file" });
  await expect(link).toHaveAttribute("href", /^https?:\/\//);
});

test("/judges demo 3 names the handbook that /check?example=clear runs", async ({ page }) => {
  await page.goto("/check");
  const clear = page.locator("button", { hasText: "Has a clear match" }).first();
  const school = (await clear.locator(".font-bold").first().innerText()).trim();
  await page.goto("/judges");
  const demo = page.locator("a[href='/check?example=clear']").first();
  await expect(demo).toContainText(school);
});
