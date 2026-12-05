import { loadLabels } from "./review-store";
import { buildReviewDataset } from "./review-data";

const dataset = buildReviewDataset();
const labels = loadLabels();
const score = (name: string, expected: (id: string) => string | undefined, ids: string[]) => {
  const applicable = ids.filter((id) => expected(id) !== undefined);
  const answered = applicable.filter((id) => labels[id]);
  const matches = answered.filter((id) => labels[id].answer === expected(id));
  const pct = answered.length ? `${(100 * matches.length / answered.length).toFixed(1)}%` : "n/a";
  console.log(`${name}: ${matches.length}/${answered.length} (${pct}); ${answered.length}/${applicable.length} answered`);
};
const ids = dataset.cards.map((card) => card.id);
const censusIds = ids.filter((id) => id.startsWith("census-"));
const publishedIds = ids.filter((id) => dataset.references[id].published !== undefined);
console.log(`Saved answers: ${Object.keys(labels).length}/${ids.length}`);
score("Reader Claude (opposite census rows)", (id) => dataset.references[id].claude, censusIds);
score("Reader Codex (opposite census rows)", (id) => dataset.references[id].codex, censusIds);
score("Published decision", (id) => dataset.references[id].published, publishedIds);
