// /data and /data/codebook: research tables listed with row counts from MANIFEST.json, every file downloads,
// both languages pass axe at phone and desktop sizes, and nothing overflows the phone screen sideways.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

interface ManifestFile { file: string; state?: string; format?: string; rows?: number }

async function combined(request: import("@playwright/test").APIRequestContext): Promise<ManifestFile[]> {
  const res = await request.get("/data/files/MANIFEST.json");
  expect(res.status()).toBe(200);
  return ((await res.json()) as { files: ManifestFile[] }).files.filter((f) => f.state === "ALL");
}

test("/data lists the research tables with rows from the manifest, and each file downloads", async ({ page, request }) => {
  const files = await combined(request);
  await page.goto("/data");
  const block = page.getByTestId("research-dataset");
  for (const f of files.filter((x) => x.format === "csv")) {
    await expect(block.getByRole("cell", { name: f.rows!.toLocaleString("en-US"), exact: true })).toBeVisible();
  }
  for (const f of files) expect((await request.get(`/data/files/${f.file}`)).status(), f.file).toBe(200);
  await page.getByRole("link", { name: /^Codebook:/ }).click();
  await expect(page).toHaveURL(/\/data\/codebook$/);
  await expect(page.getByRole("heading", { level: 1, name: "Codebook" })).toBeVisible();
});

for (const [path, words] of [["/data", "An AI (Claude) sorted this list and re-checked it on December 28, 2026"], ["/es/data", "Una IA (Claude) clasificó esta lista y la volvió a revisar el 28 de diciembre de 2026"]] as const) {
  test(`${path} says an AI sorted the law list, right above the States table and the list download`, async ({ page }) => {
    await page.goto(path);
    const section = page.getByTestId("state-status");
    const pairs = [
      [section.getByTestId("ai-note-states"), section.getByRole("region")],
      [section.getByTestId("ai-note-list"), section.locator('a[href="/data/files/recess-withholding-states.csv"]')],
    ] as const;
    for (const [note, below] of pairs) {
      await expect(note).toBeVisible();
      await expect(note).toContainText(words);
      await expect(note.getByRole("link")).toHaveAttribute("href", /by-the-book-public\/issues/);
      const [n, b] = [(await note.boundingBox())!, (await below.boundingBox())!];
      const gap = b.y - (n.y + n.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(60);
    }
  });
}

for (const path of ["/data", "/es/data", "/data/codebook", "/es/data/codebook"]) {
  test(`${path} passes axe and fits the screen`, async ({ page }) => {
    await page.goto(path);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
