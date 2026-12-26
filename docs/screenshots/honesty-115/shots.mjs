// node docs/screenshots/honesty-115/shots.mjs  (site running on BASE_URL): home table + one "Nothing found" school page.
import { chromium } from "@playwright/test";
const base = process.env.BASE_URL ?? "http://localhost:3013";
const dir = new URL(".", import.meta.url).pathname;
const browser = await chromium.launch();
for (const width of [375, 1440])
  for (const [lang, prefix] of [["en", ""], ["es", "/es"]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`${base}${prefix || "/"}`);
    await page.setViewportSize({ width, height: 2600 }); // tall, so the sticky header stays off the table
    const strip = page.getByTestId("chatbot-strip");
    await strip.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await strip.screenshot({ path: `${dir}home-table-${lang}-${width}.png` });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}${prefix}/school/01100170112607`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}school-${lang}-${width}.png` });
    await page.close();
  }
await browser.close();
