// Records the two home page clips for the demo video (job btbx1 600): c01-home-open (11 s) and c02-home-example (19 s).
// 1440x900, 30 fps, no pointer, no sound, Playwright's own Chromium, headless. Makes no AI call.
// Frame by frame: the page's clock is stopped and moved 1/30 s at a time, with one picture each, so a busy computer
// can't drop frames. Motion plays at its true speed.
// Usage: node scripts/record-home-clips.mjs <base url> <out dir> [clip name]
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, out, only] = process.argv.slice(2);
if (!base || !out) throw new Error("usage: node scripts/record-home-clips.mjs <base url> <out dir> [clip name]");
mkdirSync(out, { recursive: true });
const FPS = 30;
const SCROLL_STEP = 900 * 0.55; // SCROLL_PER_STEP in components/home/how-scene.tsx

const topOf = (page, sel) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);

const CLIPS = {
  // The headline and the real page, then down to "I pulled the text from 2,082 documents" and the two numbers.
  "c01-home-open": {
    seconds: 11,
    replayIntro: true,
    moves: async (page) => {
      const top = await topOf(page, '[data-testid="home-say"]');
      const h = await page.evaluate(() => document.querySelector('[data-testid="home-say"]').getBoundingClientRect().height);
      return [{ at: 4.8, for: 2.2, to: top + h / 2 - 450 }];
    },
  },
  // One real finding: the school's page, the marked sentence, then the law beside it, then "check it yourself".
  "c02-home-example": {
    seconds: 19,
    moves: async (page) => {
      const top = await topOf(page, '[data-testid="how-scene"]');
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);
      for (let i = 0; i < 60; i++) await tick(page);
      return [[1.5, 1.3], [6, 2.3], [14.5, 3.3]].map(([at, n]) => ({ at, for: 0.9, to: top + SCROLL_STEP * n }));
    },
  },
};

/** Moves the page 1/30 s on: timers and animation frames by the fake clock, CSS motion by hand. */
async function tick(page) {
  await page.clock.runFor(1000 / FPS);
  await page.evaluate((ms) => {
    window.__seen ??= new Map();
    for (const a of document.getAnimations()) {
      const t = window.__seen.has(a) ? window.__seen.get(a) + ms : 0;
      window.__seen.set(a, t);
      a.pause();
      a.currentTime = t;
    }
  }, 1000 / FPS);
}

/** Where the scroll is at `t` seconds, easing in and out of each move. */
function scrollAt(moves, start, t) {
  let y = start;
  for (const m of moves) {
    const p = Math.min(1, Math.max(0, (t - m.at) / m.for));
    y += (m.to - y) * (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
  }
  return y;
}

const browser = await chromium.launch({ args: ["--mute-audio"] });
async function record(name, clip) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(new Date(Date.now() + 60_000)); // past every entrance; c01 plays the CSS ones again below
  const moves = await clip.moves(page);
  if (clip.replayIntro) {
    await page.evaluate(() => {
      // Restart the entrance: CSS motion begins again when its class is taken off and put back by a re-display.
      const main = document.querySelector("main");
      main.style.display = "none";
      void main.offsetHeight;
      main.style.display = "";
      scrollTo({ top: 0, behavior: "instant" });
      window.__seen = new Map();
    });
  }
  const start = await page.evaluate(() => scrollY);
  const dir = mkdtempSync(path.join(tmpdir(), `btb-${name}-`));
  const total = clip.seconds * FPS;
  for (let i = 0; i < total; i++) {
    const y = scrollAt(moves, start, i / FPS);
    await page.evaluate((top) => Math.abs(scrollY - top) >= 0.5 && scrollTo({ top, behavior: "instant" }), y);
    await tick(page);
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 95 });
  }
  const mp4 = path.join(out, `${name}.mp4`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "%05d.jpg"), "-vf", "scale=1440:900:out_range=tv,format=yuv420p",
    "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-movflags", "+faststart", mp4]);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(JSON.stringify({ name, frames: total, errors }));
  rmSync(dir, { recursive: true });
  await page.close();
}
await Promise.all(Object.entries(CLIPS).filter(([n]) => !only || n === only).map(([n, c]) => record(n, c)));
await browser.close();
