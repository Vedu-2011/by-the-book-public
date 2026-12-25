// Minnesota and Oklahoma on the site (BOARD "MN OK on next"): their own pages in English and Spanish, the home
// headline naming four states with the sum of the four index files, and an Oklahoma school found by search. Every
// expected number is read from public-data/live. 0 accessibility errors on each new page.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { personEntry } from "@/lib/ui/source-refs";

const LIVE = path.resolve(__dirname, "../../../public-data/live");
type Counts = { handbooksRead: number; handbooksWithConflict: number };
const counts = (file: string): Counts => JSON.parse(readFileSync(path.join(LIVE, file), "utf8")).counts;
const STATE_FILES = { CA: "index.json", IL: "states/il/index.json", MN: "states/mn/index.json", OK: "states/ok/index.json" };
const fmt = (n: number) => n.toLocaleString("en-US");

/** The first school in a state whose results have a clear finding. */
function schoolWithClear(state: "mn" | "ok"): { cds: string } {
  const dir = path.join(LIVE, "states", state, "results");
  for (const f of readdirSync(dir).sort()) {
    const r = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
    if (r.findings.some((x: { level: string; status: string }) => x.level === "clear" && x.status === "open")) return r;
  }
  throw new Error(`no ${state} school with a clear finding`);
}

async function noAxeErrors(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function noSidewaysScroll(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide).toBeLessThanOrEqual(1);
}

for (const [code, name] of [
  ["MN", "Minnesota"],
  ["OK", "Oklahoma"],
] as const) {
  const lower = code.toLowerCase() as "mn" | "ok";
  test(`/${lower} shows ${name}'s own counts and its law`, async ({ page }) => {
    const c = counts(STATE_FILES[code]);
    await page.goto(`/${lower}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByTestId("state-counts")).toContainText(`I pulled the text from ${fmt(c.handbooksRead)} ${name} school documents.`);
    await expect(page.getByTestId("state-counts")).toContainText(`${fmt(c.handbooksWithConflict)} have a rule that appears to conflict with ${name} law.`);
    await expect(page.getByRole("heading", { name: `The ${name} law I check` })).toBeVisible();
    // Clear matches that both blind readers confirmed: the page says so, and never calls the same findings maybes.
    await expect(page.getByText("A match stays clear only if both readers confirmed it.")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("treat these as maybes");
    await noSidewaysScroll(page);
    await noAxeErrors(page);
  });

  test(`/es/${lower} is in Spanish with the same counts`, async ({ page }) => {
    const c = counts(STATE_FILES[code]);
    await page.goto(`/es/${lower}`);
    await expect(page.getByTestId("state-counts")).toContainText(`Saqué el texto de ${c.handbooksRead.toLocaleString("es-MX")} documentos escolares de ${name}.`);
    await expect(page.getByRole("heading", { name: `La ley de ${name} que reviso` })).toBeVisible();
    await expect(page.getByText("Un hallazgo solo sigue siendo claro si ambos lectores lo confirmaron.")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("solo como posibilidades");
    await noAxeErrors(page);
  });

  test(`a ${name} school with a finding shows it and links back to /${lower}`, async ({ page }) => {
    const school = schoolWithClear(lower);
    await page.goto(`/${lower}/school/${school.cds}`);
    await expect(page.getByTestId("state-school-summary")).toContainText(`${name} law`);
    await expect(page.locator("main")).not.toContainText("treat these as maybes");
    await expect(page.getByTestId("state-check-note")).toContainText("A match stays clear only if both readers confirmed it.");
    await noSidewaysScroll(page);
    await noAxeErrors(page);
    await page.getByRole("link", { name: new RegExp(`Back to ${name}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/${lower}$`));
  });
}

for (const lower of ["mn", "ok"] as const) {
  test(`a /${lower} district page says how the clear matches were checked`, async ({ page }) => {
    const id = schoolWithClear(lower).cds;
    const schools = JSON.parse(readFileSync(path.join(LIVE, `states/${lower}/schools.json`), "utf8")) as {
      cds: string;
      districtCds: string;
    }[];
    const district = schools.find((s) => s.cds === id)!.districtCds;
    await page.goto(`/${lower}/district/${encodeURIComponent(district)}`);
    await expect(page.getByTestId("state-check-note")).toContainText("two separate AI readers");
    await expect(page.locator("main")).not.toContainText("treat these as maybes");
    await noAxeErrors(page);
  });
}

test("the home headline adds the four states and names them", async ({ page }) => {
  const all = Object.values(STATE_FILES).map(counts);
  const read = all.reduce((n, c) => n + c.handbooksRead, 0);
  const conflict = all.reduce((n, c) => n + c.handbooksWithConflict, 0);
  await page.goto("/");
  const phone = (page.viewportSize()?.width ?? 1440) < 640;
  if (phone) {
    await expect(page.getByTestId("home-phone-line")).toContainText(`Text pulled from ${fmt(read)} documents · ${fmt(conflict)} appear to conflict.`);
  } else {
    await expect(page.getByTestId("home-subline")).toContainText(
      `I pulled the text from ${fmt(read)} school documents in four states: California, Illinois, Minnesota, and Oklahoma`,
    );
  }
  await expect(page.locator("#headline")).toContainText(fmt(conflict));
  const table = page.getByTestId("rules-table");
  for (const [code, name] of [["MN", "Minnesota"], ["OK", "Oklahoma"]] as const) {
    const row = table.locator("tr", { hasText: name }).filter({ hasText: "On" }).first();
    await expect(row).toContainText(String(counts(STATE_FILES[code]).handbooksWithConflict));
  }
});

test("the rules table writes every state's name in full, in English and Spanish", async ({ page }) => {
  for (const [path, names] of [
    ["/", ["New Jersey", "Tennessee", "West Virginia"]],
    ["/es", ["Nueva Jersey", "Tennessee", "Virginia Occidental"]],
  ] as const) {
    await page.goto(path);
    const table = page.getByTestId("rules-table");
    for (const name of names) await expect(table).toContainText(name);
    // textContent, not innerText: the status words are set in small caps ("On" reads as "ON" through innerText).
    const cells = await table.locator("td").allTextContents();
    expect(cells.filter((c) => /^[A-Z]{2}$/.test(c.trim()))).toEqual([]);
  }
});

test("Spanish home names the four states", async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 1440) < 640, "the subline is a laptop line");
  await page.goto("/es");
  await expect(page.getByTestId("home-subline")).toContainText("de cuatro estados: California, Illinois, Minnesota y Oklahoma.");
});

test("search finds an Oklahoma school and opens its /ok page", async ({ page }) => {
  const id = schoolWithClear("ok").cds;
  const schools = JSON.parse(readFileSync(path.join(LIVE, "states/ok/schools.json"), "utf8")) as { cds: string; name: string }[];
  const name = schools.find((s) => s.cds === id)!.name;
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await expect(search).toHaveAttribute("data-ready", /true|false/);
  await search.fill(name);
  const link = page.locator(`a[href="/ok/school/${id}"]`).first();
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});

test("/judges shows the advocate's words with her name and permission line, once docs/SOURCES.md lists them", async ({ page }) => {
  const quote = JSON.parse(readFileSync(path.resolve(__dirname, "../../../messages/en.json"), "utf8")).judges.advocateQuote;
  const flat = (text: string) => text.replace(/\s+/g, " ");
  // The site's rule: the exact words inside her own entry in docs/SOURCES.md.
  const entry = personEntry(readFileSync(path.resolve(__dirname, "../../../docs/SOURCES.md"), "utf8"), "Cassie Creswell", "People quoted (permission given by email)");
  const listed = entry !== null && flat(entry).includes(flat(quote));
  for (const [url, title] of [["/judges", "What experts told me, and what I changed"], ["/es/judges", "Lo que me dijeron los expertos, y lo que cambié"]] as const) {
    await page.goto(url);
    const section = page.getByTestId("experts");
    if (!listed) {
      await expect(section.locator("blockquote", { hasText: "Illinois families" })).toHaveCount(0);
      continue;
    }
    await expect(section.getByRole("heading", { name: title, level: 2 })).toBeVisible();
    await expect(section.locator("blockquote", { hasText: "This seems like a helpful tool for Illinois families." })).toHaveCount(1);
    await expect(section).toContainText("Illinois Families for Public Schools");
    await noAxeErrors(page);
  }
});
