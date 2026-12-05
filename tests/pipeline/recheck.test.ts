import { describe, expect, it } from "vitest";
import { downloadStatus, quoteStatus } from "@/pipeline/recheck/status";

describe("nightly re-check statuses", () => {
  it("uses the requested words for quote and file outcomes", () => {
    expect(quoteStatus("Students may lose recess for repeated disruptions.", "Students may lose recess for repeated disruptions.")).toBe("still there");
    expect(quoteStatus("The updated handbook has different text.", "Students may lose recess for repeated disruptions.")).toBe("not there now");
    expect(downloadStatus(404)).toBe("file gone");
    expect(downloadStatus(410)).toBe("file gone");
    expect(downloadStatus(503)).toBe("could not read");
    expect(downloadStatus(null)).toBe("could not read");
  });
});
