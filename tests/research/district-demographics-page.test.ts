// /data lists the district demographics add-on (job 087): one download row, its route, and an unreleased change-log line.
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import DataPage from "@/app/(en)/data/page";
import { GET } from "@/app/(en)/data/district-demographics.csv/route";
import { setLang } from "@/lib/ui/i18n";
import { districtDemographicsRows } from "@/lib/ui/district-demographics";

const RENDER_TIMEOUT_MS = 180_000;
const html: Record<"en" | "es", string> = { en: "", es: "" };

beforeAll(() => {
  for (const lang of ["en", "es"] as const) {
    setLang(lang);
    html[lang] = renderToStaticMarkup(DataPage());
  }
  setLang("en");
}, RENDER_TIMEOUT_MS);

describe("district demographics on /data", () => {
  const n = districtDemographicsRows().toLocaleString("en-US");

  it("has a download row and an unreleased change-log line in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      expect(html[lang]).toContain('href="/data/district-demographics.csv"');
      expect(html[lang]).toContain('data-testid="data-changelog-unreleased"');
    }
    expect(html.en).toContain("District size and locale (CSV)");
    expect(html.en).toContain(`${n} school districts in our data`);
    expect(html.en).toContain("Next version (not released yet)");
    const es = JSON.parse(readFileSync(path.join(process.cwd(), "messages/es.json"), "utf8")) as { data: Record<string, string> };
    expect(es.data.unreleasedTitle).toBe("Próxima versión (aún no publicada)");
    expect(es.data.districtsBody).toContain("{n}");
  });

  it("serves the CSV as a download", async () => {
    const res = GET();
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toContain("by-the-book-district-demographics.csv");
    expect((await res.text()).startsWith("leaid,st_leaid,state,")).toBe(true);
  });
});
