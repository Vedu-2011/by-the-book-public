// Builds the Chrome extension: bundles src/popup.ts (with the site's own wording from messages/en.json and the
// mailto helper from lib/ui) into dist/, copies the manifest, page, styles, icons and fonts, and zips dist/ for
// "Load unpacked". Run: node extension/build.mjs
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.dirname(here);
const dist = path.join(here, "dist");
const zip = path.join(here, "by-the-book-extension.zip");

rmSync(dist, { recursive: true, force: true });
mkdirSync(path.join(dist, "fonts"), { recursive: true });

await build({
  entryPoints: [path.join(here, "src/popup.ts")],
  outfile: path.join(dist, "popup.js"),
  bundle: true,
  format: "iife",
  target: "chrome120",
  minify: true,
  legalComments: "none",
  logLevel: "warning",
});

cpSync(path.join(here, "manifest.json"), path.join(dist, "manifest.json"));
cpSync(path.join(here, "src/popup.html"), path.join(dist, "popup.html"));
cpSync(path.join(here, "src/popup.css"), path.join(dist, "popup.css"));
cpSync(path.join(here, "icons"), path.join(dist, "icons"), { recursive: true });
for (const font of ["archivo-latin-600-normal.woff", "archivo-latin-800-normal.woff", "literata-latin-400-normal.woff"]) {
  cpSync(path.join(repo, "app/_og/fonts", font), path.join(dist, "fonts", font));
}
// Archivo 400 (body text) is the extension's own copy: the share images never needed it.
cpSync(path.join(here, "fonts"), path.join(dist, "fonts"), { recursive: true });

if (existsSync(zip)) rmSync(zip);
execFileSync("zip", ["-qr", zip, "."], { cwd: dist });
console.log(`Built ${path.relative(repo, dist)} and ${path.relative(repo, zip)}`);
