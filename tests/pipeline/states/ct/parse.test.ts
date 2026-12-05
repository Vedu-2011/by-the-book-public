import { describe, expect, it } from "vitest";
import { parseCsv, parseCtDirectory } from "@/pipeline/states/ct/parse";

const header = "SCHOOL_YEAR,FIPST,STATENAME,ST,SCH_NAME,LEA_NAME,STATE_AGENCY_NO,UNION,ST_LEAID,LEAID,ST_SCHID,NCESSCH,SCHID,MSTREET1,MSTREET2,MSTREET3,MCITY,MSTATE,MZIP,MZIP4,LSTREET1,LSTREET2,LSTREET3,LCITY,LSTATE,LZIP,LZIP4,PHONE,WEBSITE,SY_STATUS,SY_STATUS_TEXT,UPDATED_STATUS,UPDATED_STATUS_TEXT,EFFECTIVE_DATE,SCH_TYPE_TEXT,SCH_TYPE,RECON_STATUS,OUT_OF_STATE_FLAG,CHARTER_TEXT,CHARTAUTH1,CHARTAUTHN1,CHARTAUTH2,CHARTAUTHN2,NOGRADES,G_PK_OFFERED,G_KG_OFFERED,G_1_OFFERED,G_2_OFFERED,G_3_OFFERED,G_4_OFFERED,G_5_OFFERED,G_6_OFFERED,G_7_OFFERED,G_8_OFFERED,G_9_OFFERED,G_10_OFFERED,G_11_OFFERED,G_12_OFFERED,G_13_OFFERED,G_UG_OFFERED,G_AE_OFFERED,GSLO,GSHI,LEVEL,IGOFFERED";
function row({ name = "Example Elementary", type = "1", status = "1", low = "KG", high = "05", level = "Elementary", website = "https://school.example.edu", charter = "No", ncessch = "090010001001" } = {}) {
  const values: Record<string, string> = {
    SCHOOL_YEAR: "2024-2025", FIPST: "09", STATENAME: "CONNECTICUT", ST: "CT", SCH_NAME: name,
    LEA_NAME: "Example District", STATE_AGENCY_NO: "09", UNION: "", ST_LEAID: "CT-000", LEAID: "0900010",
    ST_SCHID: "CT-000-001", NCESSCH: ncessch, SCHID: "0001", MSTREET1: "", MSTREET2: "", MSTREET3: "",
    MCITY: "Hartford", MSTATE: "CT", MZIP: "06103", MZIP4: "", LSTREET1: "", LSTREET2: "", LSTREET3: "",
    LCITY: "Hartford", LSTATE: "CT", LZIP: "06103", LZIP4: "", PHONE: "", WEBSITE: website,
    SY_STATUS: status, SY_STATUS_TEXT: "Open", UPDATED_STATUS: status, UPDATED_STATUS_TEXT: "Open", EFFECTIVE_DATE: "07/29/2025",
    SCH_TYPE_TEXT: "Regular School", SCH_TYPE: type, RECON_STATUS: "No", OUT_OF_STATE_FLAG: "No", CHARTER_TEXT: charter,
    CHARTAUTH1: "", CHARTAUTHN1: "", CHARTAUTH2: "", CHARTAUTHN2: "", NOGRADES: "No",
    ...Object.fromEntries(["PK", "KG", ...Array.from({ length: 13 }, (_, i) => String(i + 1))].map((grade) => [`G_${grade === "KG" ? "KG" : grade}_OFFERED`, "No"])),
    G_KG_OFFERED: "Yes", G_1_OFFERED: "Yes", GSLO: low, GSHI: high, LEVEL: level, IGOFFERED: "As reported",
  };
  return header.split(",").map((key) => values[key] ?? "").join(",");
}

describe("Connecticut NCES directory import", () => {
  it("parses quoted CSV fields with commas and line breaks", () => {
    expect(parseCsv('A,B\n"A, Inc.","line 1\nline 2"\n')).toEqual([["A", "B"], ["A, Inc.", "line 1\nline 2"]]);
  });

  it("keeps open public elementary schools with K–5 grades, including charters", () => {
    const result = parseCtDirectory([header, row(), row({ name: "Middle", low: "06", high: "08", level: "Middle", ncessch: "090010001002" }), row({ name: "Closed", status: "2", ncessch: "090010001003" }), row({ name: "Charter", charter: "Yes", ncessch: "090010001004" })].join("\n"));
    expect(result.schools).toHaveLength(2);
    expect(result.schools[0]).toMatchObject({ cds: "090010001001", districtCds: "0900010", county: "Fairfield", gradeLow: "K", gradeHigh: "5", website: "https://school.example.edu/", state: "CT", charter: false });
    expect(result.schools[1]).toMatchObject({ cds: "090010001004", charter: true });
    expect(result.districts).toEqual([{ cds: "0900010", name: "Example District", county: "Fairfield", website: null }]);
  });

  it("drops unsafe school URLs", () => {
    const result = parseCtDirectory([header, row({ website: "javascript:alert(1)" })].join("\n"));
    expect(result.districts[0].website).toBeNull();
  });
});
