import { describe, expect, it } from "vitest";
import { readBodyLimited } from "@/lib/ui/read-body";

function streamed(parts: string[]): Request {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const p of parts) controller.enqueue(encoder.encode(p));
      controller.close();
    },
  });
  return new Request("http://localhost/api/report", { method: "POST", body, duplex: "half" } as RequestInit);
}

describe("readBodyLimited", () => {
  it("returns a small body as text", async () => {
    expect(await readBodyLimited(streamed(['{"a":', '"é"}']), 100)).toBe('{"a":"é"}');
  });

  it("stops reading once the body passes the limit", async () => {
    expect(await readBodyLimited(streamed(["a".repeat(60), "a".repeat(60)]), 100)).toBeNull();
  });

  it("rejects a declared content-length over the limit without reading", async () => {
    const req = new Request("http://localhost/x", { method: "POST", body: "x", headers: { "content-length": "999999" } });
    expect(await readBodyLimited(req, 100)).toBeNull();
  });
});
