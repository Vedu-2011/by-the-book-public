import { getLaws } from "@/lib/api/data";
import { LawsResponseSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse, parseState } from "@/lib/api/http";

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return apiRoute(
    () => ({ laws: getLaws(parseState(new URL(request.url).searchParams.get("state"))) }),
    (value) => LawsResponseSchema.parse(value), request,
  );
}
