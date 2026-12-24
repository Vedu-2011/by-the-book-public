import { readFile, writeFile } from "node:fs/promises";
import { wilson } from "@/engine/bench/whole-v2";
import { translator } from "@/lib/ui/i18n";
import { formatP, headlineCounts, plainCatchesMoreButFlagsWorse, type WholeV2File, WholeV2FileSchema } from "@/lib/ui/whole-v2";
import { POOL_FILE, poolSentence, type PoolFile } from "@/scripts/whole-v2-pool";
import { PUBLIC_FILE } from "@/scripts/whole-v2-score";

// Job 081b step 4 + job 091: write the first-screen line and the round-3 paragraph into the Devpost drafts from public-data/live/whole-v2.json, so no
// number is typed by hand. It replaces only the text between each pair of markers below. tests/scripts/whole-v2-docs.test.ts
// fails if a draft drifts from the file.

export const DOCS = ["docs/DEVPOST-frontier.md", "docs/DEVPOST-genhacks.md"] as const;
export const START = "<!-- whole-v2:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->";
export const END = "<!-- whole-v2:end -->";
export const LINE_START = "<!-- whole-v2-line:start (written by npx tsx scripts/whole-v2.ts docs; do not edit by hand) -->";
export const LINE_END = "<!-- whole-v2-line:end -->";

type Part = { right: number; of: number };
const range = ({ right, of }: Part) => {
  const w = wilson(right, of);
  return `${right} of ${of} (95% range ${Math.round((w.low ?? 0) * 100)}–${Math.round((w.high ?? 0) * 100)}%)`;
};

export function roundThreeParagraph(f: WholeV2File, pool: PoolFile): string {
  const a = f.keys.find((k) => k.key === "agreed");
  if (!a) throw new Error("whole-v2.json has no agreed-key row");
  const { byTheBook: b, plainAi: p } = a;
  const h = a.mcnemar.handbooks, c = a.mcnemar.conflicts;
  const hLine = h.p < f.alpha
    ? `**${h.b > h.c ? "By the Book" : "plain AI"} got significantly more right** (paired McNemar ${formatP(h.p)})`
    : `**the difference is not significant** (paired McNemar ${formatP(h.p)}), so this test can't say one is better per handbook`;
  const more = c.b > c.c ? "By the Book" : "plain AI";
  const cLine = c.p < f.alpha ? `${more} caught significantly more of the key's conflicts (${formatP(c.p)})` : `the difference in conflicts caught is not significant (${formatP(c.p)})`;
  const careful = plainCatchesMoreButFlagsWorse(a) ? " By the Book is careful, not complete." : "";
  const others = f.keys.filter((k) => k.key !== "agreed").map((k) => `${k.key === "keyA" ? "key A" : "key B"} alone ${formatP(k.mcnemar.handbooks.p)}`).join(", ");
  return [
    `**Round 3: a bigger whole-handbook test.** ${f.handbooks.total} whole handbooks that were not in my accuracy answer keys (${f.handbooks.CA} California, ${f.handbooks.IL} Illinois; ${f.handbooks.known} where By the Book had a clear finding, ${f.handbooks.clean} it left clear; picked by a script with a fixed seed). Plain AI (${f.models.plain}), given the exact law text, read every page of each handbook. By the Book's published answers were used as they are, not re-run.`,
    `Two blind AI answer keys (${f.models.keyA} and ${f.models.keyB}) marked every recess sentence; a sentence counts as a conflict only where both agree, and only recess taken away as punishment counts.`,
    `Flags that were right (flags on other parts of the law, or on sentences the keys disagreed on, count as neither): By the Book ${range(b.precision)}, plain AI ${range(p.precision)}. Key conflicts caught: By the Book ${range(b.recall)}, plain AI ${range(p.recall)}. Handbooks with no conflict that got a wrong flag: By the Book ${range(b.cleanFlagged)}, plain AI ${range(p.cleanFlagged)}. Quotes on the page named: By the Book ${range(f.quotesOnPage.byTheBook)}, plain AI ${range(f.quotesOnPage.plainAi)}.`,
    `Handbooks gotten right: By the Book ${range(b.handbooksCorrect)}, plain AI ${range(p.handbooksCorrect)}; ${hLine} (${others}). On single conflicts, ${cLine}.${careful}`,
    poolSentence(pool),
    `Limits: the keys are AI, not a lawyer; they disagreed on ${f.disagreements} sentences, which I listed for a person to check; the two groups came from By the Book's own findings, and every flag it made here had already passed two blind AI readers, so its ${b.precision.right} of ${b.precision.of} and ${b.cleanFlagged.right} of ${b.cleanFlagged.of} are partly built in and this test does not show it is more precise; conflicts from one handbook are not fully independent, so the conflicts-caught test is a bit too sure of itself; I did not change the engine after seeing this set. The run cost $${f.spentUsd.toFixed(2)} ([table](https://getbythebook.vercel.app/judges); method and saved answers in data/bench/whole-handbook-v2 in the repo).`,
  ].join(" ");
}

/** The same sentences as the first screen of /judges (messages/en.json, rigor.v2.headline). */
export function resultLine(f: WholeV2File): string {
  const h = headlineCounts(f);
  if (!h) throw new Error("the data no longer says By the Book flags better and plain AI finds more; rewrite rigor.v2.headline first");
  const { t } = translator("en");
  return `**The result, next to plain AI:** ${t("rigor.v2.headline", h.line)} ${t("rigor.v2.headlineNote", { ...h.note, verdict: t(h.verdictKey) })}`;
}

function between(doc: string, start: string, end: string, text: string): string {
  const s = doc.indexOf(start), e = doc.indexOf(end);
  if (s >= 0 && e > s) return `${doc.slice(0, s)}${start}\n${text}\n${end}${doc.slice(e + end.length)}`;
  throw new Error(`markers not found; add "${start}" and "${end}" where the text goes`);
}

export const withParagraph = (doc: string, paragraph: string) => between(doc, START, END, paragraph);
export const withLine = (doc: string, line: string) => between(doc, LINE_START, LINE_END, line);

export async function loadWholeV2File(): Promise<WholeV2File> {
  return WholeV2FileSchema.parse(JSON.parse(await readFile(PUBLIC_FILE, "utf8")));
}

export async function docs() {
  const file3 = await loadWholeV2File();
  const pool = JSON.parse(await readFile(POOL_FILE, "utf8")) as PoolFile;
  const paragraph = roundThreeParagraph(file3, pool), line = resultLine(file3);
  for (const file of DOCS) {
    await writeFile(file, withLine(withParagraph(await readFile(file, "utf8"), paragraph), line), "utf8");
    console.log(`updated ${file}`);
  }
}
