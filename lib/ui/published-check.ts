// Is this link one of the published handbooks? Then the saved findings answer it: no AI, no daily limit.
import type { Doc, Finding, SchoolResult } from "@/lib/schema";
import { dataSource, loadAllResults, loadIndex, loadResult, publicRoot } from "@/lib/ui/data";
import { checkUrl } from "@/lib/ui/check";

function normalizedUrl(raw: string): string | null {
  const checked = checkUrl(raw);
  if (!checked) return null;
  const url = new URL(checked);
  url.hash = "";
  return url.toString();
}

function normalizedSourceUrl(raw: string): string | null {
  const checked = normalizedUrl(raw);
  if (!checked) return null;
  const url = new URL(checked);
  url.search = "";
  return url.toString();
}

/** Handbook link → the schools it was published for. Built once per set of data: reading every results file takes long. */
let linkIndex: { version: string; schools: Map<string, string[]> } | null = null;

function schoolsByLink(): Map<string, string[]> {
  const version = `${publicRoot()}|${loadIndex()?.generatedAt ?? "none"}`;
  if (linkIndex?.version === version) return linkIndex.schools;
  const schools = new Map<string, string[]>();
  for (const result of loadAllResults()) {
    for (const link of new Set(result.docs.map((doc) => normalizedUrl(doc.url)))) {
      if (link) schools.set(link, [...(schools.get(link) ?? []), result.cds]);
    }
  }
  linkIndex = { version, schools };
  return schools;
}

export function publishedCheck(rawUrl: string): { doc: Doc; findings: Finding[] } | null {
  if (dataSource() !== "live") return null;
  const wantedUrl = normalizedUrl(rawUrl);
  if (!wantedUrl) return null;

  const results = (schoolsByLink().get(wantedUrl) ?? [])
    .map((cds) => loadResult(cds))
    .filter((result): result is SchoolResult => result !== null);
  const matches = results.flatMap((result) =>
    result.docs
      .filter((doc) => normalizedUrl(doc.url) === wantedUrl)
      .map((doc) => ({ result, doc })),
  );
  if (matches.length === 0) return null;

  // The same district file can appear in many school results. Use its newest published document version.
  const doc = matches
    .map(({ doc }) => doc)
    .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt) || a.id.localeCompare(b.id))[0];
  const findings = new Map<string, Finding>();
  for (const { result, doc: match } of matches) {
    if (match.id !== doc.id) continue;
    const sourceUrl = normalizedSourceUrl(match.url);
    for (const finding of result.findings) {
      if (
        finding.docId !== doc.id ||
        finding.status === "hidden" ||
        normalizedSourceUrl(finding.sourceUrl) !== sourceUrl
      ) continue;
      const key = `${finding.ruleId}:${finding.page}:${finding.quote}`;
      const previous = findings.get(key);
      if (
        !previous ||
        (previous.status !== "open" && finding.status === "open") ||
        (previous.status === finding.status && previous.level !== "clear" && finding.level === "clear")
      ) {
        findings.set(key, finding);
      }
    }
  }
  return { doc, findings: [...findings.values()] };
}
