import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractListVendors, inspectPages, prioritizedLinks } from "../../../pipeline/soppa/search";

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");

describe("SOPPA page search", () => {
  it("finds a relevant page and extracts labeled vendors/products without script text", () => {
    const result = inspectPages([{ url: "https://district.example/privacy", html: fixture("privacy-page.html") }]);
    expect(result).toMatchObject({ found: true, pageUrl: "https://district.example/privacy", vendors: ["Sample Learning Tools", "Sample Reading App"] });
    expect(result.vendors).not.toContain("SecretTracker");
  });

  it("does not count a generic privacy page without operator or agreement context", () => {
    expect(inspectPages([{ url: "https://district.example/privacy", html: fixture("irrelevant-page.html") }]).found).toBe(false);
  });

  it("prioritizes relevant same-site links and excludes other sites", () => {
    const html = '<a href="/about">About</a><a href="/soppa">SOPPA operators</a><a href="https://other.example/soppa">Privacy list</a>';
    expect(prioritizedLinks(html, "https://district.example/", (host) => host === "district.example")).toEqual([
      "https://district.example/soppa", "https://district.example/about",
    ]);
  });

  it("parses product names from saved list-table HTML without company/contact columns", () => {
    expect(extractListVendors(fixture("vendor-list.html"))).toEqual(["Other Sample Product", "Sample App", "Sample Learning App"]);
  });

  it("does not treat an unrelated table as a product list", () => {
    expect(extractListVendors("<table><tr><th>School Hours</th></tr><tr><td>Office Hours</td></tr></table>")).toEqual([]);
  });

  it("parses first-party app directory tables with an app/website column", () => {
    expect(extractListVendors("<table><tr><th>ID</th><th>App/Website Name</th><th>Contract</th></tr><tr><td>1</td><td>Sample Classroom Tool</td><td>yes</td></tr></table>"))
      .toEqual(["Sample Classroom Tool"]);
  });

  it("parses each table independently without importing an unrelated table", () => {
    expect(extractListVendors('<table><tr><th>School Hours</th></tr><tr><td>Soup</td></tr></table><table><tr><th>Product Name</th><th>Contact</th></tr><tr><td>Sample Math</td><td>Office</td></tr></table><table><tr><th>Lunch Menu</th></tr><tr><td>Milk</td></tr></table>'))
      .toEqual(["Sample Math"]);
  });

  it("reads explicitly labeled text-layer PDF products and approved software bullets", () => {
    expect(extractListVendors("SOPPA operator agreement\nProduct: Sample PDF Tool")).toEqual(["Sample PDF Tool"]);
    expect(extractListVendors("<h2>Approved Software Applications</h2><ul><li>Sample Bullet App</li></ul>"))
      .toEqual(["Sample Bullet App"]);
  });
});
