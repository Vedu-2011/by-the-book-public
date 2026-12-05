import { describe, expect, it } from "vitest";
import { parseWvDirectory } from "@/pipeline/states/wv/parse";

describe("WVDE directory import", () => {
  it("keeps public school identity, grade span and URL but drops contact fields", () => {
    const source = [
      '"district_id", "location_id", "type","county","name","address","city","zip","zip4","phone","fax","url","grades"',
      '"2","1","BOE","Barbour","Barbour County Schools","45 School St","Philippi","26416","1600","304-555-0130","304-555-0131","https://district.example/","Administrative Office"',
      '"2","201","ELEM","Barbour","Belington Elementary","471 Morgantown Pike","Belington","26250","7711","304-555-0140","304-555-0141","https://school.example/","PK-5"',
      '"2","802","K","Barbour","Private Academy","1 Main St","Philippi","26416","0000","304-111-2222","","https://private.example/",""',
    ].join("\n");
    const out = parseWvDirectory(source);
    expect(out.districts).toHaveLength(1);
    expect(out.schools).toHaveLength(1);
    expect(out.schools[0]).toMatchObject({ cds: "WV-2-201", state: "WV", gradeLow: "PK", gradeHigh: "5", website: "https://school.example/" });
    expect(out.schools[0]).not.toHaveProperty("address");
    expect(out.schools[0]).not.toHaveProperty("phone");
    const saved = JSON.stringify(out);
    expect(saved).not.toContain("45 School St");
    expect(saved).not.toContain("304-555-0130");
    expect(saved).not.toContain("304-555-0140");
  });
  it("fails closed when the directory headers change", () => {
    expect(() => parseWvDirectory('district_id,location_id\n1,1')).toThrow(/missing columns/);
  });
});
