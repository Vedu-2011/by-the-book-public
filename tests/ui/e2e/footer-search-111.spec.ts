// Job 111 on the built site: footer links show the site's dark-band focus ring (light coral, same as the header) (EN + ES), and the
// search box finds a school typed without its apostrophe (review B9).
import { expect, test } from "@playwright/test";

for (const start of ["/", "/es"]) {
  test(`footer links show a visible keyboard focus ring (${start})`, async ({ page }) => {
    await page.goto(start);
    const link = page.locator("footer nav a").first();
    await link.focus();
    // .focus() from script doesn't always count as keyboard focus; Tab from the link before it does.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    const style = await link.evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: s.outlineWidth, styleName: s.outlineStyle, color: s.outlineColor };
    });
    expect(style).toEqual({ width: "2px", styleName: "solid", color: "rgb(255, 143, 128)" });
  });
}

test("search finds O'Hara Park Middle typed as 'OHara Park'", async ({ page }) => {
  await page.goto("/");
  const form = page.locator("form[role=search]", { has: page.getByTestId("search-results") }).or(page.locator("form[role=search]")).first();
  await form.locator("input[type=search]").fill("OHara Park");
  await expect(form.getByTestId("search-results").locator("li").first()).toContainText("O'Hara Park", { timeout: 15_000 });
});
