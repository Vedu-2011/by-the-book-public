import { join } from "node:path";
import {
  agreedItems, classifyFlag, keyDisagreements, mergeRepeats, pairedTests, quotesOnPage, scopeItems, scoreDoc, summarize, wilson,
  type DocScore, type Flag, type Scope, type Scoped,
} from "@/engine/bench/whole-v2";
import { byTheBookFindings, keyAnswers, ledgerTotal, loadPicked, loadPrompts, OUT, pagesFor, plainAnswers, writeJson } from "@/scripts/whole-v2-run";
import { writeFile } from "node:fs/promises";

// Step 3 of job 081b ($0, saved answers only): score By the Book and plain AI against both blind keys and the agreed key.

export const SYSTEMS = ["by-the-book", "by-the-book-with-worth-a-look", "plain-ai"] as const;
type System = (typeof SYSTEMS)[number];
const KEYS = ["keyA", "keyB", "agreed"] as const;
const SCOPES: Scope[] = ["recess", "any"];
const ALPHA = 0.05;
export const PUBLIC_FILE = join("public-data", "live", "whole-v2.json");

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function score() {
  const [p, picked] = await Promise.all([loadPrompts(), loadPicked()]);
  const [btb, plain, keys] = await Promise.all([byTheBookFindings(picked), plainAnswers(p, picked), keyAnswers(p, picked)]);
  const flagsOf = (system: System, docId: string): Flag[] => {
    if (system === "plain-ai") return plain.get(docId)!.flags;
    const f = btb.get(docId)!;
    return (system === "by-the-book" ? f.filter((x) => x.level === "clear") : f).map((x) => ({ page: x.page, quote: x.quote }));
  };
  const itemsOf = (docId: string, key: (typeof KEYS)[number], scope: Scope): Scoped[] => {
    const k = keys.get(docId)!;
    const a = mergeRepeats(scopeItems(k.keyA, scope)), b = mergeRepeats(scopeItems(k.keyB, scope));
    return key === "keyA" ? a : key === "keyB" ? b : agreedItems(a, b);
  };

  const pagesByDoc = new Map(await Promise.all(picked.docs.map(async (d) => [d.docId, await pagesFor(d)] as const)));
  const quotes = Object.fromEntries(SYSTEMS.map((s) => {
    const all = picked.docs.flatMap((d) => flagsOf(s, d.docId).map((f) => ({ f, d: d.docId })));
    return [s, wilson(all.filter(({ f, d }) => quotesOnPage([f], pagesByDoc.get(d)!) === 1).length, all.length)];
  }));

  const groups = { all: picked.docs, known: picked.docs.filter((d) => d.stratum === "known"), clean: picked.docs.filter((d) => d.stratum === "clean"),
    CA: picked.docs.filter((d) => d.state === "CA"), IL: picked.docs.filter((d) => d.state === "IL") };
  const tables = KEYS.flatMap((key) => SCOPES.flatMap((scope) => Object.entries(groups).map(([group, docs]) => {
    const per = Object.fromEntries(SYSTEMS.map((s) => [s, docs.map((d) => scoreDoc(flagsOf(s, d.docId), itemsOf(d.docId, key, scope)))])) as Record<System, DocScore[]>;
    const tests = pairedTests(per["by-the-book"], per["plain-ai"]);
    const testsWorth = pairedTests(per["by-the-book-with-worth-a-look"], per["plain-ai"]);
    return { key, scope, group, n: docs.length, systems: Object.fromEntries(SYSTEMS.map((s) => [s, summarize(per[s])])),
      byTheBookVsPlain: { ...tests, handbooksSignificant: tests.handbooks.p < ALPHA, conflictsSignificant: tests.conflicts.p < ALPHA },
      worthALookVsPlain: { ...testsWorth, handbooksSignificant: testsWorth.handbooks.p < ALPHA, conflictsSignificant: testsWorth.conflicts.p < ALPHA } };
  })));

  // Key agreement + the list for a person to check.
  const disagreements = picked.docs.flatMap((d) => keyDisagreements(keys.get(d.docId)!.keyA, keys.get(d.docId)!.keyB).map((x) => ({ ...x, d })));
  const agreement = {
    keyAItems: picked.docs.reduce((n, d) => n + keys.get(d.docId)!.keyA.length, 0),
    keyBItems: picked.docs.reduce((n, d) => n + keys.get(d.docId)!.keyB.length, 0),
    disagreements: disagreements.length,
    handbooksBothKeysConflict: picked.docs.filter((d) => itemsOf(d.docId, "agreed", "recess").some((i) => i.status === "conflict")).length,
    keyAHandbooksWithConflict: picked.docs.filter((d) => itemsOf(d.docId, "keyA", "recess").some((i) => i.status === "conflict")).length,
    keyBHandbooksWithConflict: picked.docs.filter((d) => itemsOf(d.docId, "keyB", "recess").some((i) => i.status === "conflict")).length,
    keyOutputLimit: picked.docs.filter((d) => keys.get(d.docId)!.stop.includes("max_tokens")).length,
  };

  const coverage = {
    byTheBook: { handbooksWithWorthALook: picked.docs.filter((d) => btb.get(d.docId)!.some((f) => f.level === "possible")).length,
      worthALookItems: picked.docs.reduce((n, d) => n + btb.get(d.docId)!.filter((f) => f.level === "possible").length, 0),
      clearItems: picked.docs.reduce((n, d) => n + btb.get(d.docId)!.filter((f) => f.level === "clear").length, 0) },
    plainAi: { handbooksCutAtSizeLimit: picked.docs.filter((d) => plain.get(d.docId)!.pagesSent < plain.get(d.docId)!.pagesTotal).length,
      hitOutputLimit: picked.docs.filter((d) => plain.get(d.docId)!.answer.stopReason === "max_tokens").length,
      unreadableAnswers: picked.docs.filter((d) => plain.get(d.docId)!.flags.length === 0 && !/^\s*NONE\b/i.test(plain.get(d.docId)!.answer.text)).length,
      usdPerHandbook: picked.docs.reduce((n, d) => n + plain.get(d.docId)!.answer.costUsd, 0) / picked.docs.length,
      secondsPerHandbook: picked.docs.reduce((n, d) => n + plain.get(d.docId)!.answer.seconds, 0) / picked.docs.length },
  };

  const spentUsd = await ledgerTotal();
  const results = {
    round: 3, job: "081b", generatedAt: new Date().toISOString(), seed: picked.seed,
    handbooks: { total: picked.docs.length, known: groups.known.length, clean: groups.clean.length, CA: groups.CA.length, IL: groups.IL.length },
    models: { plain: p.plain.model, keyA: p.keyA.model, keyB: p.keyB.model },
    spentUsd, capUsd: p.capUsd, alpha: ALPHA,
    howToRead: "precision = flags the key calls a conflict / (those + flags the key calls not a conflict); flags on sentences the key marks unsure, or (scope recess) a conflict with another part of the law, count as neither. recall = key conflicts a system flagged. cleanFlagged = handbooks with no key conflict that got at least one wrong flag. handbooksCorrect = a handbook with a key conflict where at least one was flagged, or one without where nothing wrong was flagged. McNemar = exact two-sided test on the same handbooks / the same key conflicts.",
    quotesOnCitedPage: quotes, coverage, agreement, tables,
  };
  await writeJson(join(OUT, "results.json"), results);

  // The site's small copy (/judges round 3): recess scope, all 100 handbooks, each key. Counts only; ranges are
  // recomputed on the page with the same Wilson formula.
  const kn = (r: { k: number; n: number }) => ({ right: r.k, of: r.n });
  const sysRow = (x: (typeof tables)[number]["systems"][System]) => ({
    precision: kn(x.precision), recall: kn(x.recall), cleanFlagged: kn(x.cleanFlagged), handbooksCorrect: kn(x.handbooksCorrect),
  });
  await writeJson(PUBLIC_FILE, {
    round: 3, generatedAt: results.generatedAt, seed: picked.seed, handbooks: results.handbooks, models: results.models,
    spentUsd: Math.round(spentUsd * 100) / 100, alpha: ALPHA,
    keys: KEYS.map((key) => {
      const t = tables.find((x) => x.key === key && x.scope === "recess" && x.group === "all")!;
      return { key, byTheBook: sysRow(t.systems["by-the-book"]), plainAi: sysRow(t.systems["plain-ai"]),
        mcnemar: { handbooks: t.byTheBookVsPlain.handbooks, conflicts: t.byTheBookVsPlain.conflicts } };
    }),
    quotesOnPage: { byTheBook: kn(quotes["by-the-book"]), plainAi: kn(quotes["plain-ai"]) },
    worthALookItems: coverage.byTheBook.worthALookItems,
    disagreements: agreement.disagreements,
    plainUsdPerHandbook: coverage.plainAi.usdPerHandbook,
  });

  // Per-handbook detail (agreed key, recess scope) so every number can be traced.
  await writeJson(join(OUT, "details.json"), picked.docs.map((d) => {
    const items = itemsOf(d.docId, "agreed", "recess");
    return { docId: d.docId, state: d.state, stratum: d.stratum, title: d.title, url: d.url, keyA: keys.get(d.docId)!.keyA, keyB: keys.get(d.docId)!.keyB,
      agreedRecess: items, ...Object.fromEntries(SYSTEMS.map((s) => [s, flagsOf(s, d.docId).map((f) => ({ ...f, call: classifyFlag(f, items) }))])) };
  }));

  await writeFile(join(OUT, "disagreements.csv"), [
    "docId,state,title,url,page,quote,keyA,keyB,your_label",
    ...disagreements.map((x) => [x.d.docId, x.d.state, x.d.title, x.d.url, x.page ?? "", x.quote, x.keyA, x.keyB, ""].map(csv).join(",")),
  ].join("\n") + "\n", "utf8");

  const head = tables.find((t) => t.key === "agreed" && t.scope === "recess" && t.group === "all")!;
  const pct = (r: { k: number; n: number; low: number | null; high: number | null }) => r.n === 0 ? "n/a" : `${r.k}/${r.n} (${Math.round((r.low ?? 0) * 100)}–${Math.round((r.high ?? 0) * 100)}%)`;
  for (const s of SYSTEMS) {
    const x = head.systems[s];
    console.log(`${s.padEnd(30)} precision ${pct(x.precision)} · recall ${pct(x.recall)} · clean flagged ${pct(x.cleanFlagged)} · handbooks right ${pct(x.handbooksCorrect)} · quotes on page ${pct(quotes[s])}`);
  }
  console.log(`McNemar BtB vs plain: handbooks b=${head.byTheBookVsPlain.handbooks.b} c=${head.byTheBookVsPlain.handbooks.c} p=${head.byTheBookVsPlain.handbooks.p.toFixed(4)} · conflicts b=${head.byTheBookVsPlain.conflicts.b} c=${head.byTheBookVsPlain.conflicts.c} p=${head.byTheBookVsPlain.conflicts.p.toFixed(4)}`);
  console.log(`agreement ${JSON.stringify(agreement)} · coverage ${JSON.stringify(coverage)} · spent $${spentUsd.toFixed(4)}`);
}
