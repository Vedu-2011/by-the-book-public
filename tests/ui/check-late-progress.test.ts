// Job 090: the live check sends result → logic → progress "done" → logic-summary. A progress event that comes
// after the result must not swap the answer back to the "Checking your handbook" list.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { viewAfterProgress } from "@/lib/ui/check-view";

type View = { kind: "idle" } | { kind: "running"; stage: string } | { kind: "result"; findings: number };

describe("viewAfterProgress", () => {
  it("keeps a result on screen when a late progress event arrives", () => {
    const result: View = { kind: "result", findings: 1 };
    const running: View = { kind: "running", stage: "done" };
    expect(viewAfterProgress<View>(result, running)).toBe(result);
  });

  it("shows progress while nothing has been answered yet", () => {
    const idle: View = { kind: "idle" };
    const running: View = { kind: "running", stage: "reading" };
    expect(viewAfterProgress<View>(idle, running)).toBe(running);
    expect(viewAfterProgress<View>({ kind: "running", stage: "fetching" }, running)).toBe(running);
  });

  it("is what the check form uses for progress events", () => {
    const src = readFileSync("components/check-form.tsx", "utf8");
    expect(src).toMatch(/show\(\(v\) => viewAfterProgress\(v,/);
  });

  it("stops listening to an older check when a new one starts or the visitor clicks Check another handbook", () => {
    const src = readFileSync("components/check-form.tsx", "utf8");
    const run = src.slice(src.indexOf("async function run("), src.indexOf("function onSubmit("));
    const again = src.slice(src.indexOf("function again()"), src.indexOf("return (", src.indexOf("function again()")));
    expect(run).toMatch(/activeRun\.current\?\.abort\(\)/);
    expect(run).toMatch(/signal: controller\.signal/);
    expect(run).toMatch(/if \(activeRun\.current === controller\) setView\(next\)/);
    // After the stream starts, every view change goes through the guard.
    expect(run.slice(run.indexOf("let progress"))).not.toMatch(/\bsetView\(/);
    expect(run).toMatch(/v\.kind === "running" \? \{ kind: "error", error: "failed" \}/);
    expect(again).toMatch(/activeRun\.current\?\.abort\(\);\s*activeRun\.current = null;/);
  });
});
