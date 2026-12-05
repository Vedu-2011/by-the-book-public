// TEST-ONLY fixture: Illinois data for the states UI. Never published or deployed.
// Copies the real public-data and engine folders, then adds public-data/live/states/il/ with MADE-UP schools (every
// name ends in "(sample)", every link is on example.org) in real Illinois counties:
//   - SCHOOL_FOUND has one clear finding whose quote is the Illinois card's OWN first positive test sentence;
//   - SCHOOL_NONE was read and nothing was found; SCHOOL_NO_HANDBOOK has no handbook.
// `on: true` puts the Illinois card in engine/cards/ with status "on" (Illinois live); `on: false` puts it in
// engine/cards/drafts/ as a draft (whichever folder the real card is in today), so tests can prove a draft state shows "Coming soon" and no quote.
// Command line (for the fixture browser run):
//   npx tsx tests/ui/fixtures/illinois.ts <out-folder> <on|draft>
//   BTB_PUBLIC_DATA=<out>/public-data BTB_ENGINE_DIR=<out>/engine npm run build
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const REPO = path.resolve(__dirname, "../../..");
export const IL_CARD_ID = "il-recess";
export const IL_DISTRICT_A = "01016001026"; // made-up, right shape (11-character RCDT)
export const IL_DISTRICT_B = "09010004026";
export const SCHOOL_FOUND = `${IL_DISTRICT_A}2001`;
export const SCHOOL_NONE = `${IL_DISTRICT_A}2002`;
export const SCHOOL_NO_HANDBOOK = `${IL_DISTRICT_B}2003`;

interface Card {
  id: string;
  status: string;
  tests: { positive: { text: string }[] };
}

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;

/** The real Illinois card, wherever it is today: engine/cards/ once switched on, engine/cards/drafts/ before. */
export function ilCardFile(): string {
  const on = path.join(REPO, "engine/cards", `${IL_CARD_ID}.json`);
  return existsSync(on) ? on : path.join(REPO, "engine/cards/drafts", `${IL_CARD_ID}.json`);
}

export function ilCard(on: boolean): Card {
  const card = readJson<Card>(ilCardFile());
  return { ...card, status: on ? "on" : "draft" };
}

/** The quote on the fixture finding: the Illinois card's own first positive test sentence. */
export function ilFixtureQuote(): string {
  return ilCard(false).tests.positive[0].text;
}

export const IL_SCHOOLS = [
  { cds: SCHOOL_FOUND, name: "Prairie Lark Elementary (sample)", districtCds: IL_DISTRICT_A, county: "Cook" },
  { cds: SCHOOL_NONE, name: "Bluestem Primary (sample)", districtCds: IL_DISTRICT_A, county: "Cook" },
  { cds: SCHOOL_NO_HANDBOOK, name: "Kestrel Hollow School (sample)", districtCds: IL_DISTRICT_B, county: "Champaign" },
].map((s) => ({
  ...s,
  district: s.districtCds === IL_DISTRICT_A ? "Riverbend School District 1 (sample)" : "Oakmoor CUSD 4 (sample)",
  city: s.districtCds === IL_DISTRICT_A ? "Riverbend" : "Oakmoor",
  gradeLow: "K",
  gradeHigh: "5",
  charter: false,
  website: null,
  lat: null,
  lng: null,
  state: "IL" as const,
  ncesId: null,
}));

function doc(cds: string) {
  return {
    // Doc ids are 16 hex characters (a sha256 prefix in real data); the fixture uses the id's digits, padded.
    id: cds.slice(-6).replace(/\D/g, "0").padStart(16, "f"),
    cds,
    districtCds: cds.slice(0, 11),
    scope: "school",
    url: `https://example.org/handbooks/${cds}.pdf`,
    title: "Family Handbook 2026-27 (sample)",
    schoolYear: "2026-27",
    fetchedAt: "2026-11-26T12:00:00.000Z",
    kind: "pdf",
    pages: 12,
    textStatus: "ok",
    lang: "en",
  };
}

function results(): Record<string, unknown>[] {
  const found = doc(SCHOOL_FOUND);
  const checkedAt = "2026-11-26T12:00:00.000Z";
  return [
    {
      cds: SCHOOL_FOUND,
      state: "findings",
      docs: [found],
      checkedAt,
      findings: [
        {
          id: "fixture-il-recess",
          cds: SCHOOL_FOUND,
          docId: found.id,
          ruleId: IL_CARD_ID,
          level: "clear",
          quote: ilFixtureQuote(),
          page: 3,
          sourceUrl: found.url,
          schoolYear: found.schoolYear,
          checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
          humanChecked: false,
          firstSeen: checkedAt,
          lastSeen: checkedAt,
          status: "open",
        },
      ],
    },
    { cds: SCHOOL_NONE, state: "none_found", docs: [doc(SCHOOL_NONE)], findings: [], checkedAt },
    { cds: SCHOOL_NO_HANDBOOK, state: "no_handbook", docs: [], findings: [], checkedAt },
  ];
}

export const IL_INDEX = {
  dataDate: "2026-11-26",
  generatedAt: "2026-11-26T12:00:00.000Z",
  benchmarked: false,
  aiSpendUsd: 0,
  counts: { schools: 3, handbooksRead: 2, handbooksWithConflict: 1, handbooksFixed: 0 },
};

/** Adds public-data/live/states/il/ (index, schools, results) to a public-data folder. */
export function writeIllinoisData(publicData: string): void {
  const dir = path.join(publicData, "live", "states", "il");
  mkdirSync(path.join(dir, "results"), { recursive: true });
  writeFileSync(path.join(dir, "index.json"), JSON.stringify(IL_INDEX));
  writeFileSync(path.join(dir, "schools.json"), JSON.stringify(IL_SCHOOLS));
  for (const r of results()) writeFileSync(path.join(dir, "results", `${r.cds as string}.json`), JSON.stringify(r));
}

/** The engine folder (real cards and laws) with the Illinois card on or draft, and the state doc its text is in. */
export function writeIllinoisEngine(out: string, on: boolean): string {
  const engine = path.join(out, "engine");
  cpSync(path.join(REPO, "engine/cards"), path.join(engine, "cards"), { recursive: true });
  cpSync(path.join(REPO, "engine/laws"), path.join(engine, "laws"), { recursive: true });
  // Whatever the real card's state, the fixture decides: "on" → engine/cards/, "draft" → engine/cards/drafts/ only.
  const active = path.join(engine, "cards", `${IL_CARD_ID}.json`);
  const draft = path.join(engine, "cards", "drafts", `${IL_CARD_ID}.json`);
  rmSync(active, { force: true });
  rmSync(draft, { force: true });
  writeFileSync(on ? active : draft, JSON.stringify(ilCard(on), null, 2));
  // The card's textFile is "docs/states/il.md", read beside the engine folder.
  mkdirSync(path.join(out, "docs", "states"), { recursive: true });
  cpSync(path.join(REPO, "docs/states/il.md"), path.join(out, "docs/states/il.md"));
  return engine;
}

export function writeIllinoisFixture(out: string, on: boolean): { publicData: string; engine: string } {
  const publicData = path.join(out, "public-data");
  mkdirSync(publicData, { recursive: true });
  for (const part of ["live", "archive", "sample"]) {
    cpSync(path.join(REPO, "public-data", part), path.join(publicData, part), { recursive: true });
  }
  writeIllinoisData(publicData);
  return { publicData, engine: writeIllinoisEngine(out, on) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const [out, mode] = process.argv.slice(2);
  if (!out || (mode !== "on" && mode !== "draft")) throw new Error("usage: illinois.ts <out-folder> <on|draft>");
  const { publicData, engine } = writeIllinoisFixture(out, mode === "on");
  console.log(`BTB_PUBLIC_DATA=${publicData} BTB_ENGINE_DIR=${engine}`);
}
