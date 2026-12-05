import { ZodError } from "zod";
import { ApiStateSchema, type ApiState } from "./contracts";
import { ApiDataError } from "./data";
import { rateLimitResponse } from "./rate-limit";

export const API_CACHE_CONTROL = "public, max-age=0, s-maxage=300, stale-while-revalidate=600";
export const API_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function jsonResponse(value: unknown, options: { status?: number; cacheControl?: string } = {}): Response {
  return Response.json(value, {
    status: options.status ?? 200,
    headers: {
      ...API_CORS_HEADERS,
      "Cache-Control": options.cacheControl ?? API_CACHE_CONTROL,
    },
  });
}

export function optionsResponse(): Response {
  return new Response(null, { status: 204, headers: API_CORS_HEADERS });
}

export async function apiRoute<T>(handler: () => T | Promise<T>, validate: (value: T) => unknown, request?: Request): Promise<Response> {
  if (request) {
    const limited = await rateLimitResponse(request);
    if (limited) return jsonResponse(await limited.json(), { status: limited.status, cacheControl: "no-store" });
  }
  try {
    return jsonResponse(validate(await handler()));
  } catch (error) {
    if (error instanceof ApiDataError) {
      return jsonResponse({ error: { code: error.code, message: error.message } }, { status: error.status, cacheControl: "no-store" });
    }
    if (error instanceof ZodError) {
      console.error("[api/v1] A response did not match its schema", error);
      return jsonResponse({ error: { code: "internal_error", message: "The request could not be completed." } }, { status: 500, cacheControl: "no-store" });
    }
    console.error("[api/v1] Request failed", error);
    return jsonResponse({ error: { code: "internal_error", message: "The request could not be completed." } }, { status: 500, cacheControl: "no-store" });
  }
}

export function parseState(value: string | null): ApiState | undefined {
  if (value === null) return undefined;
  const parsed = ApiStateSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new ApiDataError(400, "invalid_state", "State must be CA, IL, MN or OK.");
}
