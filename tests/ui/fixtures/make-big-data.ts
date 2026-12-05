// Writes a public-data folder with N made-up schools, for the browser speed check:
//   npx tsx tests/ui/fixtures/make-big-data.ts <out-folder> [n=10000]
//   BTB_PUBLIC_DATA=<out-folder> npm run build && BTB_PUBLIC_DATA=<out-folder> npm start
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fakeSchools } from "./fake-schools";

const [out, nArg] = process.argv.slice(2);
if (!out) throw new Error("usage: make-big-data.ts <out-folder> [n]");
const n = Number(nArg ?? 10000);
const sample = path.join(out, "sample");
mkdirSync(path.join(sample, "results"), { recursive: true });
cpSync(path.resolve(__dirname, "../../../public-data/sample/rules"), path.join(sample, "rules"), { recursive: true });
writeFileSync(path.join(sample, "schools.json"), JSON.stringify(fakeSchools(n)));
console.log(`wrote ${n} made-up schools to ${sample}`);
