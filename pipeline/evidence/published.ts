export type FindingForEvidence = {
  id: string;
  cds: string;
  docId: string;
  ruleId: string;
  level: string;
  quote: string;
  page: number;
  sourceUrl: string;
  lastSeen?: string;
  formerIds?: string[];
};

/** Keep only findings that appear in a published school result and belong to a currently published law card. */
export function currentPublishedFindings(
  results: readonly { findings: readonly FindingForEvidence[] }[],
  onRuleIds: ReadonlySet<string>,
): FindingForEvidence[] {
  const unique = new Map<string, FindingForEvidence>();
  for (const finding of results.flatMap((result) => result.findings)) {
    if (!onRuleIds.has(finding.ruleId)) continue;
    if (finding.level !== "clear" && finding.level !== "possible") continue;
    unique.set(finding.id, finding);
  }
  return [...unique.values()];
}
