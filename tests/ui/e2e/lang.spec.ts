// The EN / ES switch: Spanish pages live under /es, the choice stays in the URL, <html lang> follows,
// law and handbook quotes stay in English, and every page passes axe in both languages.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { liveCases } from "./live-data";

const ES_MESSAGES = JSON.parse(readFileSync(path.join(process.cwd(), "messages/es.json"), "utf8")) as {
  rule: { lawTextLabel: string };
};

const clear = liveCases.clear.school.cds;
const PAGES = ["/", "/check", "/map", "/method", "/data", `/school/${clear}`, "/rule/recess-punishment"];
const es = (path: string) => (path === "/" ? "/es" : `/es${path}`);

const BANNED_EN = /\billegal\b|\bviolat|broke the law/i;
const BANNED_ES = /\bilegal(es)?\b|\bviol(a|an|aron|ado|ada|ación)\b|\binfring|rompió la ley/i;

async function seriousAxe(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  return axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
}

test("the switch moves between languages on the same page and the choice sticks", async ({ page }) => {
  await page.goto("/map");
  const group = page.getByRole("group", { name: "Language" });
  await expect(group.getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "true");
  await group.getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es\/map$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("group", { name: "Idioma" }).getByRole("link", { name: "Español" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  // Every link in the site's own menu stays in Spanish.
  const navHrefs = await page.locator("header nav a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(navHrefs.length).toBeGreaterThan(3);
  for (const href of navHrefs) expect(href).toMatch(/^\/es(\/|$)/);
  // Going to another page keeps Spanish.
  await page.locator("header nav a[href='/es/method']").click();
  await expect(page).toHaveURL(/\/es\/method$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  // And back to English on the same page.
  await page.getByRole("group", { name: "Idioma" }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/method$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("switching keeps the ?url= and #section", async ({ page }) => {
  await page.goto("/check?url=https%3A%2F%2Fexample.org%2Fhandbook.pdf");
  await page.getByRole("group", { name: "Language" }).getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es\/check\?url=https%3A%2F%2Fexample\.org%2Fhandbook\.pdf$/);
  await expect(page.locator("input[type='url']").first()).toHaveValue("https://example.org/handbook.pdf");
  await page.goto("/method#test");
  await page.getByRole("group", { name: "Language" }).getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es\/method#test$/);
});

test("a Spanish school page: Spanish words, English quotes, Spanish links", async ({ page }) => {
  await page.goto(es(`/school/${clear}`));
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  // The label's wording is Codex's (messages/es.json); read it from there so a copy edit can't break this check.
  await expect(page.getByText(ES_MESSAGES.rule.lawTextLabel).first()).toBeVisible();
  // The handbook sentence and the law sentence are read as English by screen readers.
  expect(await page.locator("blockquote [lang='en'], blockquote[lang='en']").count()).toBeGreaterThan(0);
  const main = await page.locator("main").innerText();
  expect(main).toMatch(/parece estar en conflicto con/i);
  expect(main).not.toMatch(BANNED_ES);
  await expect(page.locator("main a[href^='/es/rule/']").first()).toBeVisible();
});

test("unknown addresses get the site's own page-not-found in both languages", async ({ page }) => {
  const en = await page.goto("/no-such-page");
  expect(en?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("Page not found");
  const spanish = await page.goto("/es/no-such-page");
  expect(spanish?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("h1")).toHaveText("No encontramos la página");
});

for (const path of PAGES) {
  test(`${path} passes axe and keeps the wording rule in English and Spanish`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(await page.locator("main").innerText()).not.toMatch(BANNED_EN);
    expect(await seriousAxe(page)).toEqual([]);

    await page.goto(es(path));
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    expect(await page.locator("main").innerText()).not.toMatch(BANNED_ES);
    expect(await seriousAxe(page)).toEqual([]);
  });
}
