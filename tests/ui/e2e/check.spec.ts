import { expect, test } from "@playwright/test";
import { liveCases } from "./live-data";

const HANDBOOK_URL = liveCases.clear.result.findings.find(
  (finding) => finding.status === "open" && finding.level === "clear" && /^https?:\/\//i.test(finding.sourceUrl),
)!.sourceUrl;

async function stubCheckApi(page: import("@playwright/test").Page, body: string, status = 200, contentType = "application/x-ndjson") {
  let requests = 0;
  await page.route("**/api/check", async (route) => {
    requests += 1;
    await route.fulfill({ status, contentType, body });
  });
  return () => requests;
}

test("a pasted handbook link offers a check without making a check request", async ({ page }) => {
  const requestCount = await stubCheckApi(page, "{}");
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await search.focus(); // the school list loads on focus (audit P1)
  await expect(search).toHaveAttribute("data-ready", "true");
  await search.fill(HANDBOOK_URL);
  const checkLink = page.getByRole("link", { name: "Check this handbook instead" });
  await expect(checkLink).toBeVisible();
  await checkLink.click();
  await expect(page).toHaveURL(new RegExp(`/check\\?url=${encodeURIComponent(HANDBOOK_URL)}`));
  await expect(page.getByLabel("Link to the handbook")).toHaveValue(HANDBOOK_URL);
  expect(requestCount()).toBe(0);
});

test("a valid handbook check uses a stubbed API response", async ({ page }) => {
  const events = [
    { type: "progress", stage: "fetching" },
    { type: "result", findings: [], pagesRead: 1, rules: {} },
  ].map((event) => JSON.stringify(event)).join("\n");
  const requestCount = await stubCheckApi(page, `${events}\n`);

  await page.goto("/check");
  await page.getByLabel("Link to the handbook").fill(HANDBOOK_URL);
  await page.getByRole("button", { name: "Check it", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Nothing found" })).toBeVisible();
  await expect(page.getByText("We read 1 page.")).toBeVisible();
  expect(requestCount()).toBe(1);
});

test("a private link gets a friendly stubbed error", async ({ page }) => {
  const requestCount = await stubCheckApi(
    page,
    JSON.stringify({ type: "error", error: "bad_url" }),
    400,
    "application/json",
  );

  await page.goto("/check");
  await page.getByLabel("Link to the handbook").fill("http://localhost/secret");
  await page.getByRole("button", { name: "Check it", exact: true }).click();
  await expect(page.getByTestId("check-error")).toContainText("doesn't look like a link to a public web page");
  expect(requestCount()).toBe(1);
});

test("a Word file gets a PDF message without calling the API", async ({ page }) => {
  const requestCount = await stubCheckApi(page, "{}");

  // Wait for the form to be live: a file picked before hydration never reaches React's state.
  await page.goto("/check", { waitUntil: "networkidle" });
  await page.getByLabel("Or upload a PDF").setInputFiles({
    name: "handbook.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  });
  await page.getByRole("button", { name: "Check it", exact: true }).click();
  await expect(page.getByTestId("check-error")).toContainText("save the handbook as a PDF");
  expect(requestCount()).toBe(0);
});
