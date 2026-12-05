import { ApiDataError, searchSchools } from "@/lib/api/data";
import { SchoolSearchSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse, parseState } from "@/lib/api/http";

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return apiRoute(() => {
    const query = new URL(request.url).searchParams;
    const q = query.get("q") ?? "";
    if (q.length > 100) {
      throw new ApiDataError(400, "query_too_long", "Search text must be 100 characters or fewer.");
    }
    const page = parseNumber(query.get("page"), "page", 1, 1_000_000);
    const pageSize = parseNumber(query.get("pageSize"), "pageSize", 25, 100);
    return searchSchools({ state: parseState(query.get("state")) ?? "CA", q, page, pageSize });
  }, (value) => SchoolSearchSchema.parse(value), request);
}

function parseNumber(value: string | null, label: string, fallback: number, max: number): number {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) throw new ApiDataError(400, "invalid_pagination", `${label} must be a whole number.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw new ApiDataError(400, "invalid_pagination", `${label} must be between 1 and ${max}.`);
  }
  return parsed;
}
