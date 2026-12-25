import fs from "node:fs";
import path from "node:path";
import { handbookFamilyKey, handbookYearRank } from "@/engine/handbook";

export type Mismatch = { file: string; line: number; metric: string; expected: number; found: number; text: string };
type Check = { label: string; expected: number; pattern: RegExp; fatal: boolean };
type IndexData = { counts: { schools: number; handbooksRead: number; handbooksWithConflict: number; handbooksFixed: number } };
type ResultData = {
  cds: string;
  docs?: Array<{ id: string; title: string; url: string; schoolYear: string | null; textStatus: string; scope: "school" | "district"; districtCds: string; cds: string | null }>;
  findings?: Array<{ level: string; ruleId: string; docId: string }>;
};
type DeadlawData = { totals: Array<{ citationId: string; handbooks: number; handbooksScanned: number; handbooksPrintingRule: number; schools: number }> };
type PracticeData = { statewide: Array<{ year: string; defianceOnlySuspensions: number }> };
type BaselineData = { handbooks: { n: number; rows: Array<{ system: string; foundKnown: number; quoteOnPage: number; flagsOnClean: number; ofClean: number }> } };
const read = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;
const number = String.raw`(\d[\d,]*)`;
const ANY = String.raw`\d[\d,]*`;

export function buildChecks(root = process.cwd()): Check[] {
  const data = (p: string) => read(path.join(root, p));
  const ca = data("public-data/live/index.json") as IndexData;
  const il = data("public-data/live/states/il/index.json") as IndexData;
  const mn = data("public-data/live/states/mn/index.json") as IndexData;
  const ok = data("public-data/live/states/ok/index.json") as IndexData;
  const dead = data("public-data/live/deadlaw.json") as DeadlawData;
  const practice = data("public-data/live/practice/defiance.json") as PracticeData;
  const baseline = data("public-data/live/baseline.json") as BaselineData;
  const currentFamilyByDocId = (dir: string) => {
    const resultDir = path.join(root, dir);
    const files = fs.readdirSync(resultDir).filter((x) => x.endsWith(".json"));
    const docs = new Map<string, NonNullable<ResultData["docs"]>[number]>();
    const schoolsByDoc = new Map<string, Map<string, Set<string>>>();
    for (const file of files) {
      const result = read<ResultData>(path.join(resultDir, file));
      for (const doc of result.docs ?? []) {
        if (doc.textStatus !== "ok") continue;
        docs.set(doc.id, doc);
        const ownerKey = `${doc.scope}:${doc.districtCds}`;
        const owners = schoolsByDoc.get(doc.id) ?? new Map<string, Set<string>>();
        owners.set(ownerKey, new Set([...(owners.get(ownerKey) ?? []), result.cds]));
        schoolsByDoc.set(doc.id, owners);
      }
    }
    const familyById = new Map<string, string>();
    const latestByFamily = new Map<string, number>();
    for (const [id, doc] of docs) {
      const owner = [...(schoolsByDoc.get(id) ?? new Map())]
        .map(([scope, schools]) => `${scope}:${[...schools].sort().join(",")}`).sort().join("+");
      const family = handbookFamilyKey(doc.title, doc.url, owner || `${doc.scope}:${doc.districtCds}:${doc.cds ?? ""}`);
      familyById.set(id, family);
      latestByFamily.set(family, Math.max(latestByFamily.get(family) ?? -1, handbookYearRank(doc.schoolYear, doc.title, doc.url)));
    }
    return new Map([...familyById].filter(([id, family]) => {
      const doc = docs.get(id)!;
      return handbookYearRank(doc.schoolYear, doc.title, doc.url) === latestByFamily.get(family);
    }));
  };
  const ruleFamilies = (dir: string, rule: string) => {
    const resultDir = path.join(root, dir);
    const familyById = currentFamilyByDocId(dir);
    const found = new Set<string>();
    for (const file of fs.readdirSync(resultDir).filter((x) => x.endsWith(".json"))) {
      for (const row of (read<ResultData>(path.join(resultDir, file)).findings ?? [])) {
        const family = familyById.get(row.docId);
        if (row.level === "clear" && row.ruleId === rule && family) found.add(family);
      }
    }
    return found;
  };
  const caR = ruleFamilies("public-data/live/results", "recess-punishment");
  const caD = ruleFamilies("public-data/live/results", "defiance-suspension");
  const ilR = ruleFamilies("public-data/live/states/il/results", "il-recess");
  const overlap = [...caD].filter((family) => caR.has(family)).length;
  const totalRead = ca.counts.handbooksRead + il.counts.handbooksRead + mn.counts.handbooksRead + ok.counts.handbooksRead;
  const totalAppear = ca.counts.handbooksWithConflict + il.counts.handbooksWithConflict + mn.counts.handbooksWithConflict + ok.counts.handbooksWithConflict;
  const benchmarkClear = ca.counts.handbooksWithConflict + il.counts.handbooksWithConflict;
  const totalFixed = ca.counts.handbooksFixed + il.counts.handbooksFixed + mn.counts.handbooksFixed + ok.counts.handbooksFixed;
  const dCA = dead.totals.find((x) => x.citationId === "ca-edc-44807-5");
  const dIL = dead.totals.find((x) => x.citationId === "il-105-5-27-6-3");
  if (!dCA || !dIL) throw new Error("Expected California and Illinois rows in deadlaw.json");
  const state = Object.fromEntries(practice.statewide.map((x) => [x.year, x.defianceOnlySuspensions]));
  const b = baseline.handbooks.rows;
  const bBtB = b.find((x) => x.system === "by-the-book");
  const bPlain = b.find((x) => x.system === "plain-ai");
  const bLaw = b.find((x) => x.system === "plain-ai-with-law");
  if (!bBtB || !bPlain || !bLaw) throw new Error("Expected all three whole-handbook baseline systems");
  const { pairs } = data("lib/ui/same-handbook-pairs.json") as { pairs: Array<{ state: string; repeat: string }> };
  const different = totalAppear - new Set(pairs.map((p) => `${p.state}:${p.repeat}`)).size;
  const c = (label: string, expected: number, expr: string, fatal = true): Check => ({ label, expected, pattern: new RegExp(expr, "i"), fatal });
  return [
    c("California schools", ca.counts.schools, `${number}\\s+California schools|California lists? ${number}\\s+schools|\\|\\s*California\\s*\\|\\s*${number}`),
    c("California handbooks read", ca.counts.handbooksRead, `${number}\\s+California handbooks read|California lists?[^.!?\\n]{0,50}?${number}\\s+handbooks read|\\|\\s*California\\s*\\|[^|]*\\|\\s*${number}|${number}\\s+California (?:school )?documents|\\bCalifornia:? text (?:pulled )?from ${number}\\s+documents|California documents I pulled text from \\|\\s*${number}`),
    c("California clear handbooks", ca.counts.handbooksWithConflict, `${number}\\s+(?:unique )?California handbooks with (?:a )?clear|California[^.!?\\n]{0,50}?${number}\\s+(?:unique )?handbooks with (?:a )?clear|\\|\\s*California\\s*\\|(?:[^|]*\\|){4}\\s*${number}|\\bCalifornia:? text (?:pulled )?from \\d[\\d,]*\\s+documents, ${number} with a clear`),
    c("Illinois schools", il.counts.schools, `${number}\\s+Illinois schools|Illinois lists? ${number}\\s+schools|\\|\\s*Illinois\\s*\\|\\s*${number}`),
    c("Illinois handbooks read", il.counts.handbooksRead, `${number}\\s+Illinois handbooks read|Illinois lists?[^.!?\\n]{0,50}?${number}\\s+handbooks read|\\|\\s*Illinois\\s*\\|[^|]*\\|\\s*${number}|${number}\\s+Illinois (?:school )?documents|\\bIllinois:? text (?:pulled )?from ${number}\\s+documents|Illinois documents I pulled text from \\|\\s*${number}`),
    c("Illinois clear handbooks", il.counts.handbooksWithConflict, `${number}\\s+(?:unique )?Illinois handbooks with (?:a )?clear|Illinois[^.!?\\n]{0,50}?${number}\\s+(?:unique )?handbooks with (?:a )?clear|\\|\\s*Illinois\\s*\\|(?:[^|]*\\|){4}\\s*${number}|\\bIllinois:? text (?:pulled )?from \\d[\\d,]*\\s+documents, ${number} with a clear`),
    c("Minnesota schools", mn.counts.schools, `${number}\\s+Minnesota schools|Minnesota lists? ${number}\\s+schools|\\|\\s*Minnesota\\s*\\|\\s*${number}`),
    c("Minnesota handbooks read", mn.counts.handbooksRead, `${number}\\s+Minnesota handbooks read|Minnesota[^.!?\\n]{0,50}?${number}\\s+handbooks read|\\|\\s*Minnesota\\s*\\|[^|]*\\|\\s*${number}|${number}\\s+Minnesota (?:school )?documents|\\bMinnesota:? text (?:pulled )?from ${number}\\s+documents|Minnesota documents I pulled text from \\|\\s*${number}`),
    c("Minnesota findings", mn.counts.handbooksWithConflict, `Minnesota has ${number}[^.!?\\n]{0,30}findings|\\|\\s*Minnesota\\s*\\|(?:[^|]*\\|){2}\\s*${number}|\\bMinnesota:? text (?:pulled )?from \\d[\\d,]*\\s+documents, ${number} with a clear`),
    c("Oklahoma schools", ok.counts.schools, `${number}\\s+Oklahoma schools|Oklahoma lists? ${number}\\s+schools|\\|\\s*Oklahoma\\s*\\|\\s*${number}`),
    c("Oklahoma handbooks read", ok.counts.handbooksRead, `${number}\\s+Oklahoma handbooks read|Oklahoma[^.!?\\n]{0,50}?${number}\\s+handbooks read|\\|\\s*Oklahoma\\s*\\|[^|]*\\|\\s*${number}|${number}\\s+Oklahoma (?:school )?documents|\\bOklahoma:? text (?:pulled )?from ${number}\\s+documents|Oklahoma documents I pulled text from \\|\\s*${number}`),
    c("Oklahoma findings", ok.counts.handbooksWithConflict, `Oklahoma has ${number}[^.!?\\n]{0,30}findings|\\|\\s*Oklahoma\\s*\\|(?:[^|]*\\|){2}\\s*${number}|\\bOklahoma:? text (?:pulled )?from \\d[\\d,]*\\s+documents, ${number} with a clear`),
    c("combined handbooks read", totalRead, `${number}\\s+handbooks read across four states|${number}\\s+(?:combined|total|both states)(?: handbooks)? read|(?:combined|together|both states|state snapshots).{0,60}?${number}\\s+handbooks read|\\b${number}\\s+handbooks read.{0,35}(?:combined|together)|(?<!California: |Illinois: |Minnesota: |Oklahoma: )text(?:\\*\\*)? (?:pulled )?from ${number}\\s+(?:school )?documents|Documents I pulled text from \\|(?:[^|]*\\|){4}\\s*${number}`),
    c("combined findings that appear to conflict", totalAppear, `${number}\\s+findings? (?:that )?appear to conflict|(?:combined|together|state snapshots).{0,60}?${number}\\s+findings? (?:that )?appear to conflict`),
    c("clear-finding row, California", ca.counts.handbooksWithConflict, `Documents with a clear finding \\|(?:[^|]*\\|){0}\\s*${number}`),
    c("clear-finding row, Illinois", il.counts.handbooksWithConflict, `Documents with a clear finding \\|(?:[^|]*\\|){1}\\s*${number}`),
    c("clear-finding row, Minnesota", mn.counts.handbooksWithConflict, `Documents with a clear finding \\|(?:[^|]*\\|){2}\\s*${number}`),
    c("clear-finding row, Oklahoma", ok.counts.handbooksWithConflict, `Documents with a clear finding \\|(?:[^|]*\\|){3}\\s*${number}`),
    c("clear-finding row, all four states", totalAppear, `Documents with a clear finding \\|(?:[^|]*\\|){4}\\s*${number}`),
    c("documents with a clear finding, four states", totalAppear, `${number}\\s+of (?:those|the ${ANY}) (?:school )?documents|\\b${number}\\s+school documents print|(?<!California |Illinois |Minnesota |Oklahoma )documents\\. ${number} print`),
    c("different handbooks behind the clear findings", different, `${number}\\s+different handbooks`),
    c("benchmark-supported clear handbooks", benchmarkClear, `${number}\\s+(?:California and Illinois results|benchmark.supported clear handbook families)|${number}\\s+California and Illinois handbook families have passed`),
    c("combined handbooks with a clear match", benchmarkClear, `${number}\\s+(?:combined|total|both states)(?: handbooks)? with clear|(?:combined|together|both states).{0,50}?${number}\\s+(?:unique )?handbooks with (?:a )?clear|\\b${number}\\s+(?:unique )?handbooks with a clear match`),
    c("combined handbooks marked fixed", totalFixed, `${number}\\s+marked fixed`),
    c("California recess clear handbooks", caR.size, `${number}\\s+California recess handbooks|California recess handbooks[^.!?\\n]{0,8}${number}`),
    c("California defiance clear handbooks", caD.size, `${number}\\s+California defiance handbooks|California defiance handbooks[^.!?\\n]{0,8}${number}`),
    c("Illinois recess clear handbooks", ilR.size, `${number}\\s+Illinois recess handbooks|Illinois recess handbooks[^.!?\\n]{0,8}${number}`),
    c("California overlap", overlap, `${number}\\s+(?:California )?handbooks? (?:appear in both|overlap)|(?:overlap|both California laws?).{0,30}?${number}\\s+handbooks?`),
    c("CA repealed-law findings", dCA.handbooks, `${number}\\s+(?:of \\d[\\d,]* )?handbooks?.{0,40}(?:44807\\.5|repealed law)|(?:44807\\.5|repealed law).{0,40}?${number}\\s+handbooks?`),
    c("CA repealed-law scan size", dCA.handbooksScanned, `${number}\\s+(?:California )?handbooks? scanned|of\\s+${number}\\s+scanned handbooks`),
    c("CA handbooks printing the repealed rule", dCA.handbooksPrintingRule, `${number}\\s+(?:of \\d[\\d,]* )?handbooks?.{0,45}(?:state|print).{0,25}(?:old|former) rule`),
    c("CA repealed-rule schools", dCA.schools, `${number}\\s+schools?.{0,70}(?:44807\\.5|repealed law)|(?:44807\\.5|repealed law)[^.\\n]{0,100}?${number}\\s+schools?`),
    c("IL old-citation findings", dIL.handbooks, `${number}\\s+of \\d[\\d,]* Illinois handbooks? (?:have|contain|cite|print|with).{0,60}(?:27-6\\.3|old citation|renumbered)`),
    c("2025–26 statewide defiance-only suspensions", state["2025-26"], `${number}\\s+(?:defiance.only suspensions|suspensions).{0,40}2025.{0,4}26|2025.{0,4}26.{0,40}?${number}\\s+defiance.only suspensions`),
    c("2021–22 statewide defiance-only suspensions", state["2021-22"], `${number}\\s+(?:defiance.only suspensions|suspensions).{0,40}2021.{0,4}22|2021.{0,4}22.{0,40}?${number}\\s+defiance.only suspensions`),
    c("baseline sample size", baseline.handbooks.n, `${number}[- ]handbook (?:test|comparison)|(?:test|comparison) of ${number} whole handbooks`),
    c("By the Book baseline known cases", bBtB.foundKnown, `${number}\\s+of \\d[\\d,]* (?:known handbooks|known cases).{0,25}By the Book|By the Book.{0,50}?${number}\\s+of \\d[\\d,]* (?:known handbooks|known cases)`),
    c("plain AI baseline known cases", bPlain.foundKnown, `plain AI without (?:the )?law[^.!?\\n]{0,65}?${number}\\s*(?:/|of)\\s*\\d+`),
    c("plain AI with law baseline known cases", bLaw.foundKnown, `plain AI (?:given|with) (?:the exact )?(?:law|law text)[^.!?\\n]{0,65}?(?:found|found the known sentence)[^.!?\\n]{0,20}?${number}\\s*(?:/|of)\\s*\\d+`),
    c("By the Book baseline known cases", bBtB.foundKnown, `By the Book[^.!?\\n]{0,60}?found(?: the known sentence)?[^.!?\\n]{0,25}?${number}\\s*(?:/|of)\\s*\\d+`),
    c("By the Book baseline on-page quotes", bBtB.quoteOnPage, `By the Book[^.!?\\n]{0,60}?${number}\\s*(?:/|of)\\s*\\d+[^.!?\\n]{0,30}(?:quote|page|on.page)`),
    c("plain AI baseline on-page quotes", bLaw.quoteOnPage, `plain AI (?:with|given) (?:the )?law[^.!?\\n]{0,80}?${number}\\s*(?:/|of)\\s*\\d+[^.!?\\n]{0,30}(?:quote|page|on.page)`),
    c("plain AI clean-handbook flags", bLaw.flagsOnClean, `${number}\\s*\\/\\s*10\\s+clean handbooks?`),
  ];
}

export function scanText(text: string, file: string, checks: Check[]): Mismatch[] {
  const mismatches: Mismatch[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const check of checks) {
      check.pattern.lastIndex = 0;
      const match = check.pattern.exec(line);
      if (!match) continue;
      const raw = match.slice(1).find((x) => x !== undefined);
      if (!raw) continue;
      const found = Number(raw.replaceAll(",", ""));
      if (found !== check.expected) mismatches.push({ file, line: i + 1, metric: check.label, expected: check.expected, found, text: line.trim() });
    }
  });
  return mismatches;
}

function run() {
  const root = process.cwd();
  const checks = buildChecks(root);
  const documents = ["README.md", ...fs.readdirSync(path.join(root, "docs")).filter((f) => /^DEVPOST.*\.md$/.test(f)).map((f) => `docs/${f}`), "docs/FRONTIER-UPLOAD-PACKET.md", "docs/frontier-paste.txt", "docs/genhacks-paste.txt"];
  const ui = ["messages/en.json", "messages/es.json"];
  const scan = (files: string[]) => files.flatMap((f) => scanText(fs.readFileSync(path.join(root, f), "utf8"), f, checks));
  const failures = scan(documents);
  const uiFindings = scan(ui);
  const report = (heading: string, rows: Mismatch[]) => {
    console.log(`${heading}: ${rows.length} mismatch(es)`);
    for (const x of rows) console.log(`  ${x.file}:${x.line} ${x.metric}: found ${x.found}, expected ${x.expected} | ${x.text}`);
  };
  report("README and Devpost", failures);
  report("English/Spanish messages (report only)", uiFindings);
  if (failures.length) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) run();
