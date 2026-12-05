// Appends timestamped lines to $DATA_DIR/run.log and echoes them to the terminal.
import fs from "node:fs";
import path from "node:path";
import { paths } from "./paths";

export function log(message: string): void {
  const line = `${new Date().toISOString()} ${message}`;
  const file = paths.runLog();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${line}\n`);
  process.stdout.write(`${line}\n`);
}

/** Writes a file atomically (temp file + rename), so stopping mid-write never leaves half a file. */
export function writeFileAtomic(file: string, content: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

export function readJsonl<T>(file: string): T[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as T];
      } catch {
        return []; // a line cut short by a stop mid-append is skipped, not fatal
      }
    });
}

export function argValue(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;
}
