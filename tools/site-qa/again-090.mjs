// Job 090 review: click "Check another handbook" while a LIVE check's logic step is still streaming. The old stream's
// late events must not bring its steps back or lock the form. One AI check. Then a saved example must still work.
// Usage: node tools/site-qa/again-090.mjs <out dir> [base] (QA_IP=<made-up address> to skip the local visitor limit)
import { chromium } from "playwright";

const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3013";
const URL_LIVE = `https://resources.finalsite.net/images/v1761260701/efcpsorg/aeobekb7zkoomekidead/25-26LAZEARFAMILYHANDBOOKEnglish.pdf?qa=${process.env.QA_TAG ?? "090f"}`;
const AFTER_STREAM_MS = 25000;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 375, height: 900 }, extraHTTPHeaders: process.env.QA_IP ? { "x-real-ip": process.env.QA_IP } : {} });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
await p.goto(`${base}/check`, { waitUntil: "networkidle" });
await p.waitForTimeout(800);
await p.locator('input[type="url"]').first().fill(URL_LIVE);
await p.locator('form button[type="submit"]').first().click();
await p.locator("#result").waitFor({ timeout: 150000 });
const logicStillRunning = /one passage at a time/i.test(await p.locator("body").innerText());
await p.getByRole("button", { name: "Check another handbook" }).click();
await p.waitForTimeout(AFTER_STREAM_MS);
const input = p.locator('input[type="url"]').first();
const steps = await p.getByText("Checking your handbook").count();
const result = await p.locator("#result").count();
const enabled = await input.isEnabled();
const value = await input.inputValue();
const ok1 = steps === 0 && result === 0 && enabled && value === "" && !errors.length;
console.log(ok1 ? "PASS" : "FAIL", "again mid-stream:", { logicStillRunning, steps, result, enabled, value, errors });
await p.screenshot({ path: `${out}/check-again-midstream-375.jpg`, type: "jpeg", quality: 55 });
// The form still works: a saved example answers.
await p.locator("ul button").first().click();
await p.locator("#result").waitFor({ timeout: 20000 }).catch(() => {});
const ok2 = (await p.locator("#result").count()) === 1;
console.log(ok2 ? "PASS" : "FAIL", "saved example after that");
await b.close();
process.exit(ok1 && ok2 ? 0 : 1);
