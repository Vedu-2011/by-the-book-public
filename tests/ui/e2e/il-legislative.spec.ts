// Illinois by state legislative district (ui-5 step 4). With a current states/il/legislative.json (totals equal to the
// Illinois index), /il lists every House and Senate district with its counts, and each row opens the district's page
// with its schools. Without one, /il shows no section. Numbers are read from the data folder the server uses
// (BTB_PUBLIC_DATA, or public-data/).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { LegislativeSchema } from "@/lib/ui/il-legislative-schema";
import { citedUrls } from "@/lib/ui/source-refs";

const DATA = process.env.BTB_PUBLIC_DATA ?? path.resolve(__dirname, "../../../public-data");
const IL = path.join(DATA, "live", "states", "il");
// Missing or unreadable JSON counts as absent, as in the app (readOptional).
const readJson = (file: string) => {
  try {
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  } catch {
    return null;
  }
};
const index = readJson(path.join(IL, "index.json"));
// Parsed with the site's own schema: a file the site rejects counts as absent.
const parsed = LegislativeSchema.safeParse(readJson(path.join(IL, "legislative.json")));
const file = parsed.success ? parsed.data : null;
const sources = readFileSync(path.resolve(__dirname, "../../../docs/SOURCES.md"), "utf8");
// The site's own rule for which links SOURCES.md cites.
const listed = citedUrls(sources);
// The Illinois card from the same engine folder the server uses (BTB_ENGINE_DIR), in cards/ or cards/drafts/ (as loadRule).
const ENGINE = process.env.BTB_ENGINE_DIR ?? path.resolve(__dirname, "../../../engine");
const ilCard =
  readJson(path.join(ENGINE, "cards", "il-recess.json")) ?? readJson(path.join(ENGINE, "cards", "drafts", "il-recess.json"));
// The same rules as lib/ui/il-legislative.ts loadIlLegislative; malformed data counts as "not current".
const current = (() => {
  try {
    return (
      ilCard?.status === "on" &&
      index !== null &&
      file !== null &&
      file.indexGeneratedAt === index.generatedAt &&
      file.counts.indexHandbooksRead === index.counts.handbooksRead &&
      file.counts.indexHandbooksThatAppearToConflict === index.counts.handbooksWithConflict &&
      file.houseDistricts.length > 0 &&
      file.senateDistricts.length > 0 &&
      [file.sources.tiger.house, file.sources.tiger.senate, file.sources.schools.url].every((u: string) =>
        listed.has(u),
      )
    );
  } catch {
    return false;
  }
})();
const onDisk = existsSync(path.join(IL, "legislative.json"));

// Merge gate: once the publisher's file is in the data, it must be usable (right shape, same Illinois snapshot via
// indexGeneratedAt, same totals, every dataset link in docs/SOURCES.md). Otherwise /il would quietly hide the section.
test("a legislative.json in the data is one the site shows", () => {
  test.skip(!onDisk || ilCard?.status !== "on", "no legislative.json yet, or Illinois is off");
  expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
  expect(current).toBe(true);
});

test("/il lists Illinois House and Senate districts with counts from legislative.json, or nothing without it", async ({ page }) => {
  await page.goto("/il");
  const section = page.getByTestId("il-legislative");
  if (!current || !file) {
    await expect(section).toHaveCount(0);
    return;
  }
  await expect(section.getByRole("heading", { name: "By state legislative district" })).toBeVisible();
  await expect(section.getByTestId("il-legislative-house")).toContainText(`${file.houseDistricts.length} districts`);
  await expect(section.getByTestId("il-legislative-senate")).toContainText(`${file.senateDistricts.length} districts`);
  await expect(section.getByTestId("il-legislative-source")).toContainText(file.sources.tiger.name);
  const { results } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze().then((r) => ({ results: r.violations }));
  expect(results.map((v) => v.id)).toEqual([]);
});

test("a district row opens its page: the same counts and its schools", async ({ page }) => {
  test.skip(!current || !file, "no current legislative.json");
  if (!file) return;
  const row = [...file.houseDistricts].sort((a, b) => b.handbooksThatAppearToConflict - a.handbooksThatAppearToConflict)[0];
  const n = Number(row.district);
  await page.goto("/il");
  await page.getByTestId("il-legislative-house").locator("summary").click();
  await page.getByRole("link", { name: new RegExp(`^House District ${n}\\s*:`) }).click();
  await expect(page).toHaveURL(new RegExp(`/il/legislative/house/${n}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`House District ${n}`);
  const counts = page.getByTestId("il-legislative-counts");
  await expect(counts).toContainText(`pulled from ${row.handbooksRead} document`);
  await expect(counts).toContainText(`${row.handbooksThatAppearToConflict} appear`);
  await expect(page.getByTestId("il-legislative-schools").locator("li")).toHaveCount(row.schoolIds.length);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.goto(`/es/il/legislative/senate/${Number(file.senateDistricts[0].district)}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("del Senado");
});
