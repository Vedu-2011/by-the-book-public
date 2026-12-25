import { logFailure } from "@/lib/api/log";
import { handleMcpRequest, MCP_CORS_HEADERS, readMcpMessage, withMcpCors } from "@/lib/api/mcp";
import { rateLimitResponse } from "@/lib/api/rate-limit";

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}

function refuse(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return withMcpCors(Response.json({ error: { code, message } }, { status, headers }));
}

export async function POST(request: Request): Promise<Response> {
  try {
    const limited = await rateLimitResponse(request);
    if (limited) return withMcpCors(limited);
    const message = await readMcpMessage(request);
    if (!message.ok) return refuse(message.status, message.code, message.message);
    return withMcpCors(await handleMcpRequest(request, message.body));
  } catch (error) {
    logFailure("api/mcp", error);
    return refuse(500, "internal_error", "The MCP request could not be completed.");
  }
}

// This server keeps no sessions, so there is no stream to open and none to close.
function notAllowed(): Response {
  return refuse(405, "method_not_allowed", "Send MCP messages with POST.", { Allow: "POST, OPTIONS" });
}

export const GET = notAllowed;
export const DELETE = notAllowed;
