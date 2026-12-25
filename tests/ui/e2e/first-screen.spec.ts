// The 15-second first screen (prompts/first-screen-claude-b.md), checked in a real browser at 1440×900 and on a phone,
// plus the mock-judge fixes that live on other pages. Numbers come from the published files, never typed here.
import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";

const live = (file: string) => JSON.parse(readFileSync(path.join(process.cwd(), "public-data", "live", file), "utf8"));
const baseline = live("baseline.json") as {
  handbooks: { rows: { system: string; foundKnown: number; ofKnown: number; flagsOnClean: number; ofClean: number }[] };
};
const row = (system: string) => baseline.handbooks.rows.find((r) => r.system === system)!;

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

// Round 5 (job ui1 040, "the headline as the only thing they see"): the first screen is the huge headline and the
// search, nothing else; the counts moved one scroll down on purpose, and the school's page, the law and both buttons
// sit in the pinned "how it works" scene below that.
test("laptop 1440×900: the headline and search show without scrolling; the numbers and proof come one scroll down", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "laptop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toContainText("school documents print a rule that appears to conflict with state law.");
  await expect(h1).not.toContainText("?");
  for (const target of [h1, page.getByRole("searchbox")]) {
    const box = await target.boundingBox();
    expect(box, await target.innerText()).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  }
  const tiles = await page.getByTestId("home-tiles").boundingBox();
  expect(tiles).not.toBeNull();
  expect(tiles!.y).toBeGreaterThanOrEqual(900);
  const scene = page.getByTestId("how-scene");
  for (const id of ["first-proof-meta", "first-proof-pdf"]) await expect(scene.getByTestId(id)).toHaveCount(1);
  await expect(scene.getByRole("link", { name: "See all findings" })).toHaveCount(1);
  // Polish 2: the example is the school in lib/ui/home-example.ts (page 19), checked by school code, not by name.
  await expect(page.getByTestId("first-proof-meta").locator(`a[href="/school/${HOME_EXAMPLE_CDS}"]`)).toHaveCount(1);
  await expect(page.getByTestId("first-proof-meta").locator('a[href^="/district/"]')).toHaveCount(1);
  await expect(page.getByTestId("first-proof-pdf")).toHaveAttribute("href", /#page=19$/);
  await expect(page.getByTestId("first-proof")).toContainText(
    "This is what the posted handbook says, not what the school does.",
  );
});

// The words changed length on Dec 25 and the Spanish line ran off a laptop screen. Sideways scroll can't show that (the hero
// clips), so this measures the line itself, in both languages.
test("the big first line fits the screen in English and Spanish: one line on wide screens, two on phones", async ({ page }) => {
  for (const path of ["/", "/es"]) {
    for (const width of [320, 375, 640, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const line = await page.getByTestId("home-hero-big").evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        const css = getComputedStyle(el);
        return { right: text.getBoundingClientRect().right, rows: Math.round(el.getBoundingClientRect().height / parseFloat(css.lineHeight)) };
      });
      expect(line.right, `${path} at ${width}`).toBeLessThanOrEqual(width);
      expect(line.rows, `${path} at ${width}`).toBe(width >= 768 ? 1 : 2);
    }
  }
});

test("phone: two-line headline, both numbers, the page, one line of law and a check-it-yourself button", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  const lines = await h1.evaluate((el) => {
    const shown = [...el.children].find((c) => getComputedStyle(c).display !== "none")!;
    return Math.round(shown.getBoundingClientRect().height / parseFloat(getComputedStyle(shown).lineHeight));
  });
  expect(lines).toBeLessThanOrEqual(2);
  await expect(page.getByTestId("home-phone-line")).toBeVisible();
  await expect(page.getByTestId("first-proof-law-line")).toBeVisible();
  // The laptop label is in the same link but hidden (display: none), so read what is shown.
  expect(await page.getByTestId("first-proof-pdf").innerText()).toBe("Check it yourself");
  await expect(page.getByTestId("home-tiles")).toBeHidden();
});

// Round 2 (house style): the hero intro ends by 2.5 s and the 3D page fades in once, so check after both are over.
// The 3D page's slow drift is drawn on a canvas on purpose (job 020) and is not a CSS animation.
test("nothing on the first screen moves by itself once the intro is over", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(3000);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  expect(running).toBe(0);
});

test("the live-check box and both samples go to /check", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Handbook link" }).fill("https://example.org/handbook.pdf");
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page).toHaveURL(/\/check\?url=https%3A%2F%2Fexample\.org%2Fhandbook\.pdf/);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "A handbook with a match" })).toHaveAttribute("href", "/check?example=clear");
  await expect(page.getByRole("link", { name: "A clean handbook" })).toHaveAttribute("href", "/check?example=clean");
});

test("the chatbot strip says both numbers from baseline.json", async ({ page }) => {
  await page.goto("/");
  const strip = page.getByTestId("chatbot-strip");
  const bot = row("plain-ai-with-law");
  const btb = row("by-the-book");
  await expect(strip).toContainText(`${bot.foundKnown} of ${bot.ofKnown}`);
  await expect(strip).toContainText(`${bot.flagsOnClean} of ${bot.ofClean}`);
  await expect(strip).toContainText(`${btb.flagsOnClean} of ${btb.ofClean}`);
  await expect(strip).toContainText("I only show what anyone can check on the school's own page.");
});

for (const route of ["/", "/judges", "/es", "/es/judges"]) {
  test(`${route}: zero accessibility errors`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await noAxeErrors(page);
  });
}

test("/accuracy opens the accuracy test on /method", async ({ page }) => {
  await page.goto("/accuracy");
  await expect(page).toHaveURL(/\/method#accuracy$/);
  await expect(page.locator("#accuracy")).toBeVisible();
  await expect(page.getByTestId("key-maker").first()).toBeVisible();
  await expect(page.getByTestId("cost-ca")).toContainText("California");
});

test("/data lists the Illinois files", async ({ page, request }) => {
  await page.goto("/data");
  for (const file of ["/data/il-results.json", "/data/il-schools.json", "/data/il-index.json"]) {
    await expect(page.locator(`a[href="${file}"]`)).toBeVisible();
    expect((await request.get(file)).ok()).toBeTruthy();
  }
});

test("a school a law only partly covers says which grades", async ({ page }) => {
  // Parkside Middle School, Peru ESD 124 (grades 5–8) under Illinois's K–5 recess law.
  await page.goto("/il/school/350501240021001");
  await expect(page.getByTestId("grade-note")).toHaveText("This law covers grades K–5; this school has grade 5.");
});

test("search results name the district first", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("Capri");
  await expect(page.getByTestId("search-district").first()).toBeVisible();
  await expect(page.getByTestId("search-results")).toContainText("Campbell Union");
});

test("a finding with saved copies shows the dated time row, each mark a link to its copy", async ({ page }) => {
  await page.goto("/school/01611430141655");
  const row = page.getByTestId("time-row").first();
  await expect(row).toContainText("Earliest copy we found");
  await expect(row.locator('a[href^="https://web.archive.org/web/"]').first()).toBeVisible();
  await expect(row).not.toContainText(/fixed|origin/i);
});

test("a card with the fuller saved-copies box shows no second, shorter time row", async ({ page }) => {
  await page.goto("/school/43693936046536");
  const card = page.locator("article").filter({ has: page.locator("#saved-copies") });
  await expect(card.locator("#saved-copies")).toBeVisible();
  await expect(card.getByTestId("time-row")).toHaveCount(0);
});

test("/method puts the honest range next to small test counts", async ({ page }) => {
  await page.goto("/method");
  await expect(page.getByTestId("small-test-range").first()).toContainText("With a test this small");
  await noAxeErrors(page);
});

test("the home page says who it is for, under the headline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-for")).toHaveText("For families reading a school handbook without a lawyer.");
});

// Job 660: the date line names every state's own data date and the dataset version (read from the files, never typed),
// and "Try a sample school" is a real button in both languages, with no axe errors.
const stateDates = () => {
  const dates = [live("index.json").dataDate as string];
  for (const code of ["il", "mn", "ok"]) dates.push(live(`states/${code}/index.json`).dataDate as string);
  return [...new Set(dates.map((d) => d.slice(0, 10)))];
};
const datasetVersion = () =>
  JSON.parse(readFileSync(path.join(process.cwd(), "public-data", "research", "MANIFEST.json"), "utf8")).version as string;

for (const lang of ["en", "es"] as const) {
  test(`${lang}: home date line names each state's data date and the dataset version; the sample school is a button`, async ({
    page,
  }) => {
    await page.goto(lang === "es" ? "/es" : "/");
    const line = page.getByTestId("home-how-got").locator("xpath=..");
    for (const d of stateDates()) {
      const day = new Date(`${d}T12:00:00Z`).getUTCDate();
      await expect(line).toContainText(new RegExp(`\\b${day}\\b`));
    }
    await expect(line).toContainText(datasetVersion());
    const sample = page.getByTestId("home-hero-sample");
    await expect(sample).toBeVisible();
    await expect(sample).toHaveAttribute("href", new RegExp(`/school/${HOME_EXAMPLE_CDS}$`));
    await expect(sample).toHaveCSS("text-decoration-line", "none");
    // Ink words on a tinted paper button, not the solid ink of the search button (job 660 review).
    await expect(sample).toHaveCSS("color", "rgb(18, 24, 33)");
    const box = await sample.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await noAxeErrors(page);
  });
}
