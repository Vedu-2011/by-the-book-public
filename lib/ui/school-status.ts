// One short status per school, used on district pages and in the CSV download.
import type { SchoolResult } from "@/lib/schema";

export type SchoolStatus = "clear" | "possible" | "fixed" | "none_found" | "no_handbook" | "unreadable" | "not_checked";

export function schoolStatus(result: SchoolResult | null): SchoolStatus {
  if (!result) return "not_checked";
  if (result.state !== "findings") return result.state;
  const visible = result.findings.filter((f) => f.status !== "hidden");
  const open = visible.filter((f) => f.status === "open");
  if (open.some((f) => f.level === "clear")) return "clear";
  if (open.length > 0) return "possible";
  if (visible.length > 0) return "fixed";
  return "none_found";
}
