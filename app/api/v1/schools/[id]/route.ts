import { getSchoolDetail } from "@/lib/api/data";
import { SchoolDetailSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse, parseState } from "@/lib/api/http";

type RouteContext = { params: Promise<{ id: string }> };

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return apiRoute(async () => {
    const { id } = await context.params;
    const state = parseState(new URL(request.url).searchParams.get("state"));
    return getSchoolDetail(id, state);
  }, (value) => SchoolDetailSchema.parse(value), request);
}
