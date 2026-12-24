// ui-4-claude-b.md: /check shows the logic check's work; the home page for parents; the header at 390.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { liveCases } from "./live-data";

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("a published example asks for the logic events and draws them under the finding ($0, saved files)", async ({ page }) => {
  let body = "";
  page.on("request", (r) => {
    if (r.url().endsWith("/api/check")) body = r.postData() ?? "";
  });
  await page.goto("/check");
  await page.getByRole("button", { name: /Has a clear match/ }).first().click();
  const panel = page.getByTestId("check-logic").first();
  await expect(panel).toBeVisible({ timeout: 20_000 });
  expect(JSON.parse(body).logic).toBe(true);
  await expect(panel.getByTestId("check-logic-cases")).toContainText(/made-up student/);
  await expect(panel.getByTestId("check-logic-checkers")).toHaveAttribute("data-state", /both|oneSaved/);
  await expect(page.getByTestId("check-logic-status")).toContainText(/The logic check ran on \d+ of \d+ passages/);
  await noAxeErrors(page);
});

test("when only one checker ran, the page says so and shows no Z3 answer", async ({ page }) => {
  const f = liveCases.clear.result.findings.find((x) => x.status === "open" && x.level === "clear")!;
  const finding = { ...f, id: "stub-1", status: "open" };
  const logic = {
    type: "logic", source: "live", ruleId: "ca-recess", cardId: finding.ruleId, page: finding.page, quote: finding.quote,
    todaysDecision: "clear", answer: "clear", cases: 4, conflictCases: 4, notStated: ["grades"], decidingFacts: [],
    facts: [{ slot: "consequence", value: "recess_lost", words: "loses recess", page: finding.page, from: "reader" }],
    testCase: null,
    excuse: { asked: true, pagesSearched: 2, found: [], answerBefore: "clear", answerAfter: "clear", note: "" },
    checkers: {
      typescript: "clear", z3: null, ms: { typescript: 3, z3: null },
      note: "Only the TypeScript checker ran here (Z3 could not start on this server). Z3, the second checker, was not used for this answer.",
    },
  };
  const lines = [
    { type: "progress", stage: "fetching" },
    { type: "result", findings: [finding], pagesRead: 2, rules: {} },
    logic,
    { type: "logic-summary", passages: 1, checked: 1, costUsd: 0.0005, z3: "not_run", note: null },
  ];
  await page.route("**/api/check", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n" }),
  );
  await page.goto("/check");
  await page.getByLabel("Link to the handbook").fill("https://example.org/handbook.pdf");
  await page.getByRole("button", { name: "Check it", exact: true }).click();
  const checkers = page.getByTestId("check-logic-checkers");
  await expect(checkers).toHaveAttribute("data-state", "oneLive");
  await expect(checkers).toContainText("Only one checker ran here: TypeScript.");
  await expect(page.getByTestId("check-logic")).toContainText("Z3 could not start on this server");
  await expect(page.getByTestId("check-logic")).not.toContainText("Z3 took");
  await expect(page.getByTestId("check-logic-status")).toContainText("Only one checker (TypeScript) ran in this check.");
});

test("laptop: the school search is on the first screen; the chatbot table is below the search and the laws", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "laptop layout");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const box = await page.getByTestId("home-search").getByRole("searchbox").boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  // Round 2: the PDF button moved into the pinned "how it works" scene, right after the first screen.
  await expect(page.getByTestId("how-scene").getByTestId("first-proof-pdf")).toHaveCount(1);
  const strip = page.getByTestId("chatbot-strip");
  if (await strip.count()) {
    const stripY = (await strip.boundingBox())!.y;
    expect(stripY).toBeGreaterThan(box!.y);
    expect(stripY).toBeGreaterThan((await page.getByTestId("rules-table").boundingBox())!.y);
  }
  await noAxeErrors(page);
});

// Design polish round 2 (Vedhanth, Dec 3): the search is the one main action, right under the headline on every
// screen and first in the Tab order; the example finding follows it.
test("phone: the school search comes right under the headline, on the first screen, before the example finding", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await page.goto("/");
  const proof = (await page.getByTestId("first-proof").boundingBox())!;
  const search = (await page.getByTestId("home-search").getByRole("searchbox").boundingBox())!;
  expect(search.y + search.height).toBeLessThan(proof.y);
  expect(search.y + search.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await noAxeErrors(page);
});

// Polish 2: the home example (lib/ui/home-example.ts) says "loss of recess", so the "restrict" line
// (only for quotes that say "restrict") is not shown there.
test("the home example is the agreed recess sentence and has no “restrict” line", async ({ page }) => {
  for (const path of ["/", "/es"]) {
    await page.goto(path);
    await expect(page.getByTestId("first-proof")).toContainText("Loss of recess may be issued by any staff member");
    await expect(page.getByTestId("first-proof-restrict")).toHaveCount(0);
  }
});

test("phone: the home example also shows the law's own words", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await page.goto("/");
  const words = page.getByTestId("first-proof-law-words");
  await expect(words).toContainText("shall not be denied recess");
  await expect(words).toContainText("immediate threat");
  await expect(words.getByRole("link")).toHaveAttribute("href", /^https?:\/\//);
  await page.goto("/es");
  await expect(page.getByTestId("first-proof-law-words")).toContainText("immediate threat");
});

test("/ca and /es/ca open the California map", async ({ page }) => {
  await page.goto("/ca");
  await expect(page).toHaveURL(/\/map$/);
  await page.goto("/es/ca");
  await expect(page).toHaveURL(/\/es\/map$/);
});

test("home: no tinted box behind the headline number; status words are 13 px capitals", async ({ page }) => {
  await page.goto("/");
  const n = page.locator("#headline .tnum").first();
  expect(await n.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await n.evaluate((e) => getComputedStyle(e).backgroundImage)).toBe("none");
  expect(await n.evaluate((e) => getComputedStyle(e).color)).toBe("rgb(200, 33, 27)"); // red pen on the warm page (house style round 2)
  const tag = page.locator(".tag").first();
  expect(await tag.evaluate((e) => getComputedStyle(e).fontSize)).toBe("13px");
  expect(await tag.evaluate((e) => getComputedStyle(e).textTransform)).toBe("uppercase");
});

for (const width of [360, 390]) {
  for (const path of ["/", "/es"]) {
    test(`the header nav fits at ${width} (${path}): every link on screen, nothing cut off`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const nav = page.getByRole("navigation").first();
      const links = nav.getByRole("link");
      await expect(links).toHaveCount(4); // 4 nav links max (DESIGN-GUIDE); Data moved to the footer
      for (const link of await links.all()) {
        const b = (await link.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
