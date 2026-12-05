// /repealed: handbooks that still print the recess rule SB 291 repealed. Numbers match /data/deadlaw.json, both
// languages load, every handbook has its "may have been updated" line, and the page is linked from home, /judges,
// /story and an affected school's page. Wording never goes past "still prints a repealed rule".
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const BANNED = /illegal|violat|broke the law|ilegal|\bviola\b|infring/i;

interface Total {
  citationId: string;
  handbooks: number;
  schools: number;
}
interface Row {
  handbookId: string;
}

async function deadlaw(request: import("@playwright/test").APIRequestContext) {
  const body = (await (await request.get("/data/deadlaw.json")).json()) as { totals: Total[]; rows: Row[] };
  const ca = body.totals.find((t) => t.citationId === "ca-edc-44807-5")!;
  return { ca, rows: body.rows };
}

test("/repealed numbers and handbooks match /data/deadlaw.json", async ({ page, request }) => {
  const { ca } = await deadlaw(request);
  await page.goto("/repealed");
  await expect(page.getByTestId("repealed-headline")).toContainText(`${ca.handbooks} California handbooks`);
  await expect(page.getByTestId("repealed-headline")).toContainText(`${ca.schools} schools`);
  await expect(page.getByTestId("repealed-row")).toHaveCount(ca.handbooks);
  await expect(page.getByText("This handbook may have been updated since the date shown.")).toHaveCount(ca.handbooks + 1);
  const ours = await page.locator("main").evaluate((m) => {
    const c = m.cloneNode(true) as HTMLElement;
    c.querySelectorAll("blockquote").forEach((b) => b.remove());
    return c.innerText;
  });
  expect(ours).not.toMatch(BANNED);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test("/es/repealed is in Spanish", async ({ page, request }) => {
  const { ca } = await deadlaw(request);
  const res = await page.goto("/es/repealed");
  expect(res?.status()).toBe(200);
  await expect(page.getByTestId("repealed-headline")).toContainText(`${ca.handbooks} manuales de California`);
  await expect(page.getByTestId("repealed-row")).toHaveCount(ca.handbooks);
  expect(await page.locator("main").innerText()).not.toMatch(/\bilegal\b|\bviola\b|infring/i);
});

test("/repealed is linked from home, /judges, /story and an affected school page", async ({ page, request }) => {
  const { rows } = await deadlaw(request);
  await page.goto("/");
  await expect(page.getByTestId("home-repealed").locator("a[href='/repealed']")).toHaveCount(1);
  await page.goto("/judges");
  await expect(page.locator("section[aria-labelledby=demos] a[href='/repealed']")).toHaveCount(1);
  await page.goto("/story");
  await expect(page.locator("#story-repealed")).toHaveCount(1);
  const results = (await (await request.get("/data/results.json")).json()) as unknown;
  const list = (Array.isArray(results) ? results : ((results as { results: unknown[] }).results ?? [])) as {
    cds: string;
    docs: { id: string }[];
  }[];
  const ids = new Set(rows.map((r) => r.handbookId));
  const school = list.find((r) => r.docs?.some((d) => ids.has(d.id)));
  test.skip(!school, "results.json does not list docs");
  await page.goto(`/school/${school!.cds}`);
  const note = page.getByTestId("repealed-note");
  await expect(note).toBeVisible();
  await note.getByRole("link").click();
  await expect(page).toHaveURL(/\/repealed#handbook-[0-9a-f]{16}$/);
});

test("a saved /check example skips the step card and says it is from the statewide read", async ({ page }) => {
  await page.goto("/check?example=clear");
  await expect(page.getByTestId("saved-read")).toContainText(/From our statewide read on /, { timeout: 5000 });
  await expect(page.getByText("Getting the file")).toHaveCount(0);
});
