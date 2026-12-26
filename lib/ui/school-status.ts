// One short status per school, used on district pages, maps, share pictures and the API.
import type { SchoolResult } from "@/lib/schema";
import { schoolClaim } from "@/lib/ui/document-kind";

export type SchoolStatus =
  | "clear"
  | "possible"
  | "fixed"
  | "none_found"
  | "other_document"
  | "unconfirmed"
  | "no_handbook"
  | "unreadable"
  | "not_checked";

/** "Nothing found" is only said about a handbook: a school where another document was read says so instead. */
function nothingFound(result: SchoolResult): SchoolStatus {
  const claim = schoolClaim(result);
  return claim === "handbook" ? "none_found" : claim;
}

export function schoolStatus(result: SchoolResult | null): SchoolStatus {
  if (!result) return "not_checked";
  if (result.state === "none_found") return nothingFound(result);
  if (result.state !== "findings") return result.state;
  const visible = result.findings.filter((f) => f.status !== "hidden");
  const open = visible.filter((f) => f.status === "open");
  if (open.some((f) => f.level === "clear")) return "clear";
  if (open.length > 0) return "possible";
  if (visible.length > 0) return "fixed";
  return nothingFound(result);
}
