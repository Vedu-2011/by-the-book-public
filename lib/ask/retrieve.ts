// Finds the handbook sentences most likely to answer a parent's question. Plain code: no AI, no network.
// The AI step later only CHOOSES among these real passages; it never sees anything else.
import type { RuleCard } from "@/lib/schema";
import { normalizeQuestion } from "./text";

export interface AskPage {
  docId: string;
  page: number;
  text: string;
}

export interface Candidate {
  /** "c1", "c2", …: the only handle the AI gets back. */
  id: string;
  docId: string;
  page: number;
  /** One or two sentences as they appear on the page (line breaks made spaces). */
  text: string;
  score: number;
}

/** Most candidates sent to the AI (keeps each prompt small and cheap). */
export const MAX_CANDIDATES = 12;
const MAX_CANDIDATE_CHARS = 600;

const STOP = new Set(
  (
    "a an the and or of to in on at for by with from is are was were be been being do does did can could may might " +
    "will would shall should must my our your his her their its it this that these those i we you he she they me us " +
    "him them what when where which who whom why how if then than so not no yes as into about there here any all some " +
    "kid kids child children son daughter student students school schools handbook rule rules policy get got have has " +
    "had allowed let lets ok okay say says said tell does mean el la los las un una de del y o en por para con que es " +
    "mi mis su sus se puede pueden hijo hija hijos nino nina ninos estudiante estudiantes escuela manual regla reglas"
  ).split(" "),
);

/** Plain-word expansions (English and the Spanish words a parent is likely to type), all mapped to handbook words. */
export const SYNONYMS: Record<string, string[]> = {
  recess: ["recess", "playtime", "play"],
  recreo: ["recess", "playtime"],
  playtime: ["recess", "playtime", "play"],
  lose: ["lose", "loss", "lost", "removed", "taken"],
  perder: ["lose", "loss"],
  homework: ["homework", "assignment", "assignments", "incomplete", "unfinished", "work"],
  tarea: ["homework", "assignment", "incomplete"],
  tareas: ["homework", "assignment", "incomplete"],
  suspend: ["suspend", "suspension", "suspended"],
  suspended: ["suspend", "suspension", "suspended"],
  suspension: ["suspend", "suspension", "suspended"],
  suspender: ["suspend", "suspension", "suspended"],
  suspendido: ["suspend", "suspension", "suspended"],
  defiance: ["defiance", "defiant", "disruption", "disruptive", "insubordination"],
  defiant: ["defiance", "defiant", "defy", "disruption", "disruptive", "insubordination"],
  defy: ["defiance", "defiant", "defy", "disruption", "insubordination"],
  desafio: ["defiance", "defiant", "disruption"],
  desafiante: ["defiance", "defiant", "disruption"],
  pelear: ["fight", "fighting"],
  peleas: ["fight", "fighting"],
  phone: ["phone", "phones", "cell", "device", "devices", "electronic"],
  phones: ["phone", "phones", "cell", "device", "devices", "electronic"],
  cellphone: ["phone", "cell", "device", "electronic"],
  telefono: ["phone", "cell", "device", "electronic"],
  celular: ["phone", "cell", "device", "electronic"],
  detention: ["detention", "detentions"],
  detencion: ["detention"],
  castigo: ["punishment", "consequence", "discipline"],
  punish: ["punishment", "consequence", "discipline"],
  punished: ["punishment", "consequence", "discipline"],
  punishment: ["punishment", "consequence", "consequences", "discipline"],
  lunch: ["lunch", "lunchtime", "cafeteria"],
  almuerzo: ["lunch", "cafeteria"],
  late: ["tardy", "tardies", "late"],
  tardy: ["tardy", "tardies", "late"],
  tarde: ["tardy", "late"],
  absent: ["absence", "absences", "absent", "attendance"],
  ausente: ["absence", "absent", "attendance"],
  dress: ["dress", "uniform", "clothing"],
  uniforme: ["uniform", "dress"],
  ropa: ["dress", "clothing", "uniform"],
  bus: ["bus", "transportation"],
  autobus: ["bus", "transportation"],
  bully: ["bullying", "harassment", "bully"],
  bullying: ["bullying", "harassment", "bully"],
  acoso: ["bullying", "harassment"],
  fight: ["fight", "fighting"],
  pelea: ["fight", "fighting"],
  expel: ["expel", "expulsion", "expelled"],
  expulsion: ["expel", "expulsion", "expelled"],
  sit: ["sit", "bench", "wall"],
  bench: ["bench", "sit", "wall"],
  excursion: ["field", "trip"],
};

/** Strip common English endings so "suspended" and "suspension" meet "suspend". */
export function stem(word: string): string {
  if (word.length <= 4) return word;
  return word.replace(/(?:ments?|ions?|ings?|edly|ed|es|s)$/, "") || word;
}

/** The words to look for. `groups`: one group per content word of the question (the word plus its plain-word
 * expansions), so one idea counts once however many of its forms a sentence uses. `extra`: when the question names a
 * checked rule's topic, that rule card's own trigger words (a smaller bonus). */
export function queryTerms(question: string, cards: readonly RuleCard[] = []): { groups: string[][]; extra: string[] } {
  const words = [...new Set(normalizeQuestion(question).split(" ").filter((w) => w.length > 1 && !STOP.has(w)))];
  const groups = words.map((w) => [...new Set([stem(w), ...(SYNONYMS[w] ?? []).map(stem)])]);
  const asked = new Set(groups.flat());
  const extra = new Set<string>();
  for (const card of cards) {
    const must = [...card.find.must, ...((card.find as { mustAny?: string[] }).mustAny ?? [])].map((m) => stem(normalizeQuestion(m)));
    if (!must.some((m) => asked.has(m))) continue;
    for (const near of card.find.near) for (const part of normalizeQuestion(near).split(" ")) if (part.length > 3 && !asked.has(stem(part))) extra.add(stem(part));
  }
  return { groups, extra: [...extra] };
}

/** Every sentence-like piece of one page, short ones too: lines joined, then cut after . ! ? or before a line that
 * looks like a heading or list item. An empty line is a hard break (the saved text marks left-out parts that way). */
export function splitUnits(pageText: string): string[] {
  const out: string[] = [];
  let buf = "";
  for (const line of pageText.split(/\n/)) {
    if (line.trim() === "") {
      if (buf) out.push(buf);
      buf = "";
      continue;
    }
    const startsNew = /^(?:[•\-–*●▪◦]|\d{1,2}[.)]\s|[A-Z][A-Z \-&/]{4,}$)/.test(line);
    if (startsNew && buf) {
      out.push(buf);
      buf = "";
    }
    buf = buf ? `${buf} ${line}` : line;
    const parts = buf.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
    buf = parts.pop() ?? "";
    out.push(...parts);
  }
  if (buf) out.push(buf);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** The sentences worth ranking (12 characters or more), one list per unbroken run of text, so that nothing is ever
 * joined across a left-out part. */
export function sentenceRuns(pageText: string): string[][] {
  return pageText
    .split(/\n\s*\n/)
    .map((run) => splitUnits(run).filter((s) => s.length >= 12))
    .filter((run) => run.length > 0);
}

export function sentences(pageText: string): string[] {
  return sentenceRuns(pageText).flat();
}

/** A table-of-contents line ("Attendance 2 Searches 17 …"): many bare page numbers, no rule in it. */
export function looksLikeContents(text: string): boolean {
  if (/table of contents|tabla de contenido/i.test(text)) return true;
  const tokens = text.split(/\s+/);
  const numbers = tokens.filter((t) => /^\d{1,3}$/.test(t)).length;
  return tokens.length >= 8 && numbers / tokens.length > 0.2;
}

const tokensOf = (text: string) => new Set(normalizeQuestion(text).split(" ").map(stem));

/** Ranks every sentence of the school's handbooks; returns the best few (a short sentence keeps the next one too). */
export function retrieve(pages: readonly AskPage[], question: string, cards: readonly RuleCard[] = []): Candidate[] {
  const { groups, extra } = queryTerms(question, cards);
  if (groups.length === 0) return [];
  const units: { docId: string; page: number; text: string; tokens: Set<string> }[] = [];
  for (const p of pages) {
    for (const list of sentenceRuns(p.text)) {
      list.forEach((s, i) => {
        if (looksLikeContents(s)) return;
        const text = i + 1 < list.length && s.length < 160 ? `${s} ${list[i + 1]}` : s;
        units.push({ docId: p.docId, page: p.page, text: text.slice(0, MAX_CANDIDATE_CHARS), tokens: tokensOf(text) });
      });
    }
  }
  // Rarer words count more (a word on every page says little).
  const all = new Set([...groups.flat(), ...extra]);
  const df = new Map<string, number>();
  for (const u of units) for (const t of all) if (u.tokens.has(t)) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log(1 + units.length / (1 + (df.get(t) ?? 0)));
  const scored = units
    .map((u) => {
      let score = 0;
      let ideas = 0;
      for (const g of groups) {
        const best = Math.max(0, ...g.filter((t) => u.tokens.has(t)).map(idf));
        if (best > 0) { ideas += 1; score += best; }
      }
      score += 0.5 * Math.min(2, extra.filter((t) => u.tokens.has(t)).length);
      return { u, score, ideas };
    })
    // A sentence must share at least one of the parent's own ideas (after expansion) to count at all.
    .filter((x) => x.ideas > 0);
  // More of the question's ideas first, then the rarer words.
  scored.sort((a, b) => b.ideas - a.ideas || b.score - a.score);
  const picked: Candidate[] = [];
  const seen = new Set<string>();
  for (const x of scored) {
    const key = `${x.u.docId}|${x.u.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push({ id: `c${picked.length + 1}`, docId: x.u.docId, page: x.u.page, text: x.u.text, score: Number(x.score.toFixed(3)) });
    if (picked.length >= MAX_CANDIDATES) break;
  }
  return picked;
}
