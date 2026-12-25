// Design pass 4 (/check): progress counts, the result view, copy, scanned files, honest errors and the examples.
// /api/check is always stubbed here: no paid calls.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const rule = JSON.parse(readFileSync(path.join(process.cwd(), "engine", "cards", "recess-punishment.json"), "utf8"));
const LINK = "https://schools.example.org/files/handbook-2026-27.pdf";
const finding = {
  id: "check-1",
  cds: "99000010100001",
  docId: "a1b2c3d4e5f60718",
  ruleId: "recess-punishment",
  level: "clear",
  quote: "Students who do not finish their work will lose recess.",
  page: 31,
  sourceUrl: LINK,
  schoolYear: "2026-27",
  checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
  humanChecked: false,
  firstSeen: "2026-11-26",
  lastSeen: "2026-11-26",
  status: "open",
};

async function stub(page: Page, events: object[], status = 200) {
  await page.route("**/api/check", (route) =>
    route.fulfill({
      status,
      contentType: status === 200 ? "application/x-ndjson" : "application/json",
      body: status === 200 ? events.map((e) => JSON.stringify(e)).join("\n") + "\n" : JSON.stringify(events[0]),
    }),
  );
}

async function check(page: Page) {
  await page.goto("/check");
  await page.getByLabel("Link to the handbook").fill(LINK);
  await page.getByRole("button", { name: "Check it", exact: true }).click();
}

test("progress shows real counts as a step list", async ({ page }) => {
  // The check is still running: the stream stays open, so the page stays on the last step it heard about.
  // (page.route can only send a finished answer, and a stream that ends with no result shows the friendly error.)
  await page.addInitScript(() => {
    const events = [
      { type: "progress", stage: "fetching" },
      { type: "progress", stage: "reading", done: 31, total: 85 },
    ];
    const realFetch = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.includes("/api/check")) return realFetch(input, init);
      const body = new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(events.map((e) => JSON.stringify(e)).join("\n") + "\n"));
        },
      });
      return Promise.resolve(new Response(body, { headers: { "content-type": "application/x-ndjson" } }));
    };
  });
  await check(page);
  await expect(page.getByText("Reading page 31 of 85")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Checking your handbook" })).toBeVisible();
});

test("a finding shows the handbook sheet, the law slip and copies a plain summary", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only here");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await stub(page, [
    { type: "progress", stage: "reading", done: 85, total: 85 },
    { type: "progress", stage: "checking", done: 1, total: 1 },
    { type: "progress", stage: "done" },
    { type: "result", findings: [finding], pagesRead: 80, rules: { [rule.id]: rule }, scanned: false, pageLimit: 80 },
  ]);
  await check(page);
  await expect(page.getByRole("heading", { name: "1 passage appears to conflict with California law" })).toBeVisible();
  await expect(page.getByText("We read the first 80 pages of this handbook.")).toBeVisible();
  await expect(page.getByText("We read 80 pages.")).toHaveCount(0); // said once, not twice
  const result = page.locator('section[aria-labelledby="result"]');
  await expect(result.getByText(finding.quote)).toBeVisible();
  await expect(result.getByText(`This handbook text appears to conflict with ${rule.law.cite}`)).toBeVisible();
  // The date we read it is shown with every finding (wording rule).
  await expect(result.getByText(/^Read on [A-Z][a-z]{2} \d{1,2}, \d{4}$/)).toBeVisible();

  await page.getByRole("button", { name: "Copy this result" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  // The site's headers let no page read the clipboard (it never needs to), so paste the text like a person would.
  await page.evaluate(() => {
    const box = Object.assign(document.createElement("textarea"), { id: "paste-here" });
    document.body.append(box);
    box.focus();
  });
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.locator("#paste-here")).not.toHaveValue("");
  const copied = await page.locator("#paste-here").inputValue();
  await page.evaluate(() => document.getElementById("paste-here")?.remove());
  expect(copied).toContain(`“${finding.quote}”`);
  expect(copied).toContain("Page 31");
  expect(copied).toContain(`Handbook: ${LINK}`);
  expect(copied).toContain("appears to conflict");
  expect(copied).toContain("This is not legal advice.");
  expect(copied).not.toMatch(/illegal|violat|broke the law/i);

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  await page.getByRole("button", { name: "Check another handbook" }).click();
  await expect(page.getByLabel("Link to the handbook")).toHaveValue("");
  await expect(page.getByLabel("Link to the handbook")).toBeFocused();
});

test("nothing found lists the laws we check", async ({ page }) => {
  await stub(page, [{ type: "result", findings: [], pagesRead: 12, rules: {} }]);
  await check(page);
  await expect(page.getByRole("heading", { name: "Nothing found for the laws we check" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The laws we checked" })).toBeVisible();
  await expect(page.getByRole("link", { name: rule.law.cite })).toBeVisible();
});

test("a scanned file says we couldn't read it, not 'nothing found'", async ({ page }) => {
  await stub(page, [{ type: "result", findings: [], pagesRead: 40, rules: {}, scanned: true, pageLimit: null }]);
  await check(page);
  await expect(page.getByRole("heading", { name: "We couldn’t read the words in this file" })).toBeVisible();
  await expect(page.getByText("Nothing found for the laws we check")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy this result" })).toHaveCount(0);
});

test("a private link gets a plain error with what to do next", async ({ page }) => {
  await stub(page, [{ type: "error", error: "private" }]);
  await check(page);
  const alert = page.getByTestId("check-error");
  await expect(alert.getByRole("heading", { name: "That handbook isn’t public" })).toBeVisible();
  await expect(alert).toContainText("download the PDF and upload it here");
});

test("the daily limit is explained", async ({ page }) => {
  await stub(page, [{ type: "error", error: "limit" }], 429);
  await check(page);
  await expect(page.getByTestId("check-error")).toContainText("try again tomorrow");
});

test("an example handbook fills the link and starts a check", async ({ page }) => {
  let sent: string | null = null;
  await page.route("**/api/check", async (route) => {
    sent = (JSON.parse(route.request().postData() ?? "{}") as { url?: string }).url ?? null;
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: JSON.stringify({ type: "result", findings: [], pagesRead: 3, rules: {} }) + "\n",
    });
  });
  await page.goto("/check");
  const examples = page.getByRole("listitem").getByRole("button");
  await expect(examples).toHaveCount(3);
  await expect(page.getByText("Has a clear match")).toBeVisible();
  await expect(page.getByText("A possible match")).toBeVisible();
  await examples.first().click();
  await expect(page.getByRole("heading", { name: "Nothing found for the laws we check" })).toBeVisible();
  expect(sent).toMatch(/^https?:\/\//);
  await expect(page.getByLabel("Link to the handbook")).toHaveValue(sent!);
});

test("after a Word file is refused, the link box works again", async ({ page }) => {
  await page.goto("/check");
  await page.getByText("Or upload a PDF instead").click();
  await page.getByLabel("Or upload a PDF").setInputFiles({
    name: "handbook.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  });
  await expect(page.getByLabel("Link to the handbook")).toBeDisabled();
  await page.getByRole("button", { name: "Check it", exact: true }).click();
  await expect(page.getByTestId("check-error")).toContainText("save the handbook as a PDF");
  await expect(page.getByLabel("Link to the handbook")).toBeEnabled();
});

test("a chosen PDF can be removed to use a link instead", async ({ page }) => {
  await page.goto("/check");
  await page.getByText("Or upload a PDF instead").click();
  await page.getByLabel("Or upload a PDF").setInputFiles({
    name: "handbook.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(page.getByLabel("Link to the handbook")).toBeDisabled();
  await page.getByRole("button", { name: "Remove this file and use a link instead" }).click();
  await expect(page.getByLabel("Link to the handbook")).toBeEnabled();
});
