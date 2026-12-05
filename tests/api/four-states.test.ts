import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";
import { createMcpServer } from "@/lib/api/mcp";
import { loadStateResults } from "@/lib/ui/state-data";
import { GET as getStats } from "@/app/api/v1/stats/route";
import { GET as getStates } from "@/app/api/v1/states/route";
import { GET as getLaws } from "@/app/api/v1/laws/route";
import { GET as getSchools } from "@/app/api/v1/schools/route";
import { GET as getSchool } from "@/app/api/v1/schools/[id]/route";
import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";

// The API covers all four published states, every number read from that state's own index.json
// (prompts/four-states-api-claude.md step 1). California + Illinois stay byte-identical: ca-il-snapshot.test.ts.
type Counts = { handbooksRead: number; handbooksWithConflict: number; schools: number };
type Stats = { code: string; handbooksRead: number; handbooksWithFindings: number; schools: number; clearFindings: number };

const live = path.join(process.cwd(), "public-data", "live");
const indexOf = (file: string) => (JSON.parse(readFileSync(path.join(live, file), "utf8")) as { counts: Counts }).counts;
const INDEX: Record<string, Counts> = {
  CA: indexOf("index.json"),
  IL: indexOf("states/il/index.json"),
  MN: indexOf("states/mn/index.json"),
  OK: indexOf("states/ok/index.json"),
};

let client = 0;
const req = (url: string) => new Request(`https://example.test/api/v1${url}`, { headers: { "x-forwarded-for": `10.8.0.${++client}` } });
const json = async <T,>(res: Response, status = 200): Promise<T> => { expect(res.status).toBe(status); return res.json() as Promise<T>; };
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

/** The first school in a state with a visible clear finding. */
function schoolWithClear(state: "MN" | "OK"): string {
  const hit = loadStateResults(state).find((r) => r.findings.some((f) => f.level === "clear" && f.status !== "hidden"));
  if (!hit) throw new Error(`${state} needs a published clear finding`);
  return hit.cds;
}

describe("the API covers four states", () => {
  it("/stats lists CA, IL, MN, OK and each matches its own index.json; the totals are the four files added up", async () => {
    const { states } = await json<{ states: Stats[] }>(await getStats(req("/stats")));
    expect(states.map((s) => s.code)).toEqual(["CA", "IL", "MN", "OK"]);
    for (const s of states) {
      expect(s.handbooksRead).toBe(INDEX[s.code].handbooksRead);
      expect(s.handbooksWithFindings).toBe(INDEX[s.code].handbooksWithConflict);
      expect(s.schools).toBe(INDEX[s.code].schools);
    }
    const sum = (k: "handbooksRead" | "handbooksWithFindings") => states.reduce((n, s) => n + s[k], 0);
    expect(sum("handbooksRead")).toBe(Object.values(INDEX).reduce((n, c) => n + c.handbooksRead, 0));
    expect(sum("handbooksWithFindings")).toBe(Object.values(INDEX).reduce((n, c) => n + c.handbooksWithConflict, 0));
  }, 30_000);

  it("/states and ?state=MN / ?state=OK work; an unknown state is a 400", async () => {
    const { states } = await json<{ states: Stats[] }>(await getStates(req("/states")));
    expect(states.map((s) => s.code)).toEqual(["CA", "IL", "MN", "OK"]);
    for (const code of ["MN", "OK"]) {
      const one = await json<{ states: Stats[] }>(await getStats(req(`/stats?state=${code}`)));
      expect(one.states).toHaveLength(1);
      expect(one.states[0].code).toBe(code);
      expect(one.states[0].clearFindings).toBeGreaterThan(0);
    }
    await json(await getStats(req("/stats?state=TX")), 400);
  }, 30_000);

  it("/laws gives the Minnesota and Oklahoma laws with their official text", async () => {
    for (const code of ["MN", "OK"]) {
      const { laws } = await json<{ laws: Array<{ state: string; text: string | null }> }>(await getLaws(req(`/laws?state=${code}`)));
      expect(laws.length).toBeGreaterThan(0);
      for (const law of laws) {
        expect(law.state).toBe(code);
        expect(law.text?.length ?? 0).toBeGreaterThan(20);
      }
    }
  });

  it("/schools?state=MN and ?state=OK search those states' schools", async () => {
    for (const code of ["MN", "OK"]) {
      const body = await json<{ items: Array<{ state: string }>; total: number }>(await getSchools(req(`/schools?state=${code}&pageSize=5`)));
      expect(body.total).toBe(INDEX[code].schools);
      expect(body.items.every((s) => s.state === code)).toBe(true);
    }
  });

  it("a Minnesota id (14 digits, like California's) is looked up, not guessed: bare, with ?state=MN, and as CA", async () => {
    const id = schoolWithClear("MN");
    expect(id).toMatch(/^\d{14}$/);
    const bare = await json<{ school: { state: string }; findings: Array<{ level: string }> }>(await getSchool(req(`/schools/${id}`), ctx(id)));
    expect(bare.school.state).toBe("MN");
    expect(bare.findings.some((f) => f.level === "clear")).toBe(true);
    const named = await json<unknown>(await getSchool(req(`/schools/${id}?state=MN`), ctx(id)));
    expect(named).toEqual(bare);
    // Named as California: the shape fits, but California has no such school.
    await json(await getSchool(req(`/schools/${id}?state=CA`), ctx(id)), 404);
  }, 30_000);

  it("an Oklahoma id works bare and with ?state=OK; with another state it is a 400", async () => {
    const id = schoolWithClear("OK");
    const bare = await json<{ school: { state: string } }>(await getSchool(req(`/schools/${encodeURIComponent(id)}`), ctx(id)));
    expect(bare.school.state).toBe("OK");
    await json(await getSchool(req(`/schools/${encodeURIComponent(id)}?state=OK`), ctx(id)));
    await json(await getSchool(req(`/schools/${encodeURIComponent(id)}?state=MN`), ctx(id)), 400);
  }, 30_000);

  it("an id with no state's shape is a 400; a well-shaped unknown id is a 404", async () => {
    await json(await getSchool(req("/schools/abc"), ctx("abc")), 400);
    await json(await getSchool(req("/schools/00000000000000"), ctx("00000000000000")), 404);
  }, 30_000);

  it("OpenAPI lists all four state codes", async () => {
    const doc = JSON.stringify(await json<unknown>(await getOpenApi(req("/openapi.json"))));
    expect(doc).toContain('"enum":["CA","IL","MN","OK"]');
  });

  it("MCP: get_stats has four states and get_school_findings finds a Minnesota school by bare id", async () => {
    const server = createMcpServer();
    const mcp = new Client({ name: "four-states-test", version: "1.0.0" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(b);
    await mcp.connect(a);
    const text = (r: { content: unknown }) => { const c = (r.content as Array<{ type: string; text?: string }>)[0]; return c?.type === "text" ? c.text ?? "" : ""; };
    const stats = JSON.parse(text(await mcp.callTool({ name: "get_stats", arguments: {} }))) as Stats[];
    expect(stats.map((s) => s.code)).toEqual(["CA", "IL", "MN", "OK"]);
    const id = schoolWithClear("MN");
    const detail = JSON.parse(text(await mcp.callTool({ name: "get_school_findings", arguments: { id } }))) as { school: { state: string } };
    expect(detail.school.state).toBe("MN");
    await mcp.close();
    await server.close();
  }, 30_000);
});
