import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadAllResults } from "@/lib/ui/data";
import { loadIlResults } from "@/lib/ui/state-data";
import { GET as getStats } from "@/app/api/v1/stats/route";
import { GET as getStates } from "@/app/api/v1/states/route";
import { GET as getLaws } from "@/app/api/v1/laws/route";
import { GET as getSchools } from "@/app/api/v1/schools/route";
import { GET as getSchool } from "@/app/api/v1/schools/[id]/route";

// California and Illinois API output must stay byte-identical when more states are added (prompts/four-states-api-claude.md).
// The fixture holds a sha256 of each response body, taken before the change. Rewrite it only on purpose:
//   API_SNAPSHOT_WRITE=1 npx vitest run tests/api/ca-il-snapshot.test.ts
const FIXTURE = path.join(__dirname, "fixtures", "ca-il-api.json");
const ROOT = process.cwd();

/**
 * A hash of every input the CA/IL answers are built from: the published CA and IL files and the CA/IL rule cards.
 * The byte-for-byte check runs only while these are the same files the snapshot was taken on; after a data refresh it
 * is skipped (and says so), since new data is supposed to change the answers. Retake it on purpose after checking.
 */
function inputsHash(): string {
  const h = createHash("sha256");
  const add = (rel: string) => {
    const full = path.join(ROOT, rel);
    if (!existsSync(full)) { h.update(`missing ${rel}\n`); return; }
    if (statSync(full).isDirectory()) { for (const name of readdirSync(full).sort()) add(path.join(rel, name)); return; }
    h.update(`${rel}\n`).update(readFileSync(full));
  };
  for (const rel of ["public-data/live/index.json", "public-data/live/schools.json", "public-data/live/results", "public-data/live/states/il"]) add(rel);
  for (const name of readdirSync(path.join(ROOT, "engine/cards")).filter((n) => n.endsWith(".json")).sort()) {
    const card = JSON.parse(readFileSync(path.join(ROOT, "engine/cards", name), "utf8")) as { jurisdiction?: string };
    if (!card.jurisdiction || card.jurisdiction === "CA" || card.jurisdiction === "IL") add(path.join("engine/cards", name));
  }
  return h.digest("hex");
}
const INPUTS_KEY = "_inputs (published CA/IL files + CA/IL cards)";
const saved = existsSync(FIXTURE) ? (JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, string>) : {};
const writing = process.env.API_SNAPSHOT_WRITE === "1" || !existsSync(FIXTURE);
const sameInputs = writing || saved[INPUTS_KEY] === undefined || saved[INPUTS_KEY] === inputsHash();
const base = "https://example.test/api/v1";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const body = async (res: Response) => { expect(res.status).toBe(200); return res.text(); };
// Each request gets its own made-up client address, so the local daily limit (120 per address) never answers 429 here.
let client = 0;
const req = (url: string) => new Request(url, { headers: { "x-forwarded-for": `10.9.${Math.floor(client / 250)}.${(client++ % 250) + 1}` } });

/** /stats and /states without a state list every state: keep only the CA and IL entries, in order. */
const caIlOnly = (text: string) => JSON.stringify((JSON.parse(text) as { states: Array<{ code: string }> }).states.filter((s) => s.code === "CA" || s.code === "IL"));

async function outputs(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  out["stats (CA, IL entries)"] = sha(caIlOnly(await body(await getStats(req(`${base}/stats`)))));
  out["states (CA, IL entries)"] = sha(caIlOnly(await body(await getStates(req(`${base}/states`)))));
  for (const s of ["CA", "IL"]) {
    out[`stats?state=${s}`] = sha(await body(await getStats(req(`${base}/stats?state=${s}`))));
    out[`laws?state=${s}`] = sha(await body(await getLaws(req(`${base}/laws?state=${s}`))));
    for (const q of ["", "elementary"]) {
      for (const page of [1, 3]) {
        const url = `${base}/schools?state=${s}&q=${encodeURIComponent(q)}&page=${page}&pageSize=100`;
        out[url.slice(base.length)] = sha(await body(await getSchools(req(url))));
      }
    }
  }
  out["schools (no state)"] = sha(await body(await getSchools(req(`${base}/schools?q=park`))));
  // A fixed sample per state: the first 12 schools with a visible finding and the first 4 without (sorted by id).
  for (const [s, results] of [["CA", loadAllResults()], ["IL", loadIlResults()]] as const) {
    const sorted = [...results].sort((a, b) => a.cds.localeCompare(b.cds));
    const withFinding = sorted.filter((r) => r.findings.some((f) => f.status !== "hidden")).slice(0, 12);
    const without = sorted.filter((r) => !r.findings.some((f) => f.status !== "hidden")).slice(0, 4);
    for (const r of [...withFinding, ...without]) {
      const ctx = { params: Promise.resolve({ id: r.cds }) };
      out[`schools/${r.cds}`] = sha(await body(await getSchool(req(`${base}/schools/${r.cds}`), ctx)));
      out[`schools/${r.cds}?state=${s}`] = sha(await body(await getSchool(req(`${base}/schools/${r.cds}?state=${s}`), ctx)));
    }
  }
  return out;
}

describe("California and Illinois API output is unchanged", () => {
  if (!sameInputs) console.warn("ca-il-snapshot: the published CA/IL files changed since the snapshot; the byte check is skipped. Retake it with API_SNAPSHOT_WRITE=1 after checking.");
  it.skipIf(!sameInputs)("matches the saved snapshot byte for byte (same input files)", async () => {
    const now = { ...(await outputs()), [INPUTS_KEY]: inputsHash() };
    if (writing) writeFileSync(FIXTURE, `${JSON.stringify(now, null, 2)}\n`);
    const want = JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, string>;
    // A fixture from before the inputs key existed: compare the answers only.
    if (want[INPUTS_KEY] === undefined) delete (now as Record<string, string>)[INPUTS_KEY];
    expect(now).toEqual(want);
  }, 120_000);
});
