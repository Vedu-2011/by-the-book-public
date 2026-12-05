import { getStates } from "@/lib/api/data";
import { StatesResponseSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse } from "@/lib/api/http";

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return apiRoute(() => ({ states: getStates() }), (value) => StatesResponseSchema.parse(value), request);
}
