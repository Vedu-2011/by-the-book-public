// ui-3-claude-b.md in a real browser: what a parent can do sits above the panel and saved copies, the law is on the
// phone's first screen, schools above grade 6 say what the law covers, and /how-we-check shows its cards.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const CAPRI_SCHOOL = "/school/43693936046536";

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("what a parent can do comes right under the finding, above the panel and the saved copies", async ({ page }) => {
  await page.goto(CAPRI_SCHOOL);
  const todo = page.getByTestId("what-to-do").first();
  await expect(todo).toBeVisible();
  const todoTop = (await todo.boundingBox())!.y;
  for (const id of ["how-checked", "same-words"]) {
    const el = page.getByTestId(id).locator("visible=true").first();
    if (await el.count()) expect((await el.boundingBox())!.y).toBeGreaterThan(todoTop);
  }
  const saved = page.locator("#saved-copies");
  if (await saved.count()) expect((await saved.boundingBox())!.y).toBeGreaterThan(todoTop);
});

// Round 2 (house style): the phone's first screen is the headline (which says "state law") and the search; the law
// line moved one scroll down into the "how it works" scene, still on the phone without any extra tap.
test("the phone's first screen names state law, and the law line is in the how-it-works scene", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("state law");
  const line = page.getByTestId("how-scene").getByTestId("first-proof-law-line");
  await expect(line).toBeVisible();
  await expect(line).toContainText("49056");
});

test("a K-8 school says the recess law covers only kindergarten to grade 6 there", async ({ page }) => {
  await page.goto("/school/01100176002000");
  await expect(page.getByTestId("grade-note").first()).toContainText("only recess for kindergarten to grade 6");
  await page.goto("/es/school/01100176002000");
  await expect(page.getByTestId("grade-note").first()).toContainText("kínder a 6.º grado");
});

test("/how-we-check: seven cards, each a number, 'being rebuilt' or 'in progress'; linked from home and /method", async ({ page }) => {
  await page.goto("/how-we-check");
  await expect(page.getByRole("heading", { level: 1, name: "How we check ourselves" })).toBeVisible();
  const cards = page.locator("[data-testid^='self-check-'][data-state]");
  await expect(cards).toHaveCount(7);
  await expect(page.getByTestId("self-check-checkers").getByTestId("self-check-number")).toContainText(/\d+ of \d+/);
  await expect(page.getByTestId("self-check-compiler")).toContainText(/agreed fully on \d+ of \d+ laws/);
  await expect(page.locator("main")).not.toContainText(/\b(proof|proved|guaranteed|copied)\b/i);
  await noAxeErrors(page);
  await page.goto("/es/how-we-check");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo nos revisamos a nosotros mismos");
  await page.goto("/");
  await expect(page.getByTestId("home-self-checks")).toHaveAttribute("href", "/how-we-check");
  await page.goto("/method");
  await expect(page.getByTestId("method-self-checks")).toHaveAttribute("href", "/how-we-check");
});

test("the files the cards link to download", async ({ request }) => {
  for (const p of ["/data/trap.json", "/data/consistency.json", "/data/compiler-results.json", "/data/compiler-replay.json", "/data/census.md"]) {
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});
