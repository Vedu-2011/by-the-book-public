import { getStateStats } from "@/lib/api/data";
import { StatsResponseSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse, parseState } from "@/lib/api/http";

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return apiRoute(
    () => ({ states: getStateStats(parseState(new URL(request.url).searchParams.get("state"))) }),
    (value) => StatsResponseSchema.parse(value), request,
  );
}
