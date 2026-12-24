import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Fake data only: a made-up handbook with a 212 number (not 555, so the text scan would flag it if it could read it).
const SCRIPT = path.resolve(__dirname, "../../scripts/public-copy.sh");
// Real slim files are big, so brotli output has zero bytes and `grep -I` treats them as binary and skips them. Make the fake one big too.
const filler = Array.from({ length: 4000 }, (_, i) => `w${(i * 7919) % 100003}x${(i * 104729) % 9973}`).join(" ");
const FAKE_BR = brotliCompressSync(JSON.stringify({ docId: "fake", pages: [{ page: 1, text: `${filler} Call the office at (212) 345${"-"}6789.` }] }));

let root = "";
let repo = "";
const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...args], { cwd: repo, stdio: "pipe" });
const run = (...args: string[]) => spawnSync("bash", [SCRIPT, ...args], { cwd: repo, encoding: "utf8" });

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "public-copy-test-"));
  repo = path.join(root, "repo");
  mkdirSync(path.join(repo, "lib/ask/slim/ca"), { recursive: true });
  writeFileSync(path.join(repo, "lib/ask/slim/ca/fake.json.br"), FAKE_BR);
  writeFileSync(path.join(repo, "lib/ask/real-code.ts"), "export const x = 1;\n");
  writeFileSync(path.join(repo, "README.md"), "# Fake\n\nHello.\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "fake");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

it("the fake handbook is binary to the text scan (zero bytes in the file), like the real ones", () => {
  expect(FAKE_BR.includes(0)).toBe(true);
});

describe("public-copy.sh and the saved handbook text", () => {
  it("leaves lib/ask/slim out of the public copy and keeps the rest", () => {
    const out = path.join(root, "out-ok");
    const r = run("HEAD", out);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(existsSync(path.join(out, "lib/ask/slim"))).toBe(false);
    expect(existsSync(path.join(out, "lib/ask/real-code.ts"))).toBe(true);
    expect(r.stdout).toContain("0 compressed handbook files");
  });
  it("fails the scan when compressed handbook text is in a folder", () => {
    const r = run("--scan", repo);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("compressed handbook text");
    expect(r.stdout).not.toContain("345-6789");
  });
  it("fails the scan for a stray .br file anywhere, not only in lib/ask/slim", () => {
    const dir = path.join(root, "stray");
    mkdirSync(path.join(dir, "data"), { recursive: true });
    writeFileSync(path.join(dir, "data/other.json.br"), FAKE_BR);
    expect(run("--scan", dir).status).toBe(1);
  });
  it("exits 1 (not 141) and finishes the scan when thousands of compressed files are left", () => {
    const dir = path.join(root, "many");
    mkdirSync(path.join(dir, "lib/ask/slim/ca"), { recursive: true });
    for (let i = 0; i < 3000; i++) writeFileSync(path.join(dir, `lib/ask/slim/ca/doc-with-a-long-file-name-${i}.json.br`), "x");
    writeFileSync(path.join(dir, ".env.local"), "X=1\n");
    const r = run("--scan", dir);
    expect(r.status, r.stdout + r.stderr).toBe(1);
    expect(r.stdout).toContain("SCAN .env files");
  });
  it("passes the scan for a folder without compressed handbook text", () => {
    const dir = path.join(root, "clean");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "a.txt"), "nothing private here\n");
    const r = run("--scan", dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
  });
});
