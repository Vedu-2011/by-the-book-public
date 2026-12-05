import { handleMcpRequest, MCP_CORS_HEADERS, withMcpCors } from "@/lib/api/mcp";
import { rateLimitResponse } from "@/lib/api/rate-limit";

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}

async function handle(request: Request): Promise<Response> {
  try {
    const limited = await rateLimitResponse(request);
    if (limited) return withMcpCors(limited);
    return withMcpCors(await handleMcpRequest(request));
  } catch (error) {
    console.error("[api/mcp] Request failed", error);
    return Response.json({ error: { code: "internal_error", message: "The MCP request could not be completed." } }, { status: 500, headers: { ...MCP_CORS_HEADERS, "Cache-Control": "no-store" } });
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
