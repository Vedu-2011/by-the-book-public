// English left on Spanish pages (mock judges Dec 6 + Dec 17). Opens every /es route judges saw, including the 20
// sampled school pages (docs/mock-judge/round-4/sample.md), and fails on any block of page text that reads as English.
// Handbook and law quotes are evidence and stay in English: they are marked lang="en" or sit in <q>/<blockquote>.
//   PORT=3010 npm run start
//   BASE_URL=http://localhost:3010 npx playwright test tests/ui/e2e/es-english.spec.ts --project=desktop
import { expect, test } from "@playwright/test";
import { looksEnglish } from "@/lib/ui/english-words";

const SCHOOLS = [
  "/school/31668030129080", "/school/43696416060065", "/school/30666470109678", "/school/43694506047237",
  "/school/43696416048359", "/il/school/390550610252019", "/il/school/030110010262001", "/il/school/260290660251002",
  "/il/school/060160800022002", "/il/school/150162990252051", "/mn/school/01910148900000", "/mn/school/06220102700000",
  "/mn/school/04820112000000", "/mn/school/26870100300000", "/mn/school/07450101000000", "/ok/school/41-I054%3A110",
  "/ok/school/55-I088%3A110", "/ok/school/72-I009%3A105", "/ok/school/33-I014%3A105", "/ok/school/64-I010%3A105",
];
const PAGES = [
  "", "/how-we-check", "/judges", "/method", "/map", "/ca", "/il", "/mn", "/ok", "/check", "/story", "/repealed",
  "/school/09619296005599",
];

/** Each block of visible text on the page, minus English evidence (quotes, law words, names marked lang="en"). */
async function spanishBlocks(page: import("@playwright/test").Page): Promise<string[]> {
  return page.evaluate(() => {
    const SKIP = '[lang="en"],script,style,noscript,q,blockquote,code,pre,svg,[aria-hidden="true"],[hidden]';
    const BLOCK = "p,li,h1,h2,h3,h4,h5,h6,td,th,dt,dd,figcaption,caption,label,button,summary,legend,div";
    const byBlock = new Map<Element, string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest(SKIP)) continue;
      const block = parent.closest(BLOCK) ?? document.body;
      byBlock.set(block, `${byBlock.get(block) ?? ""} ${node.textContent ?? ""}`);
    }
    return [...byBlock.values()].map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  });
}

for (const path of [...PAGES, ...SCHOOLS]) {
  test(`/es${path} has no English page text`, async ({ page }) => {
    const res = await page.goto(`/es${path}`);
    expect(res?.status()).toBe(200);
    const english = (await spanishBlocks(page)).filter((text) => looksEnglish(text));
    expect(english).toEqual([]);
  });
}
