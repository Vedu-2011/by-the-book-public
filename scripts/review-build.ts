import { existsSync, openSync, closeSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildReviewDataset, writeReviewCards } from "./review-data";

const directory = join(process.cwd(), "bench/person");
const { cards } = buildReviewDataset();
const cardsFile = writeReviewCards(cards, directory);
const labelsFile = join(directory, "labels-vedhanth.csv");
if (!existsSync(labelsFile)) closeSync(openSync(labelsFile, "wx", 0o600));
if (statSync(labelsFile).size === 0) writeFileSync(labelsFile, "id,answer,note\n", { mode: 0o600 });
console.log(`Built ${cards.length} blind review cards at ${cardsFile}`);
console.log(`Answers save to ${labelsFile}`);
