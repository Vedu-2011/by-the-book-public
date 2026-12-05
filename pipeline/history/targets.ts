// Time machine: what to look up. Every published CLEAR finding (California + Illinois) and every repealed-rule mention,
// grouped so one handbook sentence is one row (the same handbook often serves many schools). Reads public-data only.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sameLinkKey } from "@/engine/archive/cdx";
import { matchForm } from "@/engine/archive/match";
import { lawStartOf } from "@/engine/archive/timeline";
import { gradeNumber } from "@/engine/validate";

export interface HistoryTarget {
  id: string;
  file: string;
  kind: "finding" | "repealed-rule";
  state: "CA" | "IL";
  ruleId: string;
  docId: string;
  sourceUrl: string;
  linkKey: string;
  page: number | null;
  quote: string;
  lawStart: string;
  findingIds: string[];
  cds: string[];
  /** Other published handbook links of the same school(s), tried when this link has no readable copy. */
  otherLinks: { linkKey: string; sourceUrl: string }[];
  /** A readable copy must mention these words to count as "not present" (else it's a link page: "could not read"). */
  topicTerms: string[];
}

interface PublishedFinding {
  id: string;
  cds: string;
  docId: string;
  ruleId: string;
  level: string;
  quote: string;
  page: number | null;
  sourceUrl: string;
}
interface DeadlawFile {
  totals: { citationId: string; oldSection: string; effectiveDate: string }[];
  rows: { citationId: string; state: string; handbookId: string; page: number | null; quote: string; sourceUrl: string }[];
}

/** Topic words per rule: the card's "must" words; Illinois's card has none, so its topic is the word "recess". */
const TOPIC_FALLBACK: Record<string, string[]> = { "il-recess": ["recess"] };

const short = (s: string): string => createHash("sha256").update(s).digest("hex").slice(0, 10);

function readFindings(dir: string): PublishedFinding[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => (JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { findings?: PublishedFinding[] }).findings ?? []);
}

type CardDates = Parameters<typeof lawStartOf>[0];

function cardOf(root: string, ruleId: string): CardDates & { find: { must: string[] } } {
  return JSON.parse(fs.readFileSync(path.join(root, "engine", "cards", `${ruleId}.json`), "utf8"));
}

/** Each school's grades (published school lists, both states), for laws whose grade bands start on different dates. */
function schoolGrades(live: string): Map<string, [number, number]> {
  const grades = new Map<string, [number, number]>();
  for (const file of [path.join(live, "schools.json"), path.join(live, "states", "il", "schools.json")]) {
    if (!fs.existsSync(file)) continue;
    for (const s of JSON.parse(fs.readFileSync(file, "utf8")) as { cds: string; gradeLow: string; gradeHigh: string }[]) {
      const low = gradeNumber(s.gradeLow);
      const high = gradeNumber(s.gradeHigh);
      if (low !== null && high !== null) grades.set(s.cds, [low, high]);
    }
  }
  return grades;
}

/** The first number in "Education Code § 44807.5" → "44807" — a repealed-rule copy must still cite the section. */
function sectionTerm(oldSection: string): string[] {
  const m = oldSection.match(/(\d+)/);
  return m ? [m[1]] : [];
}

export function buildTargets(root: string): HistoryTarget[] {
  const live = path.join(root, "public-data", "live");
  const groups = new Map<string, HistoryTarget>();
  const sources: { state: "CA" | "IL"; dir: string }[] = [
    { state: "CA", dir: path.join(live, "results") },
    { state: "IL", dir: path.join(live, "states", "il", "results") },
  ];
  const cards = new Map<string, ReturnType<typeof cardOf>>();
  for (const { state, dir } of sources) {
    for (const f of readFindings(dir)) {
      if (f.level !== "clear") continue;
      const card = cards.get(f.ruleId) ?? cardOf(root, f.ruleId);
      cards.set(f.ruleId, card);
      const key = `${f.docId}|${f.ruleId}|${matchForm(f.quote)}`;
      const have = groups.get(key);
      if (have) {
        groups.set(key, { ...have, findingIds: [...have.findingIds, f.id], cds: [...new Set([...have.cds, f.cds])] });
        continue;
      }
      const id = `${state.toLowerCase()}:${f.docId}:${f.ruleId}:p${f.page ?? 0}:${short(matchForm(f.quote))}`;
      groups.set(key, {
        id,
        file: `${id.replace(/:/g, "_")}.json`,
        kind: "finding",
        state,
        ruleId: f.ruleId,
        docId: f.docId,
        sourceUrl: f.sourceUrl,
        linkKey: sameLinkKey(f.sourceUrl),
        page: f.page,
        quote: f.quote,
        lawStart: lawStartOf(card),
        findingIds: [f.id],
        cds: [f.cds],
        otherLinks: [],
        topicTerms: card.find.must.length ? card.find.must : (TOPIC_FALLBACK[f.ruleId] ?? []),
      });
    }
  }
  const deadlawPath = path.join(live, "deadlaw.json");
  if (fs.existsSync(deadlawPath)) {
    const dl = JSON.parse(fs.readFileSync(deadlawPath, "utf8")) as DeadlawFile;
    const totals = new Map(dl.totals.map((t) => [t.citationId, t]));
    for (const r of dl.rows) {
      const t = totals.get(r.citationId);
      if (!t) throw new Error(`deadlaw row cites unknown ${r.citationId}`);
      const id = `repealed:${r.citationId}:${r.handbookId}:p${r.page ?? 0}:${short(matchForm(r.quote))}`;
      groups.set(id, {
        id,
        file: `${id.replace(/:/g, "_")}.json`,
        kind: "repealed-rule",
        state: r.state === "IL" ? "IL" : "CA",
        ruleId: r.citationId,
        docId: r.handbookId,
        sourceUrl: r.sourceUrl,
        linkKey: sameLinkKey(r.sourceUrl),
        page: r.page,
        quote: r.quote,
        lawStart: t.effectiveDate,
        findingIds: [],
        cds: [],
        otherLinks: [],
        topicTerms: sectionTerm(t.oldSection),
      });
    }
  }
  // the same school's other handbook links (from any published clear finding), for rows whose own link has no copy
  // A grade-band law (defiance) starts, for a row, on the earliest band start of any of the row's schools.
  const gradesOf = schoolGrades(live);
  for (const [key, t] of groups) {
    const card = t.kind === "finding" ? cards.get(t.ruleId) : undefined;
    if (!card?.gradeBands?.length) continue;
    const grades = t.cds.map((cds) => gradesOf.get(cds)).filter((g): g is [number, number] => g !== undefined);
    groups.set(key, { ...t, lawStart: lawStartOf(card, grades) });
  }
  const linksBySchool = new Map<string, Map<string, string>>();
  for (const t of groups.values())
    for (const cds of t.cds) linksBySchool.set(cds, (linksBySchool.get(cds) ?? new Map()).set(t.linkKey, t.sourceUrl));
  return [...groups.values()]
    .map((t) => {
      const others = new Map<string, string>();
      for (const cds of t.cds) for (const [k, u] of linksBySchool.get(cds) ?? []) if (k !== t.linkKey) others.set(k, u);
      return { ...t, otherLinks: [...others].map(([linkKey, sourceUrl]) => ({ linkKey, sourceUrl })).sort((a, b) => a.linkKey.localeCompare(b.linkKey)) };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}
