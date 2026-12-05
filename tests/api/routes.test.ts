import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";
import { ApiErrorSchema, FindingProofSchema, LawSchema, SchoolDetailSchema, SchoolSearchSchema, StateStatsSchema } from "@/lib/api/contracts";
import { createMcpServer } from "@/lib/api/mcp";
import { loadAllResults, loadSchools } from "@/lib/ui/data";
import { stateOfSchoolId } from "@/lib/ui/states";
import { GET as getStats, OPTIONS as statsOptions } from "@/app/api/v1/stats/route";
import { GET as getStates } from "@/app/api/v1/states/route";
import { GET as getLaws } from "@/app/api/v1/laws/route";
import { GET as getSchools } from "@/app/api/v1/schools/route";
import { GET as getSchool } from "@/app/api/v1/schools/[id]/route";
import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";
import { OPTIONS as mcpOptions, POST as postMcp } from "@/app/api/mcp/route";

const schoolWithFinding = loadAllResults().find((result) => result.findings.some((finding) => finding.status !== "hidden"));
if (!schoolWithFinding) throw new Error("Published test data needs one visible finding.");
const schoolId = schoolWithFinding.cds;
const schoolState = stateOfSchoolId(schoolId);
if (!schoolState) throw new Error("The selected published school must have a supported ID.");
const firstPublishedSchool = loadSchools()[0]!;

async function responseJson(response: Response): Promise<unknown> {
  return response.json() as Promise<unknown>;
}

describe("read-only v1 routes", () => {
  it("returns schema-checked stats with public GET-only CORS and cache headers", async () => {
    const response = await getStats(new Request("https://example.test/api/v1/stats"));
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
    expect(response.headers.get("cache-control")).toContain("s-maxage=300");
    const body = await responseJson(response) as { states: unknown[] };
    expect(body.states.length).toBeGreaterThan(0);
    for (const state of body.states) expect(StateStatsSchema.safeParse(state).success).toBe(true);
  });

  it("rejects an unsupported state with a friendly 400", async () => {
    const response = await getStats(new Request("https://example.test/api/v1/stats?state=NY"));
    expect(response.status).toBe(400);
    expect(ApiErrorSchema.safeParse(await responseJson(response)).success).toBe(true);
  });

  it("lists available states and active law records", async () => {
    const statesResponse = await getStates(new Request("https://example.test/api/v1/states"));
    const states = await responseJson(statesResponse) as { states: Array<{ code: string }> };
    expect(states.states.map((state) => state.code)).toEqual(expect.arrayContaining(["CA", "IL"]));

    const lawsResponse = await getLaws(new Request("https://example.test/api/v1/laws"));
    const laws = await responseJson(lawsResponse) as { laws: unknown[] };
    expect(laws.laws.length).toBeGreaterThan(0);
    expect(laws.laws.every((law) => LawSchema.safeParse(law).success)).toBe(true);
  }, 20_000);

  it("searches schools with bounded pagination", async () => {
    const firstSchool = loadSchools()[0]!;
    const response = await getSchools(new Request(`https://example.test/api/v1/schools?state=CA&q=${encodeURIComponent(firstSchool.name)}&page=1&pageSize=2`));
    expect(response.status).toBe(200);
    const body = await responseJson(response);
    expect(SchoolSearchSchema.safeParse(body).success).toBe(true);
    expect((body as { items: Array<{ cds: string }> }).items[0]?.cds).toBe(firstSchool.cds);
  });

  it("returns one school and proof fields for every visible finding", async () => {
    const response = await getSchool(new Request(`https://example.test/api/v1/schools/${schoolId}?state=${schoolState}`), { params: Promise.resolve({ id: schoolId }) });
    expect(response.status).toBe(200);
    const body = await responseJson(response) as { findings: unknown[] };
    expect(SchoolDetailSchema.safeParse(body).success).toBe(true);
    expect(body.findings.length).toBeGreaterThan(0);
    for (const finding of body.findings) expect(FindingProofSchema.safeParse(finding).success).toBe(true);
  });

  it("returns an OpenAPI document for every JSON route", async () => {
    const response = await getOpenApi(new Request("https://example.test/api/v1/openapi.json"));
    const document = await responseJson(response) as { openapi: string; paths: Record<string, unknown> };
    expect(document.openapi).toBe("3.1.0");
    expect(Object.keys(document.paths)).toEqual(expect.arrayContaining([
      "/api/v1/stats", "/api/v1/states", "/api/v1/laws", "/api/v1/schools", "/api/v1/schools/{id}",
    ]));
  });

  it("answers GET preflight and exposes no write methods", () => {
    const response = statsOptions();
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
  });

  it("serves the MCP endpoint over stateless Streamable HTTP", async () => {
    const response = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "route-test", version: "1.0.0" } },
      }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toBe("no-store");
    const responseText = await response.text();
    expect(responseText).toContain('"protocolVersion"');
    expect(mcpOptions().status).toBe(204);
  });
});

describe("read-only MCP tools", () => {
  async function connectMcp() {
    const server = createMcpServer();
    const client = new Client({ name: "by-the-book-api-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    return { server, client };
  }

  it("registers exactly four tools and returns search results", async () => {
    const { server, client } = await connectMcp();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(["get_law", "get_school_findings", "get_stats", "search_schools"]);
    const result = await client.callTool({ name: "search_schools", arguments: { query: firstPublishedSchool.name, state: "CA", limit: 2 } });
    const parsed = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    expect(SchoolSearchSchema.safeParse(parsed).success).toBe(true);
    expect(parsed.items[0].name).toBe(firstPublishedSchool.name);
    await client.close();
    await server.close();
  });

  it("returns complete school proofs from get_school_findings", async () => {
    const { server, client } = await connectMcp();
    const result = await client.callTool({ name: "get_school_findings", arguments: { id: schoolId, state: schoolState } });
    const parsed = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    expect(SchoolDetailSchema.safeParse(parsed).success).toBe(true);
    expect(parsed.findings.length).toBeGreaterThan(0);
    await client.close();
    await server.close();
  });

  it("returns a law record from get_law", async () => {
    const { server, client } = await connectMcp();
    const result = await client.callTool({ name: "get_law", arguments: { id: "recess-punishment", state: "CA" } });
    const parsed = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    expect(LawSchema.safeParse(parsed).success).toBe(true);
    await client.close();
    await server.close();
  });

  it("returns state stats from get_stats", async () => {
    const { server, client } = await connectMcp();
    const result = await client.callTool({ name: "get_stats", arguments: {} });
    const parsed = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "[]");
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThan(0);
    expect(parsed.every((row: unknown) => StateStatsSchema.safeParse(row).success)).toBe(true);
    await client.close();
    await server.close();
  });

  it("uses the shared error object in MCP tool errors", async () => {
    const { client } = await connectMcp();
    const result = await client.callTool({ name: "get_law", arguments: { id: "missing-rule", state: "CA" } });
    const parsed = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    expect(parsed.error).toEqual({ code: "law_not_found", message: "That active law was not found." });
    await client.close();
  });
});
