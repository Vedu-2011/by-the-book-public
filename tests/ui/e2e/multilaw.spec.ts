// Many laws on one site, on the real data: results grouped under their law, the "Laws we check" list,
// counts per law, and draft laws named only as "coming soon".
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { liveCases } from "./live-data";
import en from "@/messages/en.json";
import { currentFamilyByDocId } from "@/lib/ui/families";
import type { SchoolResult } from "@/lib/schema";

const recess = JSON.parse(
  readFileSync(path.join(process.cwd(), "engine", "cards", "recess-punishment.json"), "utf8"),
) as { id: string; title: string; plain: { en: string } };
const defiance = JSON.parse(
  readFileSync(path.join(process.cwd(), "engine", "cards", "defiance-suspension.json"), "utf8"),
) as { id: string; status: "on" | "draft"; law: { cite: string } };
const resultDir = path.join(process.cwd(), "public-data", "live", "results");
// Counted like the headline: one per current handbook family (newest school year), not one per file.
const caResults = readdirSync(resultDir)
  .filter((file) => /^\d{14}\.json$/.test(file))
  .map((file) => JSON.parse(readFileSync(path.join(resultDir, file), "utf8")) as SchoolResult);
const familyByDoc = currentFamilyByDocId(caResults);
const recessHandbooks = new Set(
  caResults.flatMap((result) =>
    result.findings
      .filter((finding) => finding.ruleId === recess.id && finding.level === "clear" && finding.status === "open")
      .flatMap((finding) => familyByDoc.get(finding.docId) ?? []),
  ),
).size;

// Headings and lists name a law by its plain short name (messages/en.json laws.short), as home's "By law" does.
const recessName =
  (
    JSON.parse(readFileSync(path.join(process.cwd(), "messages", "en.json"), "utf8")) as {
      laws: { short: Record<string, string> };
    }
  ).laws.short[recess.id] ?? recess.title;

async function noSeriousAxe(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

test("a school's results sit under their law, with the law's one-line summary", async ({ page }) => {
  await page.goto(`/school/${liveCases.clear.school.cds}`);
  const group = page.locator("section[aria-labelledby='law-recess-punishment']");
  await expect(group.getByRole("heading", { level: 2 })).toHaveText(recessName);
  // The one-line summary sits under the law's heading (said once; design polish dropped the repeat on the slip).
  const line: string = (en.laws.line as Record<string, string>)[recess.id] ?? recess.plain.en.split(". ")[0];
  await expect(group).toContainText(line);
  await expect(group.getByRole("link", { name: "About this law" })).toHaveAttribute("href", "/rule/recess-punishment");
  await expect(group.locator("article").first()).toBeVisible();
  await noSeriousAxe(page);
});

test("Laws we check: recess with its count, draft laws only as coming soon (no link, no quote)", async ({ page }) => {
  await page.goto(`/school/${liveCases.clear.school.cds}`);
  const list = page.locator("section[aria-labelledby='laws-checked']");
  const rows = list.locator("li");
  await expect(rows.first()).toContainText(recessName);
  await expect(rows.first()).toContainText(/sentences? to look at/);
  const soon = rows.filter({ hasText: "Coming soon" });
  expect(await soon.count()).toBeGreaterThan(0);
  expect(await soon.getByRole("link").count()).toBe(0);
  await expect(list).not.toContainText("Illinois");
});

test("no Laws we check list when no handbook was read", async ({ page }) => {
  await page.goto(`/school/${liveCases.noHandbook.school.cds}`);
  await expect(page.getByRole("heading", { name: "No handbook found" })).toBeVisible();
  await expect(page.locator("section[aria-labelledby='laws-checked']")).toHaveCount(0);
});

test("/ lists the recess law with its count in the rules table", async ({ page }) => {
  await page.goto("/");
  const row = page.getByTestId("rules-table").getByRole("row").filter({ has: page.locator('a[href="/rule/recess-punishment"]') });
  await expect(row).toContainText(recessHandbooks.toLocaleString("en-US"));
  await expect(row.getByRole("link", { name: /49056/ })).toHaveAttribute("href", /leginfo\.legislature\.ca\.gov/);
  await noSeriousAxe(page);
});

for (const route of ["/data", "/map"]) {
  test(`${route} shows the recess count per law`, async ({ page }) => {
    await page.goto(route);
    const byLaw = page.getByRole("heading", { name: "By law" }).locator("xpath=..");
    // Short plain name (messages/en.json laws.short), then the state.
    const short = (
      JSON.parse(readFileSync(path.join(process.cwd(), "messages", "en.json"), "utf8")) as {
        laws: { short: Record<string, string> };
      }
    ).laws.short["recess-punishment"];
    await expect(
      byLaw.getByRole("link", { name: new RegExp(`^${(short ?? recess.title).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+— California$`) }),
    ).toHaveAttribute("href", "/rule/recess-punishment");
    const expected = recessHandbooks.toLocaleString("en-US");
    await expect(byLaw).toContainText(`${expected} documents with a clear match`);
    await noSeriousAxe(page);
  });
}

test("the defiance law page follows the card's current status", async ({ page }) => {
  await page.goto("/rule/defiance-suspension");
  await expect(page.locator("body")).toContainText(defiance.law.cite);
  if (defiance.status === "draft") {
    await expect(page.getByText("Still being checked.")).toBeVisible();
    await expect(page.locator("#counts")).toHaveCount(0);
  } else {
    await expect(page.getByText("Still being checked.")).toHaveCount(0);
    await expect(page.locator("#counts")).toBeVisible();
  }
});
