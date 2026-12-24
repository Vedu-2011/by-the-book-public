// The logic summary line on /es/check: the "N of M passages have no saved logic check yet" note shows in Spanish.
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ current: "/es/check" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

import { CheckLogicStatus } from "@/components/check-logic";
import type { LogicSummaryEvent } from "@/engine/check/logic";

const summary = { type: "logic-summary", checked: 3, passages: 5, z3: "saved", costUsd: 0, note: "2 of 5 passages have no saved logic check yet." } as unknown as LogicSummaryEvent;
const render = () => renderToStaticMarkup(createElement(CheckLogicStatus, { summary, done: true, received: 5 }));

describe("logic summary note", () => {
  it("is in Spanish on /es/check", () => {
    path.current = "/es/check";
    const html = render();
    expect(html).toContain("2 de 5 pasajes todavía no tienen una revisión lógica guardada.");
    expect(html).not.toContain('lang="en"');
  });

  it("stays English on /check", () => {
    path.current = "/check";
    expect(render()).toContain("2 of 5 passages have no saved logic check yet.");
  });
});
