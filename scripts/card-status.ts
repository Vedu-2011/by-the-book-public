// Switch a rule card on or back to draft. "on" cards live in engine/cards/ (the site lists them and the public build
// publishes their findings); drafts live in engine/cards/drafts/ (tested, never published). This moves the file and
// sets its status, so folder and status always agree.
//   npx tsx scripts/card-status.ts <card-id> on|draft
import { readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { RuleCardSchema } from "@/lib/schema";

export type CardStatus = "on" | "draft";

const fileFor = (cardsDir: string, id: string, status: CardStatus) => join(cardsDir, ...(status === "draft" ? ["drafts"] : []), `${id}.json`);

/** Moves the card's file to the folder for `status` and writes the status into it. Returns the new path. */
async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

export async function setCardStatus(id: string, status: CardStatus, cardsDir = join(process.cwd(), "engine/cards")): Promise<string> {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Not a card id: ${id}`);
  const to = fileFor(cardsDir, id, status);
  let from = fileFor(cardsDir, id, status === "on" ? "draft" : "on");
  let source = await readOptional(from);
  // An older draft can already sit in engine/cards/ with status "draft" (defiance-suspension): switch it on in place.
  if (source === null && status === "on") {
    const inPlace = await readOptional(to);
    if (inPlace !== null && JSON.parse(inPlace).status !== "on") { from = to; source = inPlace; }
    else if (inPlace !== null) throw new Error(`${id} is already on (${to}).`);
  }
  if (source === null) throw new Error(`${id} is not ${status === "on" ? "a draft" : "on"} (no file at ${from}).`);
  const raw = { ...JSON.parse(source), status };
  const card = RuleCardSchema.parse(raw); // validate before touching anything
  if (card.id !== id) throw new Error(`File ${from} holds card ${card.id}, not ${id}.`);
  await writeFile(from, `${JSON.stringify(raw, null, 2)}\n`, "utf8");
  if (from !== to) await rename(from, to);
  return to;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [id, status] = process.argv.slice(2);
  if (!id || (status !== "on" && status !== "draft")) {
    console.error("Usage: npx tsx scripts/card-status.ts <card-id> on|draft");
    process.exitCode = 1;
  } else {
    setCardStatus(id, status)
      .then((path) => console.log(`${id} is now ${status}: ${path}`))
      .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
  }
}
