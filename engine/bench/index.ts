import { createHash } from "node:crypto";
import type { Passage } from "@/lib/schema";

export type BenchPrediction = { passageId: string; docId: string; page: number; ruleId: string; prediction: "clear" | "possible" | "none" };

export function passageIdFor(passage: Passage, ruleId: string): string {
  return createHash("sha256").update(`${passage.docId}\0${passage.page}\0${ruleId}\0${passage.text}`).digest("hex").slice(0, 16);
}
