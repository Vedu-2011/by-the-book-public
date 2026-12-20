// End-to-end check of the built extension (extension/dist) in Chromium, against the live site (no AI spend: the two
// sample handbooks are answered from the saved statewide read; the third link is our own icon file, which the check
// refuses before any AI runs). Loads the extension unpacked, opens its popup page in preview mode
// (popup.html?url=…, the same code path after the tab link is read), and checks the three answers.
// Saves 3 screenshots (1280x800) and a raw video for the clip.
// Run: node extension/build.mjs && node extension/e2e.mjs [--shots <dir>] [--video <dir>]
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, "dist");
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const shotsDir = arg("--shots");
const videoDir = arg("--video");
const SIZE = { width: 1280, height: 800 };
// Slower when recording, so the clip can be watched (about 12 s for the first handbook).
const PACE = videoDir ? 2.2 : 1;
const pause = (page, ms) => page.waitForTimeout(ms * PACE);

// The sample handbooks /check offers (components/check-form.tsx examples, picked from the published data).
const MATCH = "https://core-docs.s3.us-east-1.amazonaws.com/documents/asset/uploaded_file/2737/cbala/3305509/Charles_Brown_Handbook_25-26.pdf";
const CLEAN = "https://cdn.prod.website-files.com/698dfd853da66b824162781f/6ac406886d6abd34eb082765_DOSA%20Parent%20and%20Student%20Handbook%2026-27.pdf";
const NOT_HANDBOOK = "https://getbythebook.vercel.app/favicon.ico";

/** Chrome's id for an unpacked extension: sha256 of its folder path, first 32 hex digits written as a–p. */
function unpackedId(dir) {
  const hex = createHash("sha256").update(dir).digest("hex").slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");
}

const failures = [];
function expect(ok, message) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${message}`);
  if (!ok) failures.push(message);
}

const backdrop = readFileSync(path.join(here, "e2e-backdrop.html"), "utf8");

const profile = mkdtempSync(path.join(os.tmpdir(), "btb-ext-"));
if (videoDir) mkdirSync(videoDir, { recursive: true });
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  viewport: SIZE,
  deviceScaleFactor: 1,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  ...(videoDir ? { recordVideo: { dir: videoDir, size: SIZE } } : {}),
});
const id = unpackedId(dist);
const origin = `chrome-extension://${id}`;

/** Opens the popup for a link and dresses the page as "the handbook tab with the popup open" for screenshots. */
async function openPopup(url, title) {
  const page = await context.newPage();
  const q = new URLSearchParams({ url, title });
  await page.goto(`${origin}/popup.html?${q}`);
  await page.evaluate(
    ({ html, label }) => {
      // Screenshot dressing only: a plain stand-in for the browser behind the popup (no school content).
      const host = document.createElement("div");
      host.id = "e2e-backdrop";
      host.innerHTML = html.replace("{label}", label);
      document.documentElement.prepend(host);
      document.documentElement.classList.add("e2e-scene");
    },
    { html: backdrop, label: title },
  );
  await page.waitForSelector("[data-testid=check]", { timeout: 15000 }).catch(() => {});
  return page;
}

async function shot(page, name) {
  if (!shotsDir) return;
  mkdirSync(shotsDir, { recursive: true });
  await page.screenshot({ path: path.join(shotsDir, name) });
}

try {
  // 1. A handbook with a clear match: finding + note + copy.
  const match = await openPopup(MATCH, "Charles_Brown_Handbook_25-26.pdf");
  expect((await match.title()) === "By the Book", "popup page loads from the unpacked extension");
  expect((await match.textContent("[data-testid=tab-label]"))?.includes("Charles Brown Handbook 25-26"), "shows the tab's handbook name");
  await pause(match, 900);
  await match.click("[data-testid=check]");
  await match.waitForSelector("[data-testid=result-found]", { timeout: 60000 });
  const verdict = await match.textContent(".verdict");
  expect(/passages? appears? to conflict with California law/.test(verdict ?? ""), `match verdict: "${verdict}"`);
  const first = match.locator("[data-testid=finding]").first();
  const quote = await first.locator(".quote").textContent();
  expect((quote ?? "").includes("Loss of recess"), "shows the exact quote");
  expect(((await first.locator(".level").textContent()) ?? "").includes("Page 19"), "shows the page");
  expect((await first.locator(".law a").getAttribute("href"))?.startsWith("https://leginfo.legislature.ca.gov/"), "links the law text");
  expect(((await match.textContent("[data-testid=result-found]")) ?? "").includes("This is not legal advice."), "says it is not legal advice");
  await pause(match, 1200);
  await shot(match, "1-match.png");
  await first.locator("[data-testid=note-draft]").click();
  await pause(match, 500);
  const note = await first.locator("textarea").inputValue();
  expect(note.includes("appears to conflict with California Education Code § 49056"), "note uses the site's wording");
  expect(!/illegal|violat|broke the law/i.test(note), "note has no banned words");
  expect((await first.locator("[data-testid=note-mailto]").getAttribute("href"))?.startsWith("mailto:?subject="), "Open in email link is ready");
  // Show the note's middle: the quote and the "appears to conflict with" line.
  await first.locator("textarea").evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    el.scrollTop = el.scrollHeight * 0.28;
  });
  await pause(match, 800);
  await first.locator("[data-testid=note-copy]").click();
  await pause(match, 400);
  const status = await first.locator("[role=status]").textContent();
  expect(status === "Copied.", `copy status: "${status}"`);
  // Chrome won't grant clipboard-read to an extension page in a test, so reading it back is a bonus check only.
  const copied = await match.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  if (copied !== null) expect(copied === note, "the clipboard holds the note");
  await pause(match, 1500);
  await shot(match, "2-note.png");
  await match.close();

  // 2. A handbook where nothing was found.
  const clean = await openPopup(CLEAN, "DOSA Parent and Student Handbook 26-27.pdf");
  await clean.click("[data-testid=check]");
  await clean.waitForSelector("[data-testid=result-none]", { timeout: 60000 });
  expect(((await clean.textContent(".verdict")) ?? "") === "Nothing found for the laws we check", "clean sample: nothing found");
  await clean.close();

  // 3. Not a handbook: "Can't tell".
  const odd = await openPopup(NOT_HANDBOOK, "favicon.ico");
  await odd.click("[data-testid=check]");
  await odd.waitForSelector("[data-testid=result-cant_tell]", { timeout: 90000 });
  const label = await odd.textContent(".verdict-label");
  expect(label === "Can't tell", `non-handbook: "${label}" / "${await odd.textContent(".verdict")}"`);
  await odd.waitForTimeout(600);
  await shot(odd, "3-cant-tell.png");
  await odd.close();

  // 4. A browser page is never sent.
  const local = await context.newPage();
  await local.goto(`${origin}/popup.html?url=${encodeURIComponent("chrome://settings")}`);
  await local.waitForSelector("[data-testid=result-cant_tell]");
  expect((await local.locator("[data-testid=check]").count()) === 0, "a browser page shows Can't tell with no check button");
  await local.close();
} finally {
  await context.close();
}

if (failures.length) {
  console.log(`\n${failures.length} FAILED`);
  process.exit(1);
}
console.log("\nAll extension checks passed.");
