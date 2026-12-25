// /api/check opens an address a stranger typed. Only public https pages, at every hop.
import { describe, expect, it } from "vitest";
import { fetchPublicDocument, isPublicAddress } from "@/engine/check/network";

const PUBLIC = [{ address: "93.184.216.34", family: 4 }];
const file = { status: 200, location: null, contentType: "text/html", bytes: new Uint8Array([1]) };

function recorder(answers: { status: number; location: string | null }[] = []) {
  const asked: string[] = [];
  return {
    asked,
    options: {
      resolveHost: async () => PUBLIC,
      waitForHost: async () => undefined,
      request: async (url: URL) => { asked.push(url.href); return { ...file, ...answers[asked.length - 1] }; },
    },
  };
}

describe("addresses a check may open", () => {
  it("asks for an http link over https", async () => {
    const { asked, options } = recorder();
    const result = await fetchPublicDocument("http://school.example/handbook?x=1", options);
    expect(asked).toEqual(["https://school.example/handbook?x=1"]);
    expect(result.finalUrl).toBe("https://school.example/handbook?x=1");
  });

  it("asks for an http redirect over https too", async () => {
    const { asked, options } = recorder([{ status: 302, location: "http://files.example/a.pdf" }]);
    await fetchPublicDocument("https://school.example/handbook", options);
    expect(asked).toEqual(["https://school.example/handbook", "https://files.example/a.pdf"]);
  });

  it.each([
    "https://school.example:8443/", "http://school.example:6379/", "https://user:pw@school.example/", "ftp://school.example/a.pdf",
    "file:///etc/passwd", "gopher://school.example/", "data:text/html,hi",
  ])("never opens %s", async (url) => {
    const { asked, options } = recorder();
    await expect(fetchPublicDocument(url, options)).rejects.toThrow("can't be checked");
    expect(asked).toEqual([]);
  });

  it("never follows a redirect to another port", async () => {
    const { asked, options } = recorder([{ status: 302, location: "https://school.example:9200/_search" }]);
    await expect(fetchPublicDocument("https://school.example/handbook", options)).rejects.toThrow("can't be checked");
    expect(asked).toHaveLength(1);
  });

  it.each([
    "0.0.0.0", "100.64.0.1", "169.254.170.2", "198.18.0.1", "192.0.0.170", "192.0.2.1", "198.51.100.1", "255.255.255.255", "::", "::ffff:7f00:1", "::ffff:169.254.169.254",
    "64:ff9b::a9fe:a9fe", "2002:7f00:1::", "2001:0:4136:e378:8000:63bf:3fff:fdd2", "2001:20::1", "2001:db8::1", "3fff::1", "fd00:ec2::254", "ff02::1",
  ])("treats %s as not public", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["93.184.216.34", "8.8.8.8", "192.0.78.24", "198.51.44.1", "2606:2800:220:1:248:1893:25c8:1946", "2001:4860:4860::8888"])("treats %s as public", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each(["127.0.0.1", "[::1]", "[::ffff:127.0.0.1]", "2130706433", "0x7f.1", "localhost.", "localhost"])("refuses the server's own address written as %s", async (host) => {
    await expect(fetchPublicDocument(`https://${host}/`, { waitForHost: async () => undefined, request: async () => file })).rejects.toThrow();
  });
});
