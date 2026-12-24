// /data release blocks (job 078b): one version everywhere, a change log that matches the docs file, and a States
// table that only calls a state "Live" when the site really publishes its handbooks.
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import DataPage from "@/app/(en)/data/page";
import { setLang } from "@/lib/ui/i18n";
import { loadManifest, RESEARCH_DIR } from "@/lib/ui/research";
import { buildStateStatus, loadStateStatus } from "@/lib/ui/state-status";
import { isStateLive } from "@/lib/ui/state-data";
import { CHANGELOG_FILE, DATA_CHANGELOG, changelogMarkdown } from "@/research/dataset/changelog";
import { DATASET_VERSION, RELEASE_DATE } from "@/research/dataset/rows";

const manifest = loadManifest();
const RENDER_TIMEOUT_MS = 180_000;
const html: Record<"en" | "es", string> = { en: "", es: "" };

// Render /data once per language; the page reads the whole release, which is slow on a busy machine.
beforeAll(() => {
  for (const lang of ["en", "es"] as const) {
    setLang(lang);
    html[lang] = renderToStaticMarkup(DataPage());
  }
  setLang("en");
}, RENDER_TIMEOUT_MS);

describe("dataset version", () => {
  it("lives in rows.ts and every release file reads it", () => {
    expect(manifest.version).toBe(DATASET_VERSION);
    expect(manifest.released).toBe(RELEASE_DATE);
    expect(readFileSync(path.join(RESEARCH_DIR, "CITATION.cff"), "utf8")).toContain(`version: ${DATASET_VERSION}`);
    expect(readFileSync(path.join(RESEARCH_DIR, "CODEBOOK.md"), "utf8")).toContain(`(version ${DATASET_VERSION})`);
  });

  it("/data shows the version line with the release date and a link to the citation", () => {
    expect(html.en).toContain(`Dataset version ${DATASET_VERSION} · released`);
    expect(html.en).toContain('href="#cite"');
    expect(html.en).toContain('id="cite"');
    expect(html.en).toContain(`version ${DATASET_VERSION} (released ${RELEASE_DATE})`);
  });
});

describe("change log", () => {
  it("is newest first, starts at the current version, and has dated, two-language entries", () => {
    expect(DATA_CHANGELOG[0].version).toBe(DATASET_VERSION);
    expect(DATA_CHANGELOG[0].date).toBe(RELEASE_DATE);
    const dates = DATA_CHANGELOG.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const e of DATA_CHANGELOG) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.es.length, e.version).toBe(e.en.length);
    }
  });

  it("docs/DATA-CHANGELOG.md and the release's CHANGELOG.md equal the generated text", () => {
    const md = changelogMarkdown();
    expect(readFileSync(path.join(process.cwd(), "docs", "DATA-CHANGELOG.md"), "utf8")).toBe(md);
    expect(readFileSync(path.join(RESEARCH_DIR, CHANGELOG_FILE), "utf8")).toBe(md);
    expect(manifest.extras.map((f) => f.file)).toContain(CHANGELOG_FILE);
  });

  it("/data and /es/data list every version", () => {
    for (const lang of ["en", "es"] as const) {
      for (const e of DATA_CHANGELOG) expect(html[lang], `${lang} ${e.version}`).toContain(`${e.version} <span`);
    }
  });
});

describe("States table", () => {
  const rows = loadStateStatus();

  it("calls a state Live only when the site publishes it, and every live state is listed", () => {
    // California is the home state (always live); every other state is live only when its published data exists.
    for (const r of rows) {
      if (r.state !== "CA") expect(r.status === "live", r.state).toBe(isStateLive(r.state as never));
    }
    expect(rows.filter((r) => r.status === "live").map((r) => r.state).sort()).toEqual(["CA", "IL", "MN", "OK"]);
  });

  it("matches the job's facts for the states not live", () => {
    const status = Object.fromEntries(rows.map((r) => [r.state, r.status]));
    expect(status).toMatchObject({
      CT: "failed_accuracy", TN: "too_few", ME: "too_few", NJ: "collecting", SC: "collecting",
      WV: "law_checked", HI: "law_checked", TX: "law_checked", NC: "blocked", RI: "not_tested", WA: "not_tested", DC: "not_tested",
    });
  });

  it("takes every law type from the 50-state list, and every row has a note in both languages and a source", () => {
    for (const r of rows) {
      expect(r.lawType, r.state).toMatch(/^(BAN|LIMIT|UNCLEAR|POLICY_ONLY|NONE)$/);
      expect(r.note && r.noteEs && r.source, r.state).toBeTruthy();
      expect(`${r.note} ${r.noteEs}`, r.state).not.toMatch(/illegal|violat|broke the law|ilegal|infring/i);
    }
    expect(rows.find((r) => r.state === "TX")?.lawType).toBe("LIMIT");
    expect(rows.find((r) => r.state === "NC")?.lawType).toBe("UNCLEAR");
  });

  it("rejects an unknown status", () => {
    expect(() => buildStateStatus("state,name,status,note,note_es,source\nXX,X,covered,n,n,s\n", "state,type\nXX,BAN\n")).toThrow(/unknown status/);
  });

  it("/data shows the table and the law list download with its codebook link", () => {
    for (const lang of ["en", "es"] as const) {
      expect(html[lang]).toContain('data-testid="state-status"');
      expect(html[lang]).toContain('data-testid="data-changelog"');
      expect(html[lang]).toContain("/data/files/recess-withholding-states.csv");
      expect(html[lang]).toContain("/data/codebook#table-recess-withholding-states-csv");
    }
    expect(html.en).toContain("Did not pass the accuracy test");
  });
});
