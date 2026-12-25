// Casino ads can sit on a school website and call themselves a "complete handbook" (job btbx3-120). Three got counted.
// The guard drops pages like that, and those three can never come back into the published files.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isGamblingSpam, isLikelyHandbook } from "@/engine/handbook";

const page = (text: string) => [{ docId: "made-up", page: 1, text }];
const filler = (words: number) => Array.from({ length: words }, (_, i) => `student${i}`).join(" ");

// Made-up text in the style of those pages.
const SPAM = `Sunny Reels Casino: the complete handbook for new players. Claim a welcome bonus and free spins, then try the
slots, pokies, roulette, blackjack and poker tables with live dealers. Every deposit bonus has a wagering rule, so read it
before betting. The jackpot grows with each spin and punters can place bets day and night.`;

describe("gambling spam is not a handbook", () => {
  it("drops a casino ad that calls itself a handbook", () => {
    expect(isGamblingSpam("The Complete Handbook", page(SPAM))).toBe(true);
    expect(isLikelyHandbook({ title: "The Complete Handbook", pages: 6 }, page(SPAM))).toBe(false);
  });

  it("drops it when there is ordinary text around it", () => {
    expect(isLikelyHandbook({ title: "Complete Handbook", pages: 6 }, page(`${SPAM} ${filler(1000)}`))).toBe(false);
  });

  it("keeps a handbook that bans gambling", () => {
    const text = `Student Handbook. Gambling is not allowed on campus: no betting, wagering, poker, dice or card games for money. ${filler(200)}`;
    expect(isLikelyHandbook({ title: "Student Handbook", pages: 40 }, page(text))).toBe(true);
  });

  it("keeps a handbook with a family casino night and time slots", () => {
    const text = `Family Handbook. Casino Night raises money for the library: roulette, blackjack and poker with play chips, and a jackpot raffle. Sign up for conference slots. ${filler(300)}`;
    expect(isLikelyHandbook({ title: "Family Handbook", pages: 40 }, page(text))).toBe(true);
  });

  it("keeps a long handbook even if it uses many gambling words once", () => {
    expect(isLikelyHandbook({ title: "Student Handbook", pages: 90 }, page(`${SPAM} ${filler(30_000)}`))).toBe(true);
  });
});

describe("the three spam pages stay out of the published data", () => {
  // SHA-256 of each file id, so this public test does not point to the school.
  const SPAM_IDS = new Set([
    "13106e7b65851a9b078b118955c06f1c355817accb39d9171db5a94a27cf1aa2",
    "ee82e73206654b08ee0d3ec783b8004f37a4ccba26012f07ad54d5f11ffbe402",
    "055f4b89e5397cda65ff48deaf4cdb3579bf1279a8ab016b2703cee2d1ae8823",
  ]);
  const isSpamId = (id: string) => SPAM_IDS.has(createHash("sha256").update(id).digest("hex"));
  const LIVE = path.join(process.cwd(), "public-data", "live");
  const resultDirs = ["results", "states/il/results", "states/mn/results", "states/ok/results"].map((d) => path.join(LIVE, d));

  it("in every school's result file", () => {
    let documents = 0;
    for (const dir of resultDirs) {
      expect(existsSync(dir), dir).toBe(true);
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
        const { docs = [] } = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as { docs?: { id: string }[] };
        documents += docs.length;
        expect(docs.filter((d) => isSpamId(d.id)), file).toEqual([]);
      }
    }
    expect(documents).toBeGreaterThan(5000);
  }, 60_000);

  it("in the research release", () => {
    const text = readFileSync(path.join(process.cwd(), "public-data", "research", "handbooks.csv"), "utf8");
    const ids = new Set(text.match(/\b[0-9a-f]{16}\b/g) ?? []);
    expect(ids.size).toBeGreaterThan(2000);
    expect([...ids].filter(isSpamId)).toEqual([]);
  });
});
