// Speed check: with the 10,000-school fixture loaded (tests/ui/fixtures/make-big-data.ts), a result shows
// in under 200 ms after the last key, on a phone profile with the CPU slowed down 4×.
// Run only against the big fixture: SPEED=1 BASE_URL=... npx playwright test search-speed --project=phone
import { expect, test } from "@playwright/test";

const LIMIT_MS = 200;
const CPU_SLOWDOWN = 4;

test.skip(!process.env.SPEED, "needs the 10,000-school fixture build (SPEED=1)");

test("a search result appears in under 200 ms on a slowed-down phone", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });

  const loadStart = Date.now();
  await page.goto("/");
  const box = page.getByRole("searchbox");
  await box.focus(); // the school list loads on focus (audit P1)
  await expect(box).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  console.info(`school list ready ${Date.now() - loadStart} ms after opening the page`);

  const queries = ["Heron Landing", "Fernvale", "Cedar Gro", "Tidewater Unified 12", "Maple Hollow Acad"];
  const timings: number[] = [];
  for (const q of queries) {
    await box.fill("");
    await expect(page.getByTestId("search-results")).toHaveCount(0);
    // Measure inside the page: from the input event to the frame after the result list appears.
    const timing = page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let start = 0;
          const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
          input.addEventListener("input", () => (start = performance.now()), { once: true, capture: true });
          const observer = new MutationObserver(() => {
            if (start && document.querySelector('[data-testid="search-results"] li')) {
              observer.disconnect();
              requestAnimationFrame(() => resolve(performance.now() - start));
            }
          });
          observer.observe(document.body, { childList: true, subtree: true });
        }),
    );
    await page.waitForTimeout(50);
    await box.fill(q);
    timings.push(await timing);
  }
  console.info(`search timings (ms, CPU ${CPU_SLOWDOWN}x slower): ${timings.map((t) => t.toFixed(0)).join(", ")}`);
  for (const t of timings) expect(t).toBeLessThan(LIMIT_MS);
  await expect(page.getByTestId("search-results").locator("li").first()).toBeVisible();
});
