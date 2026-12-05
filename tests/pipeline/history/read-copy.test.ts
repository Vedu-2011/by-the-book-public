import { describe, expect, it } from "vitest";
import { kindOf, pdfStart } from "@/scripts/archive/read-copy";

describe("saved-copy file kind", () => {
  it("finds a PDF that starts with a few spaces (seen in an Archive copy of a school handbook)", () => {
    const body = Buffer.from("   %PDF-1.7\n1 0 obj");
    expect(pdfStart(body)).toBe(3);
    expect(kindOf(body, "application/pdf")).toBe("pdf");
  });
  it("a web page is still a web page", () => {
    expect(pdfStart(Buffer.from("<!doctype html><html>"))).toBe(-1);
    expect(kindOf(Buffer.from("<!doctype html><html>"), "text/html")).toBe("html");
  });
});
