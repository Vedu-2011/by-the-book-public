import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { looseText, maskContacts, parseCsv, seededRandom, shuffled, type Answer } from "./census-lib";

const ROOT = process.cwd();
const PERSON_DIR = join(ROOT, "bench/person");
const CARD_FILES: Record<string, string> = {
  "defiance-suspension": "engine/cards/defiance-suspension.json",
  "recess-punishment": "engine/cards/recess-punishment.json",
  "il-recess": "engine/cards/il-recess.json",
};
const LAW_FILES: Record<string, string> = {
  "defiance-suspension": "docs/law-audit/official/ca-edc-48900.md",
  "recess-punishment": "docs/law-audit/official/ca-edc-49056.md",
  "il-recess": "docs/law-audit/official/il-105-5-27-715.md",
};
const ANSWERS: readonly Answer[] = ["conflict", "no conflict", "cannot tell"];

export type ReviewCard = {
  id: string;
  title: string;
  state: string;
  grades: string;
  schoolYear: string;
  passage: string;
  page: number;
  sourceUrl: string;
  sourcePageUrl: string;
  lawCitation: string;
  lawUrl: string;
  lawText: string;
  question: string;
};

export type ReviewReferences = {
  published: Answer;
  claude?: Answer;
  codex?: Answer;
};

export type ReviewDataset = { cards: ReviewCard[]; references: Record<string, ReviewReferences> };

type RuleCard = {
  law: { cite: string; url: string; textFile: string };
  question: string;
};

type Finding = {
  id: string;
  cds: string;
  docId: string;
  ruleId: string;
  level: "clear" | "possible";
  quote: string;
  page: number;
  sourceUrl: string;
  schoolYear: string | null;
  handbookYear?: string | null;
  checks: Record<string, boolean>;
  status: string;
};

type SchoolResult = { cds: string; findings: Finding[]; docs: { id: string; title?: string }[] };

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(join(ROOT, relative), "utf8")) as T;
}

function safeUrl(value: string): string {
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(`Unsupported source URL: ${value}`);
  return parsed.toString();
}

function pageUrl(value: string, page: number): string {
  const parsed = new URL(safeUrl(value));
  if (/\.pdf$/i.test(parsed.pathname)) parsed.hash = `page=${page}`;
  return parsed.toString();
}

function clean(text: string): string {
  return maskContacts(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
}

function lawText(ruleId: string): string {
  const relative = LAW_FILES[ruleId];
  if (!relative) throw new Error(`No local law excerpt configured for ${ruleId}`);
  const source = readFileSync(join(ROOT, relative), "utf8");
  if (ruleId === "defiance-suspension") {
    const match = source.match(/(?:^|\n)(\(k\)[\s\u00a0]+\(1\)[\s\S]*?)(?=\n\(l\))/);
    if (match) return clean(match[1]);
  }
  if (ruleId === "recess-punishment") {
    const start = source.indexOf("49056.");
    if (start >= 0) return clean(source.slice(start).split("\n(Source:")[0]);
  }
  if (ruleId === "il-recess") {
    const start = source.indexOf("Sec. 27-715.");
    if (start >= 0) return clean(source.slice(start).split("\n(Source:")[0]);
  }
  throw new Error(`Could not extract the official text for ${ruleId}`);
}

function ruleInfo(ruleId: string): { card: RuleCard; text: string } {
  const cardPath = CARD_FILES[ruleId];
  if (!cardPath) throw new Error(`No rule card configured for ${ruleId}`);
  const card = readJson<RuleCard>(cardPath);
  return { card, text: lawText(ruleId) };
}

function validateAnswer(value: string | undefined, file: string, id: string): Answer {
  if (!value || !ANSWERS.includes(value as Answer)) throw new Error(`${file}: invalid answer for ${id}`);
  return value as Answer;
}

function labelsById(file: string): Map<string, Answer> {
  const rows = parseCsv(readFileSync(join(ROOT, file), "utf8"));
  const labels = new Map<string, Answer>();
  for (const row of rows) {
    if (labels.has(row.id)) throw new Error(`${file}: duplicate reader row ${row.id}`);
    labels.set(row.id, validateAnswer(row.answer, file, row.id));
  }
  return labels;
}

function publishedCensusAnswer(row: Record<string, string>): Answer {
  const directories = ["public-data/live/results", "public-data/live/states/il/results"];
  const wantedText = looseText(row.passage_text);
  const matches: Finding[] = [];
  for (const directory of directories) {
    for (const file of readdirSync(join(ROOT, directory)).filter((name) => name.endsWith(".json"))) {
      const result = readJson<SchoolResult>(join(directory, file));
      for (const finding of result.findings) {
        if (
          finding.ruleId === row.rule
          && finding.sourceUrl === row.handbook_link
          && finding.page === Number(row.page)
          && finding.status === "open"
          && wantedText.includes(looseText(finding.quote))
        ) matches.push(finding);
      }
    }
  }
  if (matches.some((finding) => finding.level === "clear")) return "conflict";
  if (matches.some((finding) => finding.level === "possible")) return "cannot tell";
  return "no conflict";
}

function censusCards(): { cards: ReviewCard[]; references: Record<string, ReviewReferences> } {
  const inputPath = "bench/census/live/to-label.csv";
  const input = parseCsv(readFileSync(join(ROOT, inputPath), "utf8"));
  const claude = labelsById("bench/census/live/labels-claude.csv");
  const codex = labelsById("bench/census/live/labels-codex.csv");
  const sourceRows = new Map(input.map((row) => [row.id, row]));
  const opposite = input.filter((row) => {
    const a = claude.get(row.id);
    const b = codex.get(row.id);
    return a && b && a !== b && a !== "cannot tell" && b !== "cannot tell";
  });
  if (opposite.length !== 21) throw new Error(`Expected 21 opposite-answer census rows; found ${opposite.length}`);

  const censusDoc = readFileSync(join(ROOT, "docs/CENSUS.md"), "utf8");
  if (!censusDoc.includes("(conflict against no conflict) on 21 rows")) {
    throw new Error("docs/CENSUS.md no longer describes the expected 21 opposite-answer rows");
  }

  const cards: ReviewCard[] = [];
  const references: Record<string, ReviewReferences> = {};
  for (const row of opposite) {
    const source = sourceRows.get(row.id)!;
    const rule = ruleInfo(source.rule);
    const id = `census-${row.id}`;
    const link = safeUrl(source.handbook_link);
    cards.push({
      id,
      title: `${source.state} · ${source.rule}`,
      state: source.state,
      grades: source.grades,
      schoolYear: source.school_year,
      passage: clean(source.passage_text),
      page: Number(source.page),
      sourceUrl: link,
      sourcePageUrl: pageUrl(link, Number(source.page)),
      lawCitation: rule.card.law.cite,
      lawUrl: safeUrl(rule.card.law.url),
      lawText: rule.text,
      question: rule.card.question,
    });
    references[id] = { published: publishedCensusAnswer(source), claude: claude.get(row.id)!, codex: codex.get(row.id)! };
  }
  return { cards, references };
}

function markdownQuestion(source: string, range: "1–4" | "5–8"): string {
  const escaped = range.replace("–", "–");
  const match = source.match(new RegExp(`\\*\\*The question for ${escaped}:\\*\\*\\s*\\*([\\s\\S]*?)\\*`));
  if (!match) throw new Error(`Could not parse question for cards ${range}`);
  return clean(match[1]);
}

function personReadCards(): { cards: ReviewCard[]; references: Record<string, ReviewReferences> } {
  const source = readFileSync(join(ROOT, "docs/law-audit/person-read.md"), "utf8");
  const rule = ruleInfo("defiance-suspension");
  const q1 = markdownQuestion(source, "1–4");
  const q2 = markdownQuestion(source, "5–8");
  const lines = source.split("\n").filter((line) => /^\|\s*[1-8]\s*\|/.test(line));
  if (lines.length !== 8) throw new Error(`Expected 8 person-read handbook rows; found ${lines.length}`);
  const cards: ReviewCard[] = [];
  const references: Record<string, ReviewReferences> = {};
  for (const line of lines) {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const index = Number(cells[0]);
    const sourceLink = cells[1].match(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/);
    const year = cells[1].match(/\b(?:19|20)\d{2}-\d{2}\b/)?.[0] ?? "";
    const page = Number(cells[2]);
    const rawPassage = cells[3].replace(/^\s*["“]/, "").replace(/["”](?:\s*\(.*\))?\s*$/, "");
    if (!sourceLink || !Number.isInteger(page) || page < 1 || !rawPassage) throw new Error(`Malformed person-read row ${index}`);
    const link = safeUrl(sourceLink[2]);
    const id = `person-${String(index).padStart(2, "0")}`;
    cards.push({
      id,
      title: clean(sourceLink[1]),
      state: "CA",
      grades: "Check the handbook's scope",
      schoolYear: year,
      passage: clean(rawPassage),
      page,
      sourceUrl: link,
      sourcePageUrl: pageUrl(link, page),
      lawCitation: rule.card.law.cite,
      lawUrl: safeUrl(rule.card.law.url),
      lawText: rule.text,
      question: index <= 4 ? q1 : q2,
    });
    references[id] = { published: "cannot tell" };
  }
  return { cards, references };
}

type PublicSchool = { cds: string; name: string; gradeLow: string; gradeHigh: string };

function clearFindingCards(): { cards: ReviewCard[]; references: Record<string, ReviewReferences> } {
  const sources = [
    { state: "CA", directory: "public-data/live/results", schools: "public-data/live/schools.json" },
    { state: "IL", directory: "public-data/live/states/il/results", schools: "public-data/live/states/il/schools.json" },
  ];
  const cards: ReviewCard[] = [];
  const references: Record<string, ReviewReferences> = {};
  const candidates: { state: string; finding: Finding; title: string; grades: string }[] = [];
  for (const source of sources) {
    const schools = new Map(readJson<PublicSchool[]>(source.schools).map((school) => [school.cds, school]));
    const files = readdirSync(join(ROOT, source.directory)).filter((file) => file.endsWith(".json")).sort();
    for (const file of files) {
      const result = readJson<SchoolResult>(join(source.directory, file));
      const school = schools.get(result.cds);
      if (!school) continue;
      const titleByDoc = new Map(result.docs.map((doc) => [doc.id, doc.title ?? ""]));
      for (const finding of result.findings) {
        if (finding.level !== "clear" || finding.status !== "open" || !Object.values(finding.checks).every(Boolean)) continue;
        candidates.push({
          state: source.state,
          finding,
          title: school.name || titleByDoc.get(finding.docId) || "Public school handbook",
          grades: `${school.gradeLow}–${school.gradeHigh}`,
        });
      }
    }
  }
  if (candidates.length < 20) throw new Error(`Expected at least 20 checked clear findings; found ${candidates.length}`);
  const selected = shuffled(candidates, seededRandom(20261129)).slice(0, 20);
  for (const { state, finding, title, grades } of selected) {
    const id = `clear-${createHash("sha256").update(finding.id).digest("hex").slice(0, 12)}`;
    const rule = ruleInfo(finding.ruleId);
    const link = safeUrl(finding.sourceUrl);
    cards.push({
      id,
      title: clean(title),
      state,
      grades,
      schoolYear: finding.handbookYear ?? finding.schoolYear ?? "",
      passage: clean(finding.quote),
      page: finding.page,
      sourceUrl: link,
      sourcePageUrl: pageUrl(link, finding.page),
      lawCitation: rule.card.law.cite,
      lawUrl: safeUrl(rule.card.law.url),
      lawText: rule.text,
      question: rule.card.question,
    });
    references[id] = { published: "conflict" };
  }
  return { cards, references };
}

export function buildReviewDataset(): ReviewDataset {
  const census = censusCards();
  const person = personReadCards();
  const clear = clearFindingCards();
  const cards = [...census.cards, ...person.cards, ...clear.cards];
  const references = { ...census.references, ...person.references, ...clear.references };
  if (cards.length !== 49) throw new Error(`Expected 49 review cards; found ${cards.length}`);
  if (new Set(cards.map((card) => card.id)).size !== cards.length) throw new Error("Review card ids must be unique");
  const cardKeys = ["id", "title", "state", "grades", "schoolYear", "passage", "page", "sourceUrl", "sourcePageUrl", "lawCitation", "lawUrl", "lawText", "question"];
  for (const card of cards) {
    if (Object.keys(card).some((key) => !cardKeys.includes(key))) throw new Error(`Unexpected display field on ${card.id}`);
    if (!card.passage || !card.lawText || !Number.isInteger(card.page) || !references[card.id]) throw new Error(`Incomplete review card ${card.id}`);
  }
  return { cards, references };
}

export function writeReviewCards(cards: ReviewCard[], directory = PERSON_DIR): string {
  mkdirSync(directory, { recursive: true });
  const file = join(directory, "cards.json");
  writeFileSync(file, `${JSON.stringify(cards, null, 2)}\n`, "utf8");
  return file;
}

export function answerSet(): readonly Answer[] {
  return ANSWERS;
}
