import { describe, expect, it } from "vitest";
import { mnCrawlSiteKey, sameMnSite } from "@/pipeline/states/mn/crawl";

describe("Minnesota crawler site boundaries", () => {
  it("keeps a district and its subdomains in the same polite request lane", () => {
    expect(mnCrawlSiteKey("www.isd300.k12.mn.us")).toBe("isd300.k12.mn.us");
    expect(mnCrawlSiteKey("school.isd300.k12.mn.us")).toBe("isd300.k12.mn.us");
  });

  it("separates unrelated Minnesota districts while retaining standard site keys elsewhere", () => {
    expect(mnCrawlSiteKey("isd300.k12.mn.us")).not.toBe(mnCrawlSiteKey("isd191.k12.mn.us"));
    expect(mnCrawlSiteKey("www.roseschool.mn.us")).toBe("roseschool.mn.us");
    expect(mnCrawlSiteKey("www.example.org")).toBe("example.org");
  });

  it("does not follow a link from one district into another district domain", () => {
    expect(sameMnSite(new URL("https://isd300.k12.mn.us/"), new URL("https://school.isd300.k12.mn.us/"))).toBe(true);
    expect(sameMnSite(new URL("https://isd300.k12.mn.us/"), new URL("https://isd191.k12.mn.us/"))).toBe(false);
  });
});
