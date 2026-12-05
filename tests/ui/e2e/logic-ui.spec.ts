// logic-ui-claude-b.md in a real browser: "How this was checked" (closed on a phone, open on a laptop), the same-words
// line and its /family page, the home share, and /method's "Two ways to decide". Numbers come from the data files.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const live = (...p: string[]) => path.join(process.cwd(), "public-data", "live", ...p);
const reuse = JSON.parse(readFileSync(live("reuse.json"), "utf8")) as {
  generatedAt: string;
  totals: { clearFindings: number; clearFindingsInMultiDistrictFamilies: number };
};
// Every live state, as the home page counts them (California + public-data/live/states/<x>).
const STATES = ["il", "mn", "ok"];
const indexAt = [live("index.json"), ...STATES.map((s) => live("states", s, "index.json"))].map(
  (f) => (JSON.parse(readFileSync(f, "utf8")) as { generatedAt: string }).generatedAt,
);
const siteClear = [live("results"), ...STATES.map((s) => live("states", s, "results"))]
  .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f)))
  .flatMap((f) => (JSON.parse(readFileSync(f, "utf8")) as { findings?: { level: string }[] }).findings ?? [])
  .filter((f) => f.level === "clear").length;
const reuseCurrent =
  reuse.totals.clearFindings === siteClear && indexAt.every((at) => Date.parse(at) <= Date.parse(reuse.generatedAt));
const CAPRI_SCHOOL = "/school/43693936046536";

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("Capri's finding shows how it was checked: closed on a phone, open on a laptop", async ({ page }, info) => {
  await page.goto(CAPRI_SCHOOL);
  const panel = page.getByTestId("how-checked").first();
  await expect(panel).toBeVisible();
  const phone = info.project.name === "phone";
  // The rows are written twice (a <details> for phones, an open block for laptops); only one is ever visible.
  const rows = panel.getByText("What we looked for that could excuse it").locator("visible=true");
  if (phone) {
    await expect(rows).toHaveCount(0);
    await panel.locator("summary").first().click();
  }
  await expect(panel.getByText("What we looked for that could excuse it").locator("visible=true")).toBeVisible();
  await expect(panel.getByText("Two separate checkers must agree before this is shown.").locator("visible=true")).toBeVisible();
  await expect(panel).not.toContainText(/proof|proved|guaranteed/i);
  // The replay command waits behind its own toggle, so parents don't meet a terminal line.
  const command = panel.getByText(/npx tsx scripts\/logic\.ts verify/).locator("visible=true");
  await expect(command).toHaveCount(0);
  await panel.getByText("Show the command (for people who code)").locator("visible=true").click();
  await expect(command).toHaveCount(1);
  await noAxeErrors(page);
});

test("the same-words line opens a family page with the search-lead line", async ({ page }) => {
  await page.goto(CAPRI_SCHOOL);
  const line = page.getByTestId("same-words").first();
  await expect(line).toContainText(/The same words appear in \d+ handbooks in \d+ districts/);
  await line.getByRole("link").click();
  await expect(page).toHaveURL(/\/family\/sf-/);
  await expect(page.getByTestId("family-lead-line")).toHaveText(
    "A text match is a search lead. It does not show who wrote it first or why it is there.",
  );
  await expect(page.locator("main")).not.toContainText(/\b(origin|copied)\b/i);
  await noAxeErrors(page);
});

test("the home page says how often these sentences appear in more than one district, read from the data", async ({ page }) => {
  await page.goto("/");
  const { clearFindings: of, clearFindingsInMultiDistrictFamilies: n } = reuse.totals;
  const share = page.getByTestId("home-share");
  // Built on older findings (a different count of clear findings, or older than the index): no line at all.
  if (!reuseCurrent) {
    await expect(share).toHaveCount(0);
    return;
  }
  await expect(share).toContainText(`About 1 in ${Math.round(of / n)}`);
  await expect(share).toContainText(`${n} of ${of} clear findings`);
  // Not on the first screen.
  const box = await share.boundingBox();
  expect(box!.y).toBeGreaterThan(page.viewportSize()!.height);
});

test("/method shows two ways to decide, where the logic check is worse, and the both-must-agree numbers", async ({ page }) => {
  await page.goto("/method#two-ways");
  const section = page.locator("section#two-ways");
  await expect(section.getByRole("heading", { name: "Two ways to decide" })).toBeVisible();
  await expect(section.locator("tbody tr")).toHaveCount(10);
  await expect(page.getByTestId("where-worse").locator("li").first()).toContainText('Many more false "possible" calls');
  // The both-must-agree box shows only when consensus.json is newer than the findings it counts.
  const both = page.getByTestId("both-agree");
  if (await both.count()) await expect(both).toContainText(/California recess: \d+ today → \d+/);
  await noAxeErrors(page);
});

test("Spanish pages carry the new pieces", async ({ page }) => {
  await page.goto("/es" + CAPRI_SCHOOL);
  await expect(page.getByTestId("same-words").first()).toContainText("Las mismas palabras aparecen en");
  await page.goto("/es/method");
  await expect(page.getByRole("heading", { name: "Dos maneras de decidir" })).toBeVisible();
});

test("ui-3 true sentences: no person claimed where none did the work, one handbook unit on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toContainText("One finding you can check yourself");
  await expect(page.locator("main")).not.toContainText(/checked by hand/i);
  // Illinois has one law, so its row must equal the Illinois headline count (handbooks, not files).
  const il = JSON.parse(readFileSync(live("states", "il", "index.json"), "utf8")) as { counts: { handbooksWithConflict: number } };
  const ilRow = page.getByTestId("rules-table").locator("tbody tr", { hasText: "Illinois" }).first();
  await expect(ilRow.locator("td").last()).toHaveText(String(il.counts.handbooksWithConflict));
  await page.goto("/method#two-ways");
  await expect(page.locator("section#two-ways")).toContainText("No person labelled these passages");
  await expect(page.locator("main")).not.toContainText(/people label/i);
});
