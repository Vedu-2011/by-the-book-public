// TEST-ONLY fixture: the school-fees card switched "on", for the many-laws UI. Never published or deployed.
// Builds a data + engine folder from the real files, then:
//   - copies engine/cards/drafts/pupil-fees.json into engine/cards/ with status "on";
//   - adds one fees finding to one school, quoting the card's OWN first positive test sentence (not a real handbook);
//   - adds one finding for the defiance card, forced to a draft in the copy, so tests can prove a draft never shows a
//     quote. Both cards are read from wherever they are today (engine/cards/ or engine/cards/drafts/) and given the
//     fixture's own status, so the tests pass whether the real cards are on or still drafts.
// Command line (for the fixture browser run; add "two-ca" for defiance on + one defiance finding, fees as it is):
//   npx tsx tests/ui/fixtures/multilaw.ts <out-folder> <cds> [two-ca]
//   BTB_PUBLIC_DATA=<out>/public-data BTB_ENGINE_DIR=<out>/engine npm run build
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const REPO = path.resolve(__dirname, "../../..");
export const FEES_ID = "pupil-fees";
export const DRAFT_ID = "defiance-suspension";

interface Card {
  id: string;
  status: string;
  tests: { positive: { text: string }[] };
  law: { url: string; cite: string };
}
interface Result {
  cds: string;
  state: string;
  docs: { id: string; url: string; schoolYear: string | null }[];
  findings: Record<string, unknown>[];
}

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;

/** A real card's file, wherever it is today: engine/cards/ (on, or a draft switched in place) or engine/cards/drafts/. */
export function realCardFile(id: string): string {
  const active = path.join(REPO, "engine/cards", `${id}.json`);
  return existsSync(active) ? active : path.join(REPO, "engine/cards/drafts", `${id}.json`);
}

export function feesCard(): Card {
  return { ...readJson<Card>(realCardFile(FEES_ID)), status: "on" };
}

/** The defiance card as the fixture's draft, whatever its real status. */
export function draftCard(): Card {
  return { ...readJson<Card>(realCardFile(DRAFT_ID)), status: "draft" };
}

/** The sentences the fixture adds: the cards' own first positive test passage (made-up by the card's author). */
export function fixtureQuotes(): { fees: string; draft: string } {
  return { fees: feesCard().tests.positive[0].text, draft: draftCard().tests.positive[0].text };
}

function finding(result: Result, ruleId: string, quote: string): Record<string, unknown> {
  const doc = result.docs[0];
  return {
    id: `fixture-${ruleId}`,
    cds: result.cds,
    docId: doc.id,
    ruleId,
    level: "clear",
    quote,
    page: 1,
    sourceUrl: doc.url,
    schoolYear: doc.schoolYear,
    checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
    humanChecked: false,
    firstSeen: "2026-11-27T00:00:00.000Z",
    lastSeen: "2026-11-27T00:00:00.000Z",
    status: "open",
  };
}

/** The engine folder: real cards and law texts, plus the fees card switched on. */
export function writeEngine(out: string): string {
  const engine = path.join(out, "engine");
  cpSync(path.join(REPO, "engine/cards"), path.join(engine, "cards"), { recursive: true });
  cpSync(path.join(REPO, "engine/laws"), path.join(engine, "laws"), { recursive: true });
  // The fixture decides each card's status: fees "on", and defiance a "draft" kept in engine/cards/ ("being tested",
  // as before its switch-on), whatever the real cards say.
  for (const id of [FEES_ID, DRAFT_ID]) {
    rmSync(path.join(engine, "cards", `${id}.json`), { force: true });
    rmSync(path.join(engine, "cards", "drafts", `${id}.json`), { force: true });
  }
  writeFileSync(path.join(engine, "cards", `${FEES_ID}.json`), JSON.stringify(feesCard(), null, 2));
  writeFileSync(path.join(engine, "cards", `${DRAFT_ID}.json`), JSON.stringify(draftCard(), null, 2));
  return engine;
}

/** Adds the fees + draft findings to one results file in a public-data folder (the school must have a handbook). */
export function addFixtureFindings(publicData: string, cds: string): void {
  const file = path.join(publicData, "live", "results", `${cds}.json`);
  const result = readJson<Result>(file);
  if (result.docs.length === 0) throw new Error(`${cds} has no handbook to attach the fixture finding to`);
  const quotes = fixtureQuotes();
  const findings = [...result.findings, finding(result, FEES_ID, quotes.fees), finding(result, DRAFT_ID, quotes.draft)];
  writeFileSync(file, JSON.stringify({ ...result, state: "findings", findings }));
}

/** A whole fixture: a copy of the real public-data and engine folders, with the fixture findings on one school. */
export function writeFixture(out: string, cds: string): { publicData: string; engine: string } {
  const publicData = path.join(out, "public-data");
  mkdirSync(publicData, { recursive: true });
  for (const part of ["live", "archive", "sample"]) {
    cpSync(path.join(REPO, "public-data", part), path.join(publicData, part), { recursive: true });
  }
  addFixtureFindings(publicData, cds);
  return { publicData, engine: writeEngine(out) };
}

/**
 * Two California laws, as after the defiance switch-on: defiance "on" (fees left as the real card is), and one defiance
 * finding (the card's own first positive test sentence) on a school that already has a real recess finding.
 */
export function writeTwoCaFixture(out: string, cds: string): { publicData: string; engine: string } {
  const publicData = path.join(out, "public-data");
  mkdirSync(publicData, { recursive: true });
  for (const part of ["live", "archive", "sample"]) {
    cpSync(path.join(REPO, "public-data", part), path.join(publicData, part), { recursive: true });
  }
  const file = path.join(publicData, "live", "results", `${cds}.json`);
  const result = readJson<Result>(file);
  if (result.docs.length === 0) throw new Error(`${cds} has no handbook to attach the fixture finding to`);
  const quote = draftCard().tests.positive[0].text;
  writeFileSync(
    file,
    JSON.stringify({ ...result, state: "findings", findings: [...result.findings, finding(result, DRAFT_ID, quote)] }),
  );
  const engine = path.join(out, "engine");
  cpSync(path.join(REPO, "engine/cards"), path.join(engine, "cards"), { recursive: true });
  cpSync(path.join(REPO, "engine/laws"), path.join(engine, "laws"), { recursive: true });
  rmSync(path.join(engine, "cards", "drafts", `${DRAFT_ID}.json`), { force: true });
  writeFileSync(
    path.join(engine, "cards", `${DRAFT_ID}.json`),
    JSON.stringify({ ...draftCard(), status: "on" }, null, 2),
  );
  return { publicData, engine };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const [out, cds, mode] = process.argv.slice(2);
  if (!out || !cds) throw new Error("usage: multilaw.ts <out-folder> <cds> [two-ca]");
  const { publicData, engine } = mode === "two-ca" ? writeTwoCaFixture(out, cds) : writeFixture(out, cds);
  console.log(`BTB_PUBLIC_DATA=${publicData} BTB_ENGINE_DIR=${engine}`);
}
