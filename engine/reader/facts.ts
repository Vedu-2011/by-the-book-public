import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { LogicRule } from "@/engine/logic/rule";
import { askModel, passageVersion, type ReaderOptions } from "@/engine/reader";
import { FactsSchema, type Facts } from "@/lib/schema/logic";

// The fact reader for the logic check (docs/LOGIC.md). The model only reports small facts from the passage, each
// with the exact words it rests on. It is never asked whether anything is right, wrong or against the law: plain
// code (engine/logic/check.ts) decides that from the facts. FROZEN: changing any line changes factPromptHash.

const FACTS_OUTPUT_SCHEMA = JSON.parse(JSON.stringify(z.toJSONSchema(FactsSchema))) as Record<string, unknown>;

const SLOT_GUIDE = [
  "consequence — what happens to the student:",
  "  recess_lost: recess or play time is taken away, missed, shortened or delayed, or spent sitting out, on the bench, in detention, in reflection time or doing make-up work",
  "  recess_changed: the student still gets recess but in a different form or place (structured, supervised or alternative recess, walking laps, a different play area)",
  "  lunch_recess_lost: lunch, noon or lunch-break time is taken away or spent in detention, and the passage does not say recess",
  "  suspension: the student is suspended from school (out-of-school or in-school suspension). Extending a suspension that already happened (for example pending an expulsion hearing) is other, not suspension",
  "  class_removal: a teacher removes or suspends the student from that teacher's class only",
  "  expulsion_recommend: the student is recommended for expulsion",
  "  other: any other consequence (a call home, a conference, loss of a privilege that is not recess, and so on)",
  "force — how the passage says it:",
  "  required: it will or must happen",
  "  allowed: it may or can happen, is one of the possible consequences, or is listed in a consequence table",
  "  forbidden: the passage says it will not happen or is not allowed",
  "  defines_only: the passage only defines a word or describes the law, without saying the school does it",
  "reason — what the student did (give one fact per reason named). If the passage presents the consequence as a consequence, penalty or discipline step but names no act, give misbehavior with the words that show it is a consequence (for example \"consequences may include\"):",
  "  misbehavior: misbehavior in general, breaking rules, poor behavior or conduct",
  "  defiance: the student's own act of disrupting class or school activities, defiance, disrespect, or not following a staff member's directions. Not defiance: a student's presence being disruptive or a danger (for example when a suspension is extended pending expulsion), or an item or another act whose effect is disruption (give other)",
  "  incomplete_work: unfinished, missing or late classwork or homework",
  "  safety_threat: being an immediate danger to themselves or others",
  "  serious_harm: fighting, hurting someone, or causing or being likely to cause serious physical harm",
  "  medical: a health reason, a nurse's or doctor's note",
  "  other: any other reason",
  "condition — a limit the passage puts on when the consequence happens:",
  "  safety_threat_only: only when the student is an immediate danger to safety",
  "  serious_harm_only: only when the student causes or is likely to cause serious physical harm",
  "  parent_consent: only with the parent's or guardian's consent",
  "  iep_team: only when the student's IEP or special education team decides",
  "  student_choice: only when the student chooses it",
  "  as_law_allows: only as the law allows (for example \"when legally authorized\", \"except as allowed by law\", \"in accordance with the Education Code\")",
  "  other: any other limit (for example after a warning, or after a parent is told)",
  "grades — only if the passage names grades: write them like \"K-5\", \"6-8\", \"TK-12\" or \"3\". Do not turn words like \"elementary\" into grades.",
].join("\n");

/** Extra lines for one rule only (so the other rules' prompts, and their saved answers, stay the same). */
const RULE_NOTES: Partial<Record<string, string>> = {
  "ca-defiance": [
    "For this topic:",
    "- \"Disruption\", \"severe disruptions in the classroom\", \"disrupting school activities\" and \"willful defiance\" by the student are reason defiance.",
    "- A list of the Education Code grounds for suspension or expulsion (for example lettered items citing Education Code 48900) only describes the law: give force defines_only.",
    "- Misusing or disrupting a computer network, or breaking a dress, phone or other item rule, is reason other, even when it is called a disruption.",
    "- A ban with an exception (\"shall not suspend ... unless ...\", \"except when ...\"): report the ban as one rule, and the exception as its own rule: the same consequence with force allowed, the reason, and the exception as a condition (with the words of the exception).",
  ].join("\n"),
};

export function factsPrompt(rule: LogicRule, passage: string, retry = false) {
  return [
    `Read this passage from a school handbook. Find each rule in it about ${rule.topic}. Report up to 3 such rules.`,
    "For each rule, list facts. A fact has a slot, a value from the list below, and words: 3 to 40 words copied exactly from the passage that state that fact.",
    "Only give a fact the passage states. If the passage does not state a slot, leave that slot out. Never guess.",
    SLOT_GUIDE,
    RULE_NOTES[rule.id] ?? "",
    "If the passage has no rule about this topic, return {\"rules\": []}.",
    "Only report what the passage says. Do not judge it.",
    "Never include a student's or staff member's name, an email address or a phone number in words.",
    "Return only the JSON object.",
    retry ? "Your prior response was invalid. Follow the exact JSON shape." : "",
    `PASSAGE:\n${passage}`,
  ].filter(Boolean).join("\n\n");
}

/** Fingerprint of the fact prompt for one rule (without the passage). */
export function factPromptHash(rule: LogicRule): string {
  return createHash("sha256").update(factsPrompt(rule, "")).digest("hex").slice(0, 16);
}

function parseFacts(text: string): Facts | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return FactsSchema.parse(JSON.parse(cleaned));
  } catch {
    return null;
  }
}

const recordingFile = (dir: string, key: string) => join(/*turbopackIgnore: true*/ dir, `${encodeURIComponent(key)}.json`);

export type FactsResult = { facts: Facts; reused: boolean; ok: boolean };

/**
 * Facts for one passage. A saved answer for this exact prompt and passage is reused (a stopped run never pays twice);
 * in replay mode only saved answers are used.
 */
export async function readFacts(rule: LogicRule, key: string, passage: string, recordingsDir: string, options: ReaderOptions = {}): Promise<FactsResult> {
  const prompt = factPromptHash(rule);
  const passageHash = passageVersion(passage);
  try {
    const saved = JSON.parse(await readFile(recordingFile(recordingsDir, key), "utf8"));
    if (saved.prompt === prompt && saved.passage === passageHash) return { facts: FactsSchema.parse(saved.facts), reused: true, ok: saved.ok !== false };
  } catch {
    // no saved answer
  }
  if ((options.mode ?? "replay") === "replay") return { facts: { rules: [] }, reused: false, ok: false };
  const parsed = await askModel({ prompt: (retry) => factsPrompt(rule, passage, retry), schema: FACTS_OUTPUT_SCHEMA, parse: parseFacts }, options);
  const facts = parsed ?? { rules: [] };
  await mkdir(recordingsDir, { recursive: true });
  await writeFile(recordingFile(recordingsDir, key), `${JSON.stringify({ facts, ok: parsed !== null, prompt, passage: passageHash }, null, 2)}\n`, "utf8");
  return { facts, reused: false, ok: parsed !== null };
}
