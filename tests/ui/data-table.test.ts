// DataTable: the scroll box is `relative` so sr-only text inside it can't widen the page at 375px (the /data
// sideways scroll in job 079), and code spans are lang="en" (English identifiers on /es pages).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable, withCode } from "@/components/data-table";

describe("DataTable", () => {
  it("scroll box is positioned, so absolute sr-only children stay inside it", () => {
    const html = renderToStaticMarkup(createElement(DataTable, { head: ["a"], rows: [["1"]], label: "t" }));
    expect(html).toMatch(/<div class="relative [^"]*overflow-x-auto/);
  });

  it("marks code spans as English", () => {
    const html = renderToStaticMarkup(createElement("p", null, ...withCode("Ver `status_code` aquí")));
    expect(html).toContain('<code class="rounded bg-paper px-1 font-mono text-[0.9em]" lang="en">status_code</code>');
  });
});
