// Crawl Live — a local page that shows the statewide crawl as it happens. `npm run crawl:live` → http://localhost:3015
// READ-ONLY by design: it only reads $DATA_DIR/run.log, the saved state school file and the HTTP cache's small
// .json notes (to see which site is being read right now). It never writes anything and never starts, stops or
// signals the crawl. Local only: binds to 127.0.0.1 and is never deployed (pipeline/ is not part of the site).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { geoConicEqualArea } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { parseDirectory } from "../directory/parse";
import { paths, REPO_ROOT } from "../lib/paths";
import { parseLine } from "./parse";
import { LiveState, READING_MS } from "./state";

const PORT = Number(process.env.CRAWL_LIVE_PORT ?? 3015);
const ROOT = REPO_ROOT;

/** The newest saved copy of the state school file (the crawl uses the same one). Read only. */
function loadSchools() {
  const dir = paths.directorySource();
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".txt")).sort() : [];
  if (files.length === 0) throw new Error(`No saved school list in ${dir}. Run the pipeline once first.`);
  return parseDirectory(fs.readFileSync(path.join(dir, files[files.length - 1]), "utf8"));
}

/** Same projection as lib/ui/geo/make-ca-counties.ts, so school dots land on the /map county shapes. */
function makeProjector() {
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, "lib/ui/geo/ca-counties.json"), "utf8")) as { width: number; height: number };
  const topology = JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules/us-atlas/counties-10m.json"), "utf8")) as Topology<{
    counties: GeometryCollection<{ name: string }>;
  }>;
  const all = feature(topology, topology.objects.counties);
  const ca = { ...all, features: all.features.filter((f) => String(f.id).startsWith("06")) };
  const projection = geoConicEqualArea().parallels([34, 40.5]).rotate([120, 0]).fitSize([geo.width, geo.height], ca);
  return (lng: number, lat: number) => projection([lng, lat]);
}

/** Follows run.log: reads only the bytes added since last time (starts over if the file shrinks or is replaced). */
class LogTail {
  private offset = 0;
  private rest = "";
  private ino: number | null = null;
  changedAt: number | null = null;
  constructor(private readonly file: string, private readonly onLine: (line: string) => void, private readonly onReset: () => void) {}
  poll(): void {
    let st: fs.Stats;
    try {
      st = fs.statSync(this.file);
    } catch {
      return; // no log yet
    }
    this.changedAt = st.mtimeMs;
    // A smaller file, or a different file at the same path (replaced), means start over.
    if (st.size < this.offset || (this.ino !== null && st.ino !== this.ino)) {
      this.offset = 0;
      this.rest = "";
      this.onReset();
    }
    this.ino = st.ino;
    if (st.size === this.offset) return;
    const fd = fs.openSync(this.file, "r");
    try {
      const buf = Buffer.alloc(st.size - this.offset);
      fs.readSync(fd, buf, 0, buf.length, this.offset);
      this.offset = st.size;
      const lines = (this.rest + buf.toString("utf8")).split("\n");
      this.rest = lines.pop() ?? "";
      for (const l of lines) if (l.trim()) this.onLine(l);
    } finally {
      fs.closeSync(fd);
    }
  }
}

function main(): void {
  const { schools, districts } = loadSchools();
  const project = makeProjector();
  const dots = schools.map((s) => {
    const p = s.lat != null && s.lng != null ? project(s.lng, s.lat) : null;
    return p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : null;
  });
  let state = new LiveState(schools, districts);
  const tail = new LogTail(paths.runLog(), (l) => state.apply(parseLine(l)), () => (state = new LiveState(schools, districts)));
  tail.poll();
  setInterval(() => tail.poll(), 1000);

  // Which site is being read right now: the crawler saves a small .json note per page in raw/cache/.
  const cacheDir = path.join(paths.raw(), "cache");
  const readNote = (file: string, at: number) => {
    try {
      const note = JSON.parse(fs.readFileSync(file, "utf8")) as { url?: string };
      if (note.url) state.noteReading(note.url, at);
    } catch {
      // a note being written right now; the next one will do
    }
  };
  // Notes saved just before this page started (fs.watch only sees new ones).
  try {
    const since = Date.now() - READING_MS;
    for (const sub of fs.readdirSync(cacheDir)) {
      const dir = path.join(cacheDir, sub);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith(".json")) continue;
        const mtime = fs.statSync(path.join(dir, f)).mtimeMs;
        if (mtime >= since) readNote(path.join(dir, f), mtime);
      }
    }
  } catch {
    // no cache folder yet
  }
  try {
    fs.watch(cacheDir, { recursive: true }, (_event, name) => {
      if (!name || !String(name).endsWith(".json")) return;
      readNote(path.join(cacheDir, String(name)), Date.now());
    });
  } catch {
    // no cache folder yet: the page still works from run.log alone
  }

  const page = () => fs.readFileSync(path.join(ROOT, "pipeline/live/page.html"));
  const geoFile = path.join(ROOT, "lib/ui/geo/ca-counties.json");
  const json = (res: http.ServerResponse, body: unknown) => {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  };
  http
    .createServer((req, res) => {
      try {
        const url = req.url ?? "/";
        if (req.method !== "GET") {
          res.writeHead(405).end();
        } else if (url === "/") {
          res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
          res.end(page());
        } else if (url === "/api/map") {
          json(res, { geo: JSON.parse(fs.readFileSync(geoFile, "utf8")), dots });
        } else if (url === "/api/state") {
          json(res, state.snapshot(Date.now(), tail.changedAt));
        } else {
          res.writeHead(404).end();
        }
      } catch (err: unknown) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Something went wrong reading the crawl files." }));
      }
    })
    .listen(PORT, "127.0.0.1", () => {
      process.stdout.write(`Crawl Live: http://localhost:${PORT}  (read-only; ${schools.length.toLocaleString("en-US")} schools)\n`);
    });
}

main();
