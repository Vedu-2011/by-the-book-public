// The extension's brain, with no Chrome or DOM calls so vitest can run it: which tabs can be checked, how to call
// the site's live check (POST /api/check, the same one /check uses), and how its answer turns into what the popup shows.
// Wording comes from messages/en.json, so the popup says exactly what the site says.
import { check as checkText, note as noteText } from "../../messages/en.json";
import { buildMailto } from "../../lib/ui/note-mailto";
import type { Finding, RuleCard } from "../../lib/schema";
import type { CheckError, CheckEvent, CheckStage } from "../../lib/ui/check";

/** The one site the extension talks to (also the only host in manifest.json). */
export const SITE = "https://getbythebook.vercel.app";
export const CHECK_ENDPOINT = `${SITE}/api/check`;
/** Same limit as lib/ui/check.ts MAX_URL_LENGTH: the server refuses longer links. */
export const MAX_URL_LENGTH = 2000;

type Vars = Record<string, string | number>;

function fill(text: string, vars: Vars = {}): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

function plural(forms: { one: string; other: string }, n: number): string {
  return fill(n === 1 ? forms.one : forms.other, { n });
}

// ---- which tab can be checked ----

/** Why a tab can't be sent: it's a browser page, a file on this computer, or not a link at all. */
export type TabProblem = "not_web" | "local_file" | "too_long";

/** The tab's link, ready to send (hash dropped), or the reason it can't be checked. Never sends private addresses:
 * the server blocks them too (lib/ui/check.ts checkUrl), this just answers sooner. */
export function tabTarget(rawUrl: string | undefined | null): { url: string } | { problem: TabProblem } {
  if (!rawUrl) return { problem: "not_web" };
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { problem: "not_web" };
  }
  if (url.protocol === "file:") return { problem: "local_file" };
  if (url.protocol !== "https:" && url.protocol !== "http:") return { problem: "not_web" };
  url.hash = "";
  const text = url.toString();
  if (text.length > MAX_URL_LENGTH) return { problem: "too_long" };
  return { url: text };
}

/** A short name for the tab, for the popup header and the note: the page title, or the file name in the link. */
export function tabLabel(rawUrl: string, title: string | undefined | null): string {
  const clean = (text: string) => text.replace(/_+/g, " ").replace(/\.(pdf|docx?|html?)$/i, "").replace(/\s+/g, " ").trim();
  const fromTitle = clean(title ?? "");
  // Chrome's PDF viewer shows the link itself as the title when the file has none.
  if (fromTitle && !/^https?:\/\//i.test(fromTitle)) return fromTitle;
  try {
    const last = new URL(rawUrl).pathname.split("/").filter(Boolean).pop() ?? "";
    return clean(decodeURIComponent(last)) || new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

// ---- reading the answer ----

export interface CheckResult {
  findings: Finding[];
  rules: Record<string, RuleCard>;
  pagesRead: number;
  scanned: boolean;
  pageLimit: number | null;
  /** A saved file that isn't a school handbook. */
  notHandbook?: boolean;
}

export type CheckOutcome = { kind: "result"; result: CheckResult } | { kind: "error"; error: CheckError };

const KNOWN_ERRORS = new Set<string>(Object.keys(checkText.errors));

function asError(value: unknown): CheckError {
  return typeof value === "string" && KNOWN_ERRORS.has(value) ? (value as CheckError) : "failed";
}

/** Reads one line of the stream. Lines that aren't JSON, or are events the popup doesn't draw, are skipped. */
export function parseLine(line: string): CheckEvent | null {
  const text = line.trim();
  if (!text) return null;
  try {
    const event = JSON.parse(text) as { type?: unknown };
    if (event.type === "progress" || event.type === "result" || event.type === "error") return event as CheckEvent;
    return null;
  } catch {
    return null;
  }
}

/** Calls the live check for one link and reads its stream of JSON lines. Never throws: a network failure is "failed". */
export async function runCheck(
  url: string,
  onStage: (stage: CheckStage) => void,
  fetchImpl: typeof fetch = fetch,
): Promise<CheckOutcome> {
  let response: Response;
  try {
    response = await fetchImpl(CHECK_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return { kind: "error", error: "failed" };
  }
  // Errors found before the check starts come back as one JSON object with a 4xx/5xx status.
  if (!response.ok || !response.body) {
    try {
      const body = (await response.json()) as { error?: unknown };
      return { kind: "error", error: asError(body.error) };
    } catch {
      return { kind: "error", error: response.status === 429 ? "limit" : "failed" };
    }
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let outcome: CheckOutcome | null = null;
  const take = (line: string) => {
    const event = parseLine(line);
    if (!event) return;
    if (event.type === "progress") onStage(event.stage);
    else if (event.type === "error") outcome = { kind: "error", error: asError(event.error) };
    else if (!outcome) {
      outcome = {
        kind: "result",
        result: {
          findings: event.findings.filter((f) => f.status !== "hidden"),
          rules: event.rules,
          pagesRead: event.pagesRead,
          scanned: event.scanned === true,
          pageLimit: event.pageLimit ?? null,
          notHandbook: event.notHandbook === true,
        },
      };
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(take);
    }
    take(buffer + decoder.decode());
  } catch {
    return outcome ?? { kind: "error", error: "slow" };
  }
  return outcome ?? { kind: "error", error: "failed" };
}

// ---- what the popup shows ----

export interface FindingView {
  id: string;
  level: "clear" | "possible";
  levelLabel: string;
  quote: string;
  page: number;
  pageLabel: string;
  sourceUrl: string;
  lawTitle: string;
  lawCite: string;
  lawUrl: string;
  readOn: string;
  note: string;
  mailto: string;
}

export type ResultView =
  | { kind: "found"; title: string; extra: string | null; findings: FindingView[]; pagesRead: string; pageLimit: string | null }
  | { kind: "none"; title: string; body: string; pagesRead: string; pageLimit: string | null }
  | { kind: "cant_tell"; title: string; body: string; link?: { href: string; text: string } };

/** Popup-only words that the site has no line for. Kept plain and honest. */
export const POPUP_TEXT = {
  name: "By the Book",
  tagline: "Checks the handbook in this tab against California laws.",
  button: "Check this handbook",
  running: checkText.running,
  cantTell: "Can't tell",
  notWebTitle: "This tab isn't a web page",
  notWebBody: "Open the handbook (a PDF or the school's handbook page) in this tab, then click the extension again.",
  localFileTitle: "This handbook is a file on your computer",
  localFileBody: "The check needs a public link. Upload the PDF on the By the Book site instead.",
  // The site's "unavailable" line points at examples above the box; the popup has none, so it links to them.
  unavailableBody: "The AI that reads new handbooks can't be reached right now, so this handbook can't be read. Try again later. The handbooks already read on the site still work.",
  seeExamples: "See real handbooks already read",
  tooLongTitle: checkText.errorTitles.bad_url,
  tooLongBody: checkText.errors.bad_url,
  page: (n: number) => `Page ${n}`,
  readOn: (date: string) => `Read ${date}`,
  openFile: "Open this page of the handbook",
  lawLink: "Read the law",
  notLegalAdvice: "This is not legal advice.",
  privacy: "Only this tab's link is sent, once, when you click. The link isn't saved. To count the daily limit, the site keeps a scrambled code of your internet address for up to 2 days.",
  fullCheck: "Open the full check on By the Book",
  again: "Check again",
} as const;

const LEVEL_LABEL: Record<"clear" | "possible", string> = {
  clear: "Clear match",
  possible: "Possible match",
};

function readDate(iso: string | undefined, now: Date): string {
  const date = iso ? new Date(iso) : now;
  const safe = Number.isNaN(date.getTime()) ? now : date;
  return safe.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The polite note, word for word the site's note.body (components/finding-card.tsx buildNote). The popup does not
 * know the school's name, so that slot is left empty and the extra space closed up ("the  handbook" → "the handbook"). */
export function buildNote(finding: Pick<Finding, "page" | "quote" | "sourceUrl">, rule: RuleCard, title: string): string {
  return fill(noteText.body, {
    school: "",
    title,
    page: finding.page,
    quote: finding.quote,
    cite: rule.law.cite,
    lawUrl: rule.law.url,
    fileUrl: finding.sourceUrl,
  }).replace(/the {2}handbook/, "the handbook");
}

export function noteSubject(title: string): string {
  return fill(noteText.subject, { title });
}

/** A link to the school's file opened at the finding's page (PDF viewers read #page=N). */
export function pageLink(sourceUrl: string, page: number): string {
  try {
    const url = new URL(sourceUrl);
    url.hash = `page=${page}`;
    return url.toString();
  } catch {
    return sourceUrl;
  }
}

const CANT_TELL_TITLE: Partial<Record<CheckError, string>> = checkText.errorTitles;

/** Turns the check's answer into the popup's words. `title` is the tab's name, used in the note. */
export function toView(outcome: CheckOutcome, title: string, now: Date = new Date()): ResultView {
  if (outcome.kind === "error") {
    const title = CANT_TELL_TITLE[outcome.error] ?? checkText.errorTitles.failed;
    if (outcome.error === "unavailable") {
      return { kind: "cant_tell", title, body: POPUP_TEXT.unavailableBody, link: { href: `${SITE}/check`, text: POPUP_TEXT.seeExamples } };
    }
    return { kind: "cant_tell", title, body: checkText.errors[outcome.error] ?? checkText.errors.failed };
  }
  const { result } = outcome;
  if (result.scanned) return { kind: "cant_tell", title: checkText.scannedTitle, body: checkText.scannedBody };

  const pagesRead = plural(checkText.pagesRead, result.pagesRead);
  const pageLimit = result.pageLimit ? fill(result.notHandbook ? checkText.pageLimitFile : checkText.pageLimit, { n: result.pageLimit }) : null;
  const shown = result.findings
    .filter((f) => (f.level === "clear" || f.level === "possible") && result.rules[f.ruleId])
    .sort((a, b) => (a.level === b.level ? a.page - b.page : a.level === "clear" ? -1 : 1));
  if (shown.length === 0) {
    return { kind: "none", title: checkText.noneTitle, body: `${result.notHandbook ? checkText.noneBodyFile : checkText.noneBody} ${checkText.californiaLaw}`, pagesRead, pageLimit };
  }

  const clear = shown.filter((f) => f.level === "clear").length;
  const maybe = shown.length - clear;
  const findings = shown.map((f): FindingView => {
    const rule = result.rules[f.ruleId]!;
    const level = f.level as "clear" | "possible";
    const note = buildNote(f, rule, title);
    return {
      id: f.id,
      level,
      levelLabel: LEVEL_LABEL[level],
      quote: f.quote,
      page: f.page,
      pageLabel: POPUP_TEXT.page(f.page),
      sourceUrl: f.sourceUrl,
      lawTitle: rule.title,
      lawCite: rule.law.cite,
      lawUrl: rule.law.url,
      readOn: POPUP_TEXT.readOn(readDate(f.lastChecked ?? f.lastSeen, now)),
      note,
      mailto: buildMailto(noteSubject(title), note),
    };
  });
  return {
    kind: "found",
    title: clear > 0 ? plural(checkText.found, clear) : plural(checkText.foundMaybe, maybe),
    extra: clear > 0 && maybe > 0 ? plural(checkText.alsoMaybe, maybe) : null,
    findings,
    pagesRead,
    pageLimit,
  };
}

/** The popup's words for a tab that was never sent. */
export function problemView(problem: TabProblem): ResultView {
  if (problem === "local_file") return { kind: "cant_tell", title: POPUP_TEXT.localFileTitle, body: POPUP_TEXT.localFileBody };
  if (problem === "too_long") return { kind: "cant_tell", title: POPUP_TEXT.tooLongTitle, body: POPUP_TEXT.tooLongBody };
  return { kind: "cant_tell", title: POPUP_TEXT.notWebTitle, body: POPUP_TEXT.notWebBody };
}

export function stageText(stage: CheckStage): string {
  return stage === "done" ? checkText.running : checkText.stage[stage];
}

/** "Open the full check" link: /check with this handbook's link filled in. */
export function fullCheckLink(url: string): string {
  return `${SITE}/check?url=${encodeURIComponent(url)}`;
}

export const NOTE_TEXT = {
  draft: noteText.draft,
  label: noteText.label,
  help: noteText.help,
  copy: noteText.copy,
  copied: noteText.copied,
  copyFailed: noteText.copyFailed,
  email: noteText.email,
};
