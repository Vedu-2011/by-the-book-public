// Job 115: the home table shows the newer, harder test first (same counts as /judges), and "Nothing found" never
// reads as a clean bill. Both languages, both screen sizes.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const agreed = JSON.parse(readFileSync("public-data/live/whole-v2.json", "utf8")).keys.find((k: { key: string }) => k.key === "agreed");

const LANGS = [
  { base: "", of: "of", caveat: "That doesn't mean the handbook is fine. My tool misses some rules." },
  { base: "/es", of: "de", caveat: "Eso no significa que el manual esté bien. A mi herramienta se le escapan algunas reglas." },
];
// One school with nothing found in each live state.
// The Oklahoma address is spelled as in the sitemap: the first visit after a start fixes the spelling its page names.
const NOTHING_FOUND = ["/school/01100170112607", "/il/school/010010030261001", "/mn/school/00010100200000", "/ok/school/01-C019%3A105"];

async function fitsAndPassesAxe(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

for (const { base, of, caveat } of LANGS) {
  test(`${base || "/"}: the home table and /judges give the same newer-test counts`, async ({ page }) => {
    const counts = (m: "recall" | "precision") => [agreed.plainAi[m], agreed.byTheBook[m]].map((r) => `${r.right} ${of} ${r.of}`);
    await page.goto(base || "/");
    const newer = page.getByTestId("strip-newer");
    for (const text of [...counts("recall"), ...counts("precision")]) await expect(newer).toContainText(text);
    const older = page.getByTestId("strip-older");
    expect((await newer.boundingBox())!.y).toBeLessThan((await older.boundingBox())!.y);
    await fitsAndPassesAxe(page);
    await page.getByTestId("strip-new-note").getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`${base}/judges#whole-v2$`));
    for (const m of ["recall", "precision"] as const)
      for (const text of counts(m)) await expect(page.getByTestId(`whole-v2-${m}`)).toContainText(text);
  });

  test(`${base || "/"}: "Nothing found" says the handbook may still have a problem, in every state`, async ({ page }) => {
    for (const path of NOTHING_FOUND) {
      await page.goto(`${base}${path}`);
      await expect(page.getByText(caveat)).toBeVisible();
    }
    await fitsAndPassesAxe(page);
  });
}
