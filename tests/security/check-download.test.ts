// The real download code of /api/check against a hostile server. The server runs on this computer: only the connection
// itself is swapped (plain http to a local port instead of https), so nothing leaves the machine.
import http, { type RequestListener, type RequestOptions, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicDocument } from "@/engine/check/network";

const VETTED = "93.184.216.34";
const local = vi.hoisted(() => ({ port: 0, connectedTo: [] as string[] }));

vi.mock("node:https", async () => {
  const plain = await import("node:http");
  return {
    request: (url: URL, options: RequestOptions, onAnswer: (answer: http.IncomingMessage) => void) => {
      options.lookup!(url.hostname, {}, (_error, address) => { local.connectedTo.push(String(address)); });
      return plain.request({ ...options, lookup: undefined, host: "127.0.0.1", port: local.port, path: url.pathname }, onAnswer);
    },
  };
});

let server: Server | undefined;
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  local.connectedTo = [];
});

async function download(listener: RequestListener, options: { maxBytes?: number; timeoutMs?: number } = {}) {
  server = http.createServer(listener);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  local.port = (server.address() as AddressInfo).port;
  return fetchPublicDocument("https://school.example/handbook", {
    resolveHost: async () => [{ address: VETTED, family: 4 }], waitForHost: async () => undefined, timeoutMs: 1_000, ...options,
  });
}

describe("downloading a handbook from a hostile site", () => {
  it("connects to the address that was checked, not to a new answer for the name", async () => {
    const result = await download((_request, response) => { response.end("Be kind."); });
    expect(Buffer.from(result.bytes).toString()).toBe("Be kind.");
    expect(local.connectedTo).toEqual([VETTED]);
  });

  it.each<[string, RequestListener]>([
    ["never answers", () => undefined],
    ["drips one letter at a time", (_request, response) => {
      const drip = setInterval(() => response.write("a"), 50);
      response.on("close", () => clearInterval(drip));
    }],
  ])("gives up on a site that %s", async (_name, listener) => {
    const started = performance.now();
    await expect(download(listener)).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(4_000);
  });

  it("stops an endless file at the size limit", async () => {
    let sent = 0;
    const endless: RequestListener = (_request, response) => {
      const block = Buffer.alloc(64 * 1024, "a");
      const push = () => {
        while (!response.destroyed) {
          sent += block.length;
          if (!response.write(block)) { response.once("drain", push); return; }
        }
      };
      push();
    };
    await expect(download(endless, { maxBytes: 1_000_000, timeoutMs: 10_000 })).rejects.toThrow("larger than 15 MB");
    expect(sent).toBeLessThan(20_000_000);
  });

  it("refuses a file that says it is too big before reading it", async () => {
    await expect(download((_request, response) => {
      response.writeHead(200, { "content-length": "999999999" });
      response.write("a");
    }, { maxBytes: 1_000 })).rejects.toThrow("larger than 15 MB");
  });

  it("never unpacks a squeezed answer", async () => {
    const squeezed = gzipSync(Buffer.alloc(20_000_000, "a"));
    const result = await download((_request, response) => {
      response.writeHead(200, { "content-encoding": "gzip" });
      response.end(squeezed);
    });
    expect(result.bytes.byteLength).toBe(squeezed.byteLength);
  });
});
