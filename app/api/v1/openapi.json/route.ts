import { OPENAPI_DOCUMENT } from "@/lib/api/openapi";
import { OpenApiSchema } from "@/lib/api/contracts";
import { apiRoute, optionsResponse } from "@/lib/api/http";

export function OPTIONS(): Response {
  return optionsResponse();
}

export async function GET(request: Request): Promise<Response> {
  return apiRoute(() => OPENAPI_DOCUMENT, (value) => OpenApiSchema.parse(value), request);
}
