// The starter notebook (Python) and script (R) for researchers, served from the repo's own files so /data always
// hands out the exact copy that tests/research/starter-notebook.test.ts runs.
import { readFileSync } from "node:fs";
import path from "node:path";

export const STARTER_NOTEBOOK_HREF = "/data/starter.ipynb";
export const STARTER_R_HREF = "/data/starter.R";

export function starterNotebook(): string {
  return readFileSync(path.join(process.cwd(), "notebooks", "starter.ipynb"), "utf8");
}

export function starterR(): string {
  return readFileSync(path.join(process.cwd(), "scripts", "starter.R"), "utf8");
}
