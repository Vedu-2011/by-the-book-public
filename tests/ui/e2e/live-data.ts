import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

type Finding = {
  level: "clear" | "possible";
  status: string;
  sourceUrl: string;
  docId: string;
  ruleId: string;
  quote: string;
  page: number;
  schoolYear: string | null;
};
type Doc = {
  id: string;
  kind: string;
  pages: number;
  fetchedAt: string;
  scope: "school" | "district";
};
type Result = { cds: string; state: string; findings: Finding[]; docs: Doc[] };
type School = { cds: string; name: string; districtCds: string; district: string; city: string };
type Rule = { id: string; title: string; status: "on" | "draft"; jurisdiction: string; law: { cite: string; url: string; textFile: string } };

const live = path.join(process.cwd(), "public-data", "live");
const schools = JSON.parse(readFileSync(path.join(live, "schools.json"), "utf8")) as School[];
const resultsDir = path.join(live, "results");
const results = readdirSync(resultsDir)
  .filter((file) => /^\d{14}\.json$/.test(file))
  .sort()
  .map((file) => JSON.parse(readFileSync(path.join(resultsDir, file), "utf8")) as Result);
const schoolByCds = new Map(schools.map((school) => [school.cds, school]));

function hasPublicFinding(result: Result, level: Finding["level"]): boolean {
  return result.findings.some(
    (finding) =>
      finding.status === "open" &&
      finding.level === level &&
      /^https?:\/\//i.test(finding.sourceUrl) &&
      result.docs.some((doc) => doc.id === finding.docId),
  );
}

function requireSchool(result: Result): School {
  const school = schoolByCds.get(result.cds);
  if (!school) throw new Error(`Live result has no matching school: ${result.cds}`);
  return school;
}

function findSchoolResult(predicate: (result: Result) => boolean, description: string): Result {
  const result = results.find(predicate);
  if (!result) throw new Error(`No live-data example found for ${description}`);
  return result;
}

const clearResult = findSchoolResult(
  (result) => hasPublicFinding(result, "clear"),
  "a clear finding",
);
const possibleResult = findSchoolResult(
  (result) =>
    hasPublicFinding(result, "possible") &&
    !result.findings.some((finding) => finding.status === "open" && finding.level === "clear"),
  "a possible-only finding",
);
const noHandbookResult = findSchoolResult((result) => result.state === "no_handbook", "a school without a handbook");
const noneFoundResult = findSchoolResult((result) => result.state === "none_found", "a school with no finding");
const districtResult = findSchoolResult(
  (result) =>
    result.findings.some(
      (finding) =>
        finding.status === "open" &&
        finding.level === "clear" &&
        /^https?:\/\//i.test(finding.sourceUrl) &&
        result.docs.some((doc) => doc.id === finding.docId && doc.scope === "district"),
    ),
  "a district handbook finding",
);

export const liveCases = {
  clear: { school: requireSchool(clearResult), result: clearResult },
  possible: { school: requireSchool(possibleResult), result: possibleResult },
  noHandbook: { school: requireSchool(noHandbookResult), result: noHandbookResult },
  noneFound: { school: requireSchool(noneFoundResult), result: noneFoundResult },
  district: {
    school: requireSchool(districtResult),
    result: districtResult,
    code: districtResult.cds.slice(0, 7),
  },
};

export const liveIndex = JSON.parse(readFileSync(path.join(live, "index.json"), "utf8")) as {
  counts: { schools: number; handbooksRead: number; handbooksWithConflict: number; handbooksFixed: number };
};
export const liveCountyCount = (JSON.parse(readFileSync(path.join(live, "coverage.json"), "utf8")) as { counties: unknown[] }).counties.length;

export function ruleFor(id: string): Rule {
  return JSON.parse(readFileSync(path.join(process.cwd(), "engine", "cards", `${id}.json`), "utf8")) as Rule;
}

export function formatDate(iso: string): string {
  const bareDay = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: bareDay ? "UTC" : "America/Los_Angeles",
  }).format(new Date(iso));
}
