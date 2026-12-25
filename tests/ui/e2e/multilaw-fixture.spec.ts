// TEST-ONLY: the site with the school-fees card switched "on" (tests/ui/fixtures/multilaw.ts). Runs only against a
// fixture build, and skips otherwise:
//   npx tsx tests/ui/fixtures/multilaw.ts <out> <cds>
//   BTB_PUBLIC_DATA=<out>/public-data BTB_ENGINE_DIR=<out>/engine npm run build && … next start -p 3012
//   MULTILAW_FIXTURE_CDS=<cds> BASE_URL=http://localhost:3012 npx playwright test multilaw-fixture
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { feesCard, fixtureQuotes } from "../fixtures/multilaw";

const cds = process.env.MULTILAW_FIXTURE_CDS ?? "";
test.skip(!cds, "needs the fixture build (MULTILAW_FIXTURE_CDS)");

const fees = feesCard() as unknown as { title: string; plain: { en: string } };
const recess = JSON.parse(
  readFileSync(path.join(process.cwd(), "engine", "cards", "recess-punishment.json"), "utf8"),
) as { title: string; plain: { en: string } };
const quotes = fixtureQuotes();
// The home "By law" list uses each law's short plain name (messages/en.json laws.short), else the card title.
const SHORT = (
  JSON.parse(readFileSync(path.join(process.cwd(), "messages", "en.json"), "utf8")) as {
    laws: { short: Record<string, string> };
  }
).laws.short;
const shortName = (id: string, title: string) => SHORT[id] ?? title;
const firstSentence = (text: string) => /^.+?[.!?](?= |$)/.exec(text.replace(/\s+/g, " ").trim())?.[0] ?? text;

async function noSeriousAxe(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

test("school page: recess first, then fees with the card's plain line; the draft's quote never shows", async ({
  page,
}) => {
  await page.goto(`/school/${cds}`);
  const headings = page.locator("section[aria-labelledby^='law-'] > header h2");
  await expect(headings).toHaveText([
    shortName("recess-punishment", recess.title),
    shortName("pupil-fees", fees.title),
  ]);
  const feesGroup = page.locator("section[aria-labelledby='law-pupil-fees']");
  await expect(feesGroup).toContainText(firstSentence(fees.plain.en));
  await expect(feesGroup).toContainText("1 sentence to look at");
  await expect(feesGroup.getByText(quotes.fees).first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(quotes.draft);
  const list = page.locator("section[aria-labelledby='laws-checked'] li");
  await expect(list.nth(1)).toContainText(fees.title);
  await expect(list.nth(1)).toContainText("1 sentence to look at");
  await noSeriousAxe(page);
});

test("home lists both laws with their counts", async ({ page }) => {
  await page.goto("/");
  const byLaw = page.getByRole("heading", { name: "By law" }).locator("xpath=..");
  // California's laws first (lead law, then fees); another state's law, once on, comes after them.
  const titles = (await byLaw.getByRole("link").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
  expect(titles.slice(0, 2)).toEqual([
    `${shortName("recess-punishment", recess.title)} — California`,
    `${shortName("pupil-fees", fees.title)} — California`,
  ]);
  await expect(byLaw).toContainText("— California");
  await expect(byLaw).toContainText("1 document with a clear match");
  await expect(byLaw).toContainText("can add up to more than the total");
});

test("the fees rule page works and explains the law in the card's plain words", async ({ page }) => {
  const response = await page.goto("/rule/pupil-fees");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(shortName("pupil-fees", fees.title));
  await expect(page.locator("main")).toContainText(fees.plain.en);
  await expect(page.locator("main")).toContainText("1 document has a clear match for this rule.");
  await noSeriousAxe(page);
});

test("/story names fees as checked now", async ({ page }) => {
  await page.goto("/story");
  const row = page.locator("li", { hasText: fees.title });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Checked now");
});
