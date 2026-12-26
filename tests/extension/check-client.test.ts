// The Chrome extension's logic (extension/src/check-client.ts): which tabs it sends, how it reads the live check's
// stream, what the popup says, and that the note is the site's note word for word. No network, no money.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import {
  CHECK_ENDPOINT,
  POPUP_TEXT,
  buildNote,
  fullCheckLink,
  pageLink,
  parseLine,
  problemView,
  runCheck,
  tabLabel,
  tabTarget,
  toView,
  type CheckOutcome,
} from "@/extension/src/check-client";
import type { Finding, RuleCard } from "@/lib/schema";

const EXT = path.resolve(__dirname, "../../extension");
const BANNED = /illegal|violat|broke the law|breaking the law/i;

const rule = {
  id: "recess-punishment",
  title: "Recess cannot be denied except for immediate safety threats",
  law: { cite: "California Education Code § 49056", url: "https://leginfo.example/49056" },
} as unknown as RuleCard;

function finding(over: Partial<Finding> = {}): Finding {
  return {
    id: "f1",
    ruleId: "recess-punishment",
    level: "clear",
    status: "open",
    quote: "Students who misbehave will lose recess for one day.",
    page: 12,
    sourceUrl: "https://files.example.org/sample-school-handbook.pdf",
    lastSeen: "2026-11-29T09:00:00.000Z",
    ...over,
  } as Finding;
}

function streamResponse(lines: string[], status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const bytes = new TextEncoder().encode(lines.join("\n") + "\n");
      // Split mid-line on purpose: the reader must join chunks.
      controller.enqueue(bytes.subarray(0, 20));
      controller.enqueue(bytes.subarray(20));
      controller.close();
    },
  });
  return new Response(body, { status, headers: { "content-type": "application/x-ndjson" } });
}

describe("tabTarget", () => {
  it("sends public web links, without the #hash", () => {
    expect(tabTarget("https://files.example.org/h.pdf#page=3")).toEqual({ url: "https://files.example.org/h.pdf" });
  });
  it("never sends browser pages or files on this computer", () => {
    expect(tabTarget("chrome://extensions")).toEqual({ problem: "not_web" });
    expect(tabTarget("about:blank")).toEqual({ problem: "not_web" });
    expect(tabTarget(undefined)).toEqual({ problem: "not_web" });
    expect(tabTarget("file:///home/parent/handbook.pdf")).toEqual({ problem: "local_file" });
  });
  it("refuses links longer than the server takes", () => {
    expect(tabTarget(`https://example.org/${"a".repeat(2100)}`)).toEqual({ problem: "too_long" });
  });
});

describe("tabLabel", () => {
  it("uses the page title, or the file name when the title is the link itself", () => {
    expect(tabLabel("https://x.example/a.pdf", "Parent Handbook 2025-26")).toBe("Parent Handbook 2025-26");
    expect(tabLabel("https://x.example/docs/Sample_Handbook_25-26.pdf", "https://x.example/docs/Sample_Handbook_25-26.pdf")).toBe(
      "Sample Handbook 25-26",
    );
    expect(tabLabel("https://x.example/docs/My%20Handbook.pdf", "")).toBe("My Handbook");
  });
});

describe("parseLine", () => {
  it("keeps progress, result and error lines and skips the rest", () => {
    expect(parseLine('{"type":"progress","stage":"reading"}')).toEqual({ type: "progress", stage: "reading" });
    expect(parseLine('{"type":"logic","x":1}')).toBeNull();
    expect(parseLine("not json")).toBeNull();
    expect(parseLine("   ")).toBeNull();
  });
});

describe("runCheck", () => {
  it("posts only the link to the one API host and reads a split stream", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const stages: string[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return streamResponse([
        '{"type":"progress","stage":"fetching"}',
        '{"type":"progress","stage":"done"}',
        JSON.stringify({ type: "result", findings: [finding(), finding({ id: "h", status: "hidden" })], pagesRead: 21, rules: { [rule.id]: rule } }),
      ]);
    }) as unknown as typeof fetch;
    const outcome = await runCheck("https://files.example.org/h.pdf", (s) => stages.push(s), fake);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(CHECK_ENDPOINT);
    expect(CHECK_ENDPOINT).toBe("https://getbythebook.vercel.app/api/check");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ url: "https://files.example.org/h.pdf" });
    expect(calls[0].init.credentials).toBe("omit");
    expect(stages).toEqual(["fetching", "done"]);
    expect(outcome.kind).toBe("result");
    if (outcome.kind === "result") expect(outcome.result.findings.map((f) => f.id)).toEqual(["f1"]);
  });

  it("reads an error sent before the stream (429 limit) and an error inside it", async () => {
    const limited = (async () => Response.json({ type: "error", error: "limit" }, { status: 429 })) as unknown as typeof fetch;
    expect(await runCheck("https://a.example/h.pdf", () => {}, limited)).toEqual({ kind: "error", error: "limit" });
    const inStream = (async () => streamResponse(['{"type":"error","error":"not_handbook"}'])) as unknown as typeof fetch;
    expect(await runCheck("https://a.example/h.pdf", () => {}, inStream)).toEqual({ kind: "error", error: "not_handbook" });
  });

  it("turns a network failure or an unknown error code into 'failed'", async () => {
    const down = (async () => {
      throw new TypeError("network");
    }) as unknown as typeof fetch;
    expect(await runCheck("https://a.example/h.pdf", () => {}, down)).toEqual({ kind: "error", error: "failed" });
    const odd = (async () => streamResponse(['{"type":"error","error":"weird"}'])) as unknown as typeof fetch;
    expect(await runCheck("https://a.example/h.pdf", () => {}, odd)).toEqual({ kind: "error", error: "failed" });
  });
});

describe("toView", () => {
  const ok = (findings: Finding[], extra: Partial<{ scanned: boolean; pageLimit: number | null; notHandbook: boolean }> = {}): CheckOutcome => ({
    kind: "result",
    result: { findings, rules: { [rule.id]: rule }, pagesRead: 21, scanned: false, pageLimit: null, ...extra },
  });

  it("a clear match: the site's headline, quote, page, law, date and note", () => {
    const view = toView(ok([finding()]), "Sample Handbook");
    expect(view.kind).toBe("found");
    if (view.kind !== "found") return;
    expect(view.title).toBe("1 passage appears to conflict with California law");
    const [f] = view.findings;
    expect(f.quote).toBe(finding().quote);
    expect(f.pageLabel).toBe("Page 12");
    expect(f.lawCite).toBe("California Education Code § 49056");
    expect(f.lawUrl).toBe("https://leginfo.example/49056");
    expect(f.readOn).toBe("Read Nov 29, 2026");
    expect(f.mailto.startsWith("mailto:?subject=")).toBe(true);
    expect(view.pagesRead).toBe("We read 21 pages.");
  });

  it("only possible matches say 'might', and a mix adds the 'plus' line", () => {
    const maybe = toView(ok([finding({ level: "possible" })]), "H");
    expect(maybe.kind === "found" && maybe.title).toBe("1 passage might conflict with California law");
    const mix = toView(ok([finding(), finding({ id: "f2", level: "possible", page: 3 })]), "H");
    expect(mix.kind === "found" && mix.extra).toBe("Plus 1 possible match, which is only a maybe.");
    expect(mix.kind === "found" && mix.findings.map((f) => f.level)).toEqual(["clear", "possible"]);
  });

  it("nothing found says so honestly, with the California-only line", () => {
    const view = toView(ok([]), "H");
    expect(view).toMatchObject({ kind: "none", title: en.check.noneTitle });
    expect(view.kind === "none" && view.body).toContain(en.check.californiaLaw);
  });

  it("nothing found in a saved file that isn't a handbook: never calls it one", () => {
    const view = toView(ok([], { notHandbook: true, pageLimit: 80 }), "H");
    expect(view).toMatchObject({ kind: "none", body: `${en.check.noneBodyFile} ${en.check.californiaLaw}`, pageLimit: "We read the first 80 pages of this file." });
  });

  it("a scan or any error is 'Can't tell', in the site's own words", () => {
    expect(toView(ok([], { scanned: true }), "H")).toEqual({ kind: "cant_tell", title: en.check.scannedTitle, body: en.check.scannedBody });
    expect(toView({ kind: "error", error: "not_handbook" }, "H")).toEqual({
      kind: "cant_tell",
      title: en.check.errorTitles.not_handbook,
      body: en.check.errors.not_handbook,
    });
    expect(problemView("not_web").kind).toBe("cant_tell");
    expect(problemView("local_file").title).toBe(POPUP_TEXT.localFileTitle);
  });

  it("when the AI can't be reached, the popup links to the handbooks already read (it has no examples of its own)", () => {
    const view = toView({ kind: "error", error: "unavailable" }, "H");
    expect(view).toEqual({
      kind: "cant_tell",
      title: en.check.errorTitles.unavailable,
      body: POPUP_TEXT.unavailableBody,
      link: { href: "https://getbythebook.vercel.app/check", text: POPUP_TEXT.seeExamples },
    });
    expect(POPUP_TEXT.unavailableBody).not.toMatch(/above/);
  });
});

describe("the note", () => {
  it("is the site's note.body word for word (school slot empty) and never uses a banned word", () => {
    const note = buildNote(finding(), rule, "Sample Handbook");
    const expected = en.note.body
      .replace("the {school} handbook", "the handbook")
      .replace("{title}", "Sample Handbook")
      .replace("{page}", "12")
      .replace("{quote}", finding().quote)
      .replace("{cite}", rule.law.cite)
      .replace("{lawUrl}", rule.law.url)
      .replace("{fileUrl}", finding().sourceUrl);
    expect(note).toBe(expected);
    expect(note).toContain("appears to conflict with");
    expect(note).not.toMatch(BANNED);
  });

  it("popup-only words never use a banned word", () => {
    const words = Object.values(POPUP_TEXT).filter((v): v is string => typeof v === "string");
    expect(words.filter((w) => BANNED.test(w))).toEqual([]);
  });
});

describe("links", () => {
  it("opens the handbook at the finding's page and the full check with the link filled in", () => {
    expect(pageLink("https://files.example.org/h.pdf", 7)).toBe("https://files.example.org/h.pdf#page=7");
    expect(fullCheckLink("https://files.example.org/h b.pdf")).toBe(
      "https://getbythebook.vercel.app/check?url=https%3A%2F%2Ffiles.example.org%2Fh%20b.pdf",
    );
  });
});

describe("manifest: smallest permissions", () => {
  const manifest = JSON.parse(readFileSync(path.join(EXT, "manifest.json"), "utf8")) as Record<string, unknown>;

  it("asks only for activeTab plus the one API host, with no content scripts or background worker", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(["activeTab"]);
    expect(manifest.host_permissions).toEqual(["https://getbythebook.vercel.app/*"]);
    expect(manifest).not.toHaveProperty("content_scripts");
    expect(manifest).not.toHaveProperty("background");
    expect(manifest).not.toHaveProperty("optional_permissions");
    expect(manifest).not.toHaveProperty("web_accessible_resources");
  });

  it("the popup can only connect to the site", () => {
    const csp = (manifest.content_security_policy as { extension_pages: string }).extension_pages;
    expect(csp).toContain("connect-src https://getbythebook.vercel.app");
    expect(csp).toContain("script-src 'self'");
  });

  it("the popup source never stores anything", () => {
    const src = readFileSync(path.join(EXT, "src/popup.ts"), "utf8") + readFileSync(path.join(EXT, "src/check-client.ts"), "utf8");
    expect(src).not.toMatch(/chrome\.storage|localStorage|sessionStorage|indexedDB|document\.cookie/);
  });
});
