// More than one state, against the real data (no Illinois data is published yet, and its card is a draft):
// /il says "coming soon" with no quotes or counts; home lists both states; California pages keep their own law.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { liveCases, ruleFor } from "./live-data";

// The Illinois card is in engine/cards/ once switched on, in engine/cards/drafts/ before.
const ilFile = ["engine/cards/il-recess.json", "engine/cards/drafts/il-recess.json"]
  .map((f) => path.join(process.cwd(), f))
  .find((f) => existsSync(f)) as string;
const il = JSON.parse(readFileSync(ilFile, "utf8")) as {
  id: string;
  title: string;
  status: string;
  law: { cite: string };
  tests: { positive: { text: string }[] };
};
const ilIndexFile = path.join(process.cwd(), "public-data/live/states/il/index.json");
const ilSchoolsFile = path.join(process.cwd(), "public-data/live/states/il/schools.json");
const ilSchools = existsSync(ilSchoolsFile)
  ? (JSON.parse(readFileSync(ilSchoolsFile, "utf8")) as { cds: string; name: string; districtCds: string }[])
  : [];
const ilResultsDir = path.join(process.cwd(), "public-data/live/states/il/results");
const ilFindingResult = existsSync(ilResultsDir)
  ? readdirSync(ilResultsDir)
      .filter((file) => file.endsWith(".json"))
      .map(
        (file) =>
          JSON.parse(readFileSync(path.join(ilResultsDir, file), "utf8")) as {
            cds: string;
            findings: { ruleId: string; status: string; quote: string }[];
          },
      )
      .find((result) => result.findings.some((finding) => finding.ruleId === il.id && finding.status === "open"))
  : undefined;
const ilLive = il.status === "on" && existsSync(ilIndexFile) && ilSchools.length > 0;
const firstIlSchool = ilSchools.find((school) => school.cds === ilFindingResult?.cds) ?? ilSchools[0];
const ilFindingQuote = ilFindingResult?.findings.find(
  (finding) => finding.ruleId === il.id && finding.status === "open",
)?.quote;
const BANNED_ES = /\bilegal(es)?\b|\bviol(a|an|aron|ado|ada|ación)\b|\binfring|rompió la ley/i;
const californiaLaws = [ruleFor("recess-punishment"), ruleFor("defiance-suspension")];
// A law page's heading is the law's plain short name (messages/en.json laws.short), else the card title.
const SHORT = (
  JSON.parse(readFileSync(path.join(process.cwd(), "messages/en.json"), "utf8")) as {
    laws: { short: Record<string, string> };
  }
).laws.short;

async function noSeriousAxe(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

test("/il says coming soon and shows no Illinois quote while the card is a draft", async ({ page }) => {
  test.skip(ilLive, "the Illinois card is on");
  await page.goto("/il");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Illinois");
  await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
  const body = page.locator("body");
  for (const t of il.tests.positive) await expect(body).not.toContainText(t.text);
  await expect(body).not.toContainText(/appears? to conflict with Illinois law/);
  await noSeriousAxe(page);
});

test("/es/il is in Spanish around the same notice", async ({ page }) => {
  await page.goto("/es/il");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  expect(await page.locator("main").innerText()).not.toMatch(BANNED_ES);
  await noSeriousAxe(page);
});

test("both California law pages follow each card's current status", async ({ page }) => {
  for (const law of californiaLaws) {
    expect(law.jurisdiction).toBe("CA");
    await page.goto(`/rule/${law.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHORT[law.id] ?? law.title);
    await expect(page.locator("body")).toContainText(law.law.cite);
    if (law.status === "on") {
      await expect(page.locator("#counts")).toBeVisible();
      await expect(page.getByText("Still being checked.")).toHaveCount(0);
    } else {
      await expect(page.getByText("Still being checked.")).toBeVisible();
      await expect(page.locator("#counts")).toHaveCount(0);
    }
    await expect(page.locator("body")).not.toContainText(/105 ILCS|27-715/i);
  }
});

test("both California law pages keep Spanish language and safe wording", async ({ page }) => {
  for (const law of californiaLaws) {
    await page.goto(`/es/rule/${law.id}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    expect(await page.locator("main").innerText()).not.toMatch(BANNED_ES);
    await expect(page.locator("body")).toContainText(law.law.cite);
  }
});

test("California pages never name the Illinois law", async ({ page }) => {
  const paths = [
    `/school/${liveCases.clear.school.cds}`,
    `/district/${liveCases.district.code}`,
    "/map",
    "/rule/recess-punishment",
    "/check",
    "/data",
  ];
  for (const url of [...paths, ...paths.map((url) => `/es${url}`)]) {
    await page.goto(url);
    await expect(page.locator("body"), url).not.toContainText(/105 ILCS|27-715/i);
  }
  // /story covers both states: only its own Illinois step, and the Illinois group in the laws list, may name the
  // Illinois law.
  for (const url of ["/story", "/es/story"]) {
    await page.goto(url);
    const steps = page.locator("[data-slide]").filter({ hasNot: page.locator("#story-illinois") });
    expect(await steps.count(), url).toBeGreaterThan(0);
    const texts = await steps.evaluateAll((els) =>
      els.map((el) => {
        const copy = el.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[data-state="IL"]').forEach((n) => n.remove());
        return copy.textContent ?? "";
      }),
    );
    for (const text of texts) expect(text, url).not.toMatch(/105 ILCS|27-715/i);
  }
});

test("Illinois page follows the card's current draft or live state", async ({ page }) => {
  await page.goto("/il");
  const body = page.locator("body");
  if (!ilLive) {
    await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
    for (const positive of il.tests.positive) await expect(body).not.toContainText(positive.text);
    await expect(body).not.toContainText(/105 ILCS|27-715|appears? to conflict with Illinois law/i);
    return;
  }

  const lawSection = page.locator("section[aria-labelledby='il-law']");
  await expect(lawSection).toContainText("105 ILCS 5/27-715(e)");
  await expect(lawSection).toContainText(`What ${il.law.cite} says`);
  await expect(body).not.toContainText("California Education Code");
  await expect(page.locator("#il-counts")).toBeVisible();
  await expect(page.locator("svg path")).toHaveCount(102);
  await noSeriousAxe(page);
});

test("Illinois school and district pages show only Illinois context when live data exists", async ({ page }) => {
  test.skip(!ilLive || !firstIlSchool, "Illinois school data is not published while its card is a draft");
  await page.goto(`/il/school/${firstIlSchool!.cds}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(firstIlSchool!.name);
  await expect(page.locator("body")).toContainText("105 ILCS 5/27-715(e)");
  await expect(page.locator("body")).toContainText(ilFindingQuote!);
  await expect(page.locator("body")).not.toContainText("California Education Code");

  await page.goto(`/il/district/${firstIlSchool!.districtCds}`);
  await expect(page.locator("body")).toContainText(firstIlSchool!.name);
  await expect(page.locator("body")).not.toContainText("California Education Code");
});

test("search finds a California and an Illinois school when both states are live", async ({ page }) => {
  test.skip(!ilLive || !firstIlSchool, "Illinois search entries are absent while its card is a draft");
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await search.focus();
  await expect(search).toHaveAttribute("data-ready", "true");

  for (const sample of [
    { name: liveCases.clear.school.name, state: "California" },
    { name: firstIlSchool!.name, state: "Illinois" },
  ]) {
    await search.fill(sample.name);
    const result = page.getByTestId("search-results").locator("li").first();
    await expect(result).toContainText(sample.state);
    await expect(result.getByRole("link")).toBeVisible();
  }
});

test("Spanish Illinois school page has Spanish language and no banned wording when live", async ({ page }) => {
  test.skip(!ilLive || !firstIlSchool, "Illinois school data is not published while its card is a draft");
  await page.goto(`/es/il/school/${firstIlSchool!.cds}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  expect(await page.locator("main").innerText()).not.toMatch(BANNED_ES);
  await noSeriousAxe(page);
});

test("home names each live state and lists its rules", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "desktop") {
    await expect(page.getByTestId("home-subline")).toContainText(ilLive ? /California, Illinois/ : /California/);
  }
  const rules = page.getByTestId("rules-table");
  await expect(rules).toContainText("California");
  if (ilLive) await expect(rules.getByRole("link", { name: /recess/i }).last()).toHaveAttribute("href", /^\/rule\//);
});

test("search results say which state each school is in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("elementary");
  const first = page.getByTestId("search-results").locator("li").first();
  await expect(first).toContainText(/California|Illinois/);
});

// Like California's school pages, an id that wasn't prerendered streams the not-found page (status 200 once streaming
// starts), so check what the person sees.
test("an unknown Illinois school or district shows the same not-found message as California", async ({ page }) => {
  for (const [url, text] of [
    ["/il/school/999999999999999", "We don't have that school"],
    ["/il/district/99999999999", "We don't have that district"],
  ] as const) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(text);
  }
});

test("a school or district id we don't have: the tab title says the same as the heading, in both states and languages", async ({
  page,
}) => {
  for (const [url, text] of [
    ["/school/00000000000000", "We don't have that school"],
    ["/district/9999999", "We don't have that district"],
    ["/il/school/bad", "We don't have that school"],
    ["/il/district/00000000000", "We don't have that district"],
    ["/es/il/school/bad", "No tenemos esa escuela"],
  ] as const) {
    // Twice: the second visit is served from Next's cache, which once dropped the title.
    for (let i = 0; i < 2; i++) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 }), url).toHaveText(text);
      await expect(page, url).toHaveTitle(`${text} · By the Book`);
    }
  }
});
