// The local label page (tools/label): saves every answer into bench/to-label.csv in the exact format bench.ts reads,
// resumes where it stopped, never shows the AI's decision, and can't be deployed.
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runBench } from "@/scripts/bench";
import { pacificDay, parseLabelCsv, resumeIndex, serializeLabelCsv, withLabel } from "@/tools/label/csv";
import { createLabelServer } from "@/tools/label/server";

const ROOT = path.resolve(__dirname, "../..");
const REAL_CSV = path.join(ROOT, "bench/to-label.csv");
const TOKEN = "test-token";
const NOW = new Date("2026-11-26T03:00:00.000Z"); // Nov 25 in California

let dir: string;
let csvPath: string;
let servers: { close: () => void }[] = [];

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "btb-label-"));
  csvPath = path.join(dir, "to-label.csv");
  writeFileSync(csvPath, serializeLabelCsv(blankRows()));
  copyFileSync(path.join(ROOT, "bench/split.json"), path.join(dir, "split.json"));
  writeFileSync(
    path.join(dir, "documents.jsonl"),
    `${JSON.stringify({ id: parseLabelCsv(readFileSync(REAL_CSV, "utf8"))[0].docId, schoolYear: "2025-26", url: "https://example.org/h.pdf" })}\n`,
  );
});

afterEach(() => {
  for (const s of servers) s.close();
  servers = [];
});

async function start() {
  const server = createLabelServer({
    csvPath,
    dataDir: dir,
    cardsDir: path.join(ROOT, "engine/cards"),
    token: TOKEN,
    now: () => NOW,
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    get: (p: string, token = TOKEN) => fetch(`${base}${p}${p.includes("?") ? "&" : "?"}t=${token}`),
    label: (passageId: string, label: unknown) =>
      fetch(`${base}/api/label?t=${TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passageId, label }),
      }),
  };
}

/** The real passages with every answer cleared (the real file fills up as Vedhanth labels). */
const blankRows = () =>
  parseLabelCsv(readFileSync(REAL_CSV, "utf8")).map((r) => ({ ...r, label: "", labeler: "", date: "" }));

const onDisk = () => parseLabelCsv(readFileSync(csvPath, "utf8"));

describe("label CSV", () => {
  it("reads and writes the real file byte for byte", () => {
    const source = readFileSync(REAL_CSV, "utf8");
    const rows = parseLabelCsv(source);
    expect(rows.length).toBe(150);
    expect(serializeLabelCsv(rows)).toBe(source);
  });

  it("labels one row without changing the others, and resumes at the first unlabeled row", () => {
    const rows = blankRows();
    const next = withLabel(rows, rows[0].passageId, "conflict", "Vedhanth", "2026-11-25");
    expect(rows[0].label).toBe(""); // the original list is untouched
    expect(next[0]).toMatchObject({ label: "conflict", labeler: "Vedhanth", date: "2026-11-25" });
    expect(next.slice(1)).toEqual(rows.slice(1));
    expect(resumeIndex(next)).toBe(1);
    expect(resumeIndex(withLabel(next, rows[0].passageId, null, "Vedhanth", "x"))).toBe(0);
    expect(() => withLabel(rows, "nope", "not", "Vedhanth", "x")).toThrow();
    expect(pacificDay(NOW)).toBe("2026-11-25");
  });
});

describe("label page server", () => {
  it("refuses requests without the token", async () => {
    const api = await start();
    expect((await api.get("/", "wrong")).status).toBe(403);
    expect((await api.get("/api/items", "")).status).toBe(403);
  });

  it("serves the page and the passages, without any AI decision", async () => {
    const api = await start();
    const html = await (await api.get("/")).text();
    expect(html).toContain("Label passages");
    expect(html).not.toContain("__TOKEN__");
    const data = (await (await api.get("/api/items")).json()) as {
      rules: { title: string }[];
      items: Record<string, unknown>[];
      start: number;
    };
    expect(data.items).toHaveLength(150);
    expect(data.start).toBe(0);
    // Every card switched on in engine/cards (recess always; Illinois too once it is on).
    const onTitles = readdirSync(path.join(ROOT, "engine/cards"))
      .filter((f) => f.endsWith(".json"))
      .map(
        (f) =>
          JSON.parse(readFileSync(path.join(ROOT, "engine/cards", f), "utf8")) as { status: string; title: string },
      )
      .filter((c) => c.status === "on")
      .map((c) => c.title);
    expect(data.rules.map((r) => r.title).sort()).toEqual(onTitles.sort());
    expect(onTitles).toContain("Recess cannot be denied except for immediate safety threats");
    expect(Object.keys(data.items[0]).sort()).toEqual(["fileUrl", "label", "page", "passageId", "schoolYear", "text"]);
    expect(data.items[0]).toMatchObject({ schoolYear: "2025-26", fileUrl: "https://example.org/h.pdf" });
    expect(JSON.stringify(data)).not.toMatch(/"(prediction|level|clear|possible|reading)"/);
  });

  it("saves every answer right away, and a restart continues where it stopped", async () => {
    let api = await start();
    const ids = onDisk().map((r) => r.passageId);
    expect((await api.label(ids[0], "conflict")).status).toBe(200);
    expect((await api.label(ids[1], "not")).status).toBe(200);
    expect((await api.label(ids[2], "unclear")).status).toBe(200);
    const rows = onDisk();
    expect(rows.slice(0, 3).map((r) => [r.label, r.labeler, r.date])).toEqual([
      ["conflict", "Vedhanth", "2026-11-25"],
      ["not", "Vedhanth", "2026-11-25"],
      ["unclear", "Vedhanth", "2026-11-25"],
    ]);
    expect(rows.slice(3).every((r) => r.label === "")).toBe(true);

    for (const s of servers) s.close();
    servers = [];
    api = await start();
    const data = (await (await api.get("/api/items")).json()) as { start: number; items: { label: string | null }[] };
    expect(data.start).toBe(3);
    expect(data.items.slice(0, 3).map((i) => i.label)).toEqual(["conflict", "not", "unclear"]);

    // Changing an answer (after "Back") overwrites it.
    await api.label(ids[1], "conflict");
    expect(onDisk()[1].label).toBe("conflict");
  });

  it("rejects a bad label or an unknown passage and leaves the file as it was", async () => {
    const api = await start();
    const before = readFileSync(csvPath, "utf8");
    expect((await api.label(onDisk()[0].passageId, "yes")).status).toBe(400);
    expect((await api.label("not-a-passage", "not")).status).toBe(400);
    expect(readFileSync(csvPath, "utf8")).toBe(before);
    expect(readdirSync(dir).filter((f) => f.endsWith(".saving"))).toEqual([]);
  });

  it("quick answers in a row are all kept (one save at a time)", async () => {
    const api = await start();
    const ids = onDisk()
      .map((r) => r.passageId)
      .slice(0, 10);
    await Promise.all(ids.map((id) => api.label(id, "not")));
    expect(onDisk().filter((r) => r.label === "not")).toHaveLength(10);
  });

  it("the saved file still works with Codex's bench script", async () => {
    const api = await start();
    const rows = onDisk();
    await api.label(rows[0].passageId, "conflict");
    await api.label(rows[1].passageId, "not");
    const predictions = path.join(dir, "predictions.jsonl");
    writeFileSync(
      predictions,
      [rows[0], rows[1]]
        .map((r) =>
          JSON.stringify({ passageId: r.passageId, docId: r.docId, page: Number(r.page), prediction: "clear" }),
        )
        .join("\n"),
    );
    const metrics = await runBench({
      labelsPath: csvPath,
      predictionsPath: predictions,
      splitPath: path.join(dir, "split.json"),
    });
    expect(metrics.reduce((n, m) => n + m.labeled, 0)).toBe(2);
  });
});

describe("the label page can't be deployed", () => {
  it("lives outside app/, Vercel never uploads tools/, and no site code imports it", () => {
    expect(readFileSync(path.join(ROOT, ".vercelignore"), "utf8").split("\n")).toContain("/tools/");
    const siteFiles = (dir: string): string[] =>
      readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? siteFiles(path.join(dir, e.name))
          : /\.(ts|tsx)$/.test(e.name)
            ? [path.join(dir, e.name)]
            : [],
      );
    const importers = ["app", "components", "lib"]
      .flatMap(siteFiles)
      .filter((f) => /tools\/label/.test(readFileSync(path.join(ROOT, f), "utf8")));
    expect(importers).toEqual([]);
  });
});
