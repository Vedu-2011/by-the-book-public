// Rule card files for the engine scripts: engine/cards/*.json (what the site lists) plus engine/cards/drafts/*.json
// (cards being tested; the site never reads that folder and the public build only publishes status "on").
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { RuleCardSchema, type RuleCard } from "@/lib/schema";

export const CARDS_DIR = join(/*turbopackIgnore: true*/ process.cwd(), "engine/cards");

/** JSON files in a folder. Only an optional folder (drafts) may be missing; a missing cards folder is an error. */
async function jsonFiles(dir: string, optional: boolean): Promise<string[]> {
  try { return (await readdir(dir)).filter((name) => name.endsWith(".json")).sort().map((name) => join(dir, name)); }
  catch (error) { if (optional && (error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}

/** Every card, drafts included. An id in both folders is an error (one card, one file). */
export async function loadAllCards(cardsDir = CARDS_DIR): Promise<RuleCard[]> {
  const files = [...await jsonFiles(cardsDir, false), ...await jsonFiles(join(cardsDir, "drafts"), true)];
  const cards = await Promise.all(files.map(async (file) => RuleCardSchema.parse(JSON.parse(await readFile(file, "utf8")))));
  const seen = new Set<string>();
  for (const card of cards) {
    if (seen.has(card.id)) throw new Error(`Rule card ${card.id} exists twice (engine/cards and engine/cards/drafts).`);
    seen.add(card.id);
  }
  return cards;
}

export async function loadCard(id: string, cardsDir = CARDS_DIR): Promise<RuleCard> {
  const card = (await loadAllCards(cardsDir)).find((item) => item.id === id);
  if (!card) throw new Error(`No rule card with id ${id} in engine/cards or engine/cards/drafts.`);
  return card;
}
