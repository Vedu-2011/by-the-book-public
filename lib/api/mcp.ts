import { McpServer, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { z } from "zod";
import { ApiDataError, getLaws, getSchoolDetail, searchSchools, schoolStateForId, statsForTool } from "./data";
import { ApiStateSchema, LawSchema, SchoolDetailSchema, SchoolSearchSchema, StateStatsSchema } from "./contracts";

const SearchSchoolsInput = z.object({
  query: z.string().trim().min(1).max(100),
  state: ApiStateSchema.optional(),
  limit: z.number().int().min(1).max(50).optional(),
}).strict();

const SchoolIdInput = z.object({ id: z.string().min(1).max(32), state: ApiStateSchema.optional() }).strict();
const GetLawInput = z.object({ id: z.string().min(1).max(100), state: ApiStateSchema.optional() }).strict();
const GetStatsInput = z.object({ state: ApiStateSchema.optional() }).strict();

function content(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function errorContent(error: unknown) {
  const code = error instanceof ApiDataError ? error.code : "internal_error";
  const message = error instanceof ApiDataError ? error.message : "The request could not be completed.";
  return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({ error: { code, message } }) }] };
}

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: "By the Book", version: "1.0.0" });

  server.registerTool("search_schools", {
    title: "Search schools",
    description: "Search published California, Illinois, Minnesota or Oklahoma schools by school, district, county, or city name. Read-only.",
    inputSchema: SearchSchoolsInput,
  }, async ({ query, state, limit }) => {
    try {
      const result = searchSchools({ state: state ?? "CA", q: query, page: 1, pageSize: limit ?? 10 });
      return content(SchoolSearchSchema.parse(result));
    } catch (error) {
      return errorContent(error);
    }
  });

  server.registerTool("get_school_findings", {
    title: "Get school findings",
    description: "Get one school's published handbook findings, exact quotes, pages, links, read dates, law citations, levels, and status. Pass state for clarity. Without it the ID is looked up in each published state (Minnesota and California IDs have the same 14-digit shape); an ID used in two states needs state. Read-only.",
    inputSchema: SchoolIdInput,
  }, async ({ id, state }) => {
    try {
      const selectedState = schoolStateForId(id, state);
      return content(SchoolDetailSchema.parse(getSchoolDetail(id, selectedState)));
    } catch (error) {
      return errorContent(error);
    }
  });

  server.registerTool("get_law", {
    title: "Get a law",
    description: "Get an active law card, official citation and link, plain summary, and saved law text. Read-only.",
    inputSchema: GetLawInput,
  }, async ({ id, state }) => {
    try {
      const law = getLaws(state).find((item) => item.id === id);
      if (!law) throw new ApiDataError(404, "law_not_found", "That active law was not found.");
      return content(LawSchema.parse(law));
    } catch (error) {
      return errorContent(error);
    }
  });

  server.registerTool("get_stats", {
    title: "Get published statistics",
    description: "Get the current published counts for California, Illinois, Minnesota and Oklahoma, or one of them. Read-only.",
    inputSchema: GetStatsInput,
  }, async ({ state }) => {
    try {
      return content(z.array(StateStatsSchema).parse(statsForTool(state)));
    } catch (error) {
      return errorContent(error);
    }
  });

  return server;
}

export async function handleMcpRequest(request: Request): Promise<Response> {
  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export const MCP_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, Last-Event-ID",
};

export function withMcpCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(MCP_CORS_HEADERS)) headers.set(name, value);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
