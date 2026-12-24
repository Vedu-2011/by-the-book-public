import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import recess from "@/engine/cards/recess-punishment.json";
import defiance from "@/engine/cards/defiance-suspension.json";
import { PublicIndexSchema, RuleCardSchema, SchoolResultSchema, type Doc, type Reading, type School } from "@/lib/schema";
import { shortlistText } from "@/engine/retrieve";
import { isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocIds } from "@/engine/current-picks";
import { decide, dedupeFindings } from "@/engine/decide";
import { validateReading } from "@/engine/validate";
import { readPassage } from "@/engine/reader";
import { runEngine } from "@/scripts/run-engine";
import { buildPublicData } from "@/scripts/build-public-data";
import { sampleForLabels } from "@/scripts/sample-for-labels";
import { runBench } from "@/scripts/bench";

const card = RuleCardSchema.parse(recess);
const defianceCard = RuleCardSchema.parse(defiance);
const school: School = { cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District", districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null };
const doc: Doc = { id: "0123456789abcdef", cds: school.cds, districtCds: school.districtCds, scope: "school", url: "https://example.org/handbook.pdf", title: "Sample school document", schoolYear: "2025-26", fetchedAt: "2026-11-25", kind: "pdf", pages: 3, textStatus: "ok", lang: "en" };

const reading = (quote: string, extra: Partial<Reading> = {}): Reading => ({ verdict: "conflict", quote, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "The sentence makes recess a consequence.", ...extra });

describe("recess retrieval", () => {
  it("shortlists a clear punishment sentence", () => {
    const result = shortlistText(doc.id, 4, "Behavior consequences\nStudents who repeatedly disrupt class will sit out at recess.\nStudents may talk with a teacher.", card);
    expect(result).toHaveLength(1);
    expect(result[0].text).toContain("sit out at recess");
  });

  it("does not shortlist weather-only indoor recess", () => {
    expect(shortlistText(doc.id, 2, "Indoor recess is used when weather or air quality makes outdoor play unsafe.", card)).toHaveLength(0);
  });

  it("shortlists an override so the validator can see it", () => {
    const result = shortlistText(doc.id, 3, "Recess will not be taken away as a punishment.\nIndoor recess may be used for weather.", card);
    expect(result).toHaveLength(1);
    expect(result[0].text).toContain("will not be taken away");
  });

  it("keeps an older-grade heading in the passage", () => {
    const result = shortlistText(doc.id, 5, "Grades 7–8\nStudents who disrupt class may sit out at recess.", card);
    expect(result[0].text).toContain("Grades 7–8");
  });
});

describe("handbook filter", () => {
  const passage = (page: number, text: string) => ({ docId: doc.id, page, text });

  it("keeps a multi-page handbook with an opening-page handbook term", () => {
    expect(isLikelyHandbook(doc, [passage(1, "Student and family handbook"), passage(6, "Attendance policy")])).toBe(true);
    expect(isLikelyHandbook({ ...doc, title: "2026-27 Student Handbook" }, [passage(1, "Attendance policy")])).toBe(true);
  });

  it("keeps Spanish handbooks and discipline codes", () => {
    expect(isLikelyHandbook(doc, [passage(2, "Reglamento y código de conducta del estudiante")])).toBe(true);
  });

  it("drops documents under three pages and files whose only match is after page five", () => {
    expect(isLikelyHandbook({ pages: 2, title: "Student handbook" }, [passage(1, "Student handbook")])).toBe(false);
    expect(isLikelyHandbook(doc, [passage(6, "Student handbook")])).toBe(false);
    expect(isLikelyHandbook(doc, [passage(1, "Monthly board meeting minutes")])).toBe(false);
  });
});

describe("current pipeline picks", () => {
  it("uses doc-links as the current set and treats a missing file as legacy data", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-current-picks-"));
    try {
      expect(await readCurrentDocIds(dataDir)).toBeNull();
      await mkdir(join(dataDir, "raw"), { recursive: true });
      await writeFile(join(dataDir, "raw/doc-links.jsonl"), `${JSON.stringify({ docId: doc.id, scope: "school", cds: [school.cds], districtCds: school.districtCds })}\n${JSON.stringify({ docId: "fedcba9876543210", scope: "district", cds: [], districtCds: school.districtCds })}\n`);
      expect(await readCurrentDocIds(dataDir)).toEqual(new Set([doc.id, "fedcba9876543210"]));
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe("validation and decision", () => {
  const defiancePassage = { docId: doc.id, page: 1, text: "Students who repeatedly disrupt school activities or willfully defy school authority may receive suspension from school." };

  it("requires the quoted sentence itself to mention suspension and defiance or disruption", () => {
    const falsePositive = "the pupil's presence will be disruptive to the education process; or the pupil poses a threat or danger to others.";
    expect(decide({ reading: reading(falsePositive), passage: { ...defiancePassage, text: `${defiancePassage.text} ${falsePositive}` }, doc, school, card: defianceCard })).toBeNull();
  });

  it("rejects required and relevant words split across unrelated sentences", () => {
    const quote = "The handbook permits suspension for unrelated acts. Disruptive posters are also prohibited on campus.";
    expect(decide({ reading: reading(quote), passage: { ...defiancePassage, text: quote }, doc, school, card: defianceCard })).toBeNull();
  });

  it("matches the configured terms as words, not substrings", () => {
    // Part of a longer word never counts ("presuspension", "defiantly"); a plain plural does (see recess-precision tests).
    const quote = "Students acting defiantly may need a presuspension conference after repeated conduct.";
    expect(validateReading(reading(quote), { ...defiancePassage, text: quote }, doc, school, defianceCard).checks.quoteInText).toBe(false);
  });

  it("ignores the pending-expulsion presence sentence", () => {
    const exactSentence = "The pupil's presence will be disruptive to the education process; or the pupil poses a threat or danger to others.";
    const quote = `Suspension may follow if ${exactSentence}`;
    const text = `${quote} A separate valid sentence says students who repeatedly disrupt school activities may receive suspension.`;
    const input = { reading: reading(quote), passage: { ...defiancePassage, text }, doc, school, card: defianceCard };
    expect(validateReading(input.reading, input.passage, doc, school, defianceCard).ignored).toBe(true);
    expect(decide(input)).toBeNull();
  });

  it("does not let the expulsion exclusion suppress a separate valid sentence", () => {
    const quote = "Students who repeatedly disrupt school activities or willfully defy school authority may receive suspension from school.";
    const text = `${quote} The pupil's presence will be disruptive to the education process; or the pupil poses a threat or danger to others.`;
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text }, doc, school, card: defianceCard });
    expect(result?.level).toBe("clear");
  });

  it("counts a discipline matrix row linking defiance to suspension", () => {
    const quote = "B= Defiance of authority R= Conference counseling referral to PBIS team suspension";
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text: quote }, doc, school, card: defianceCard });
    expect(result?.level).toBe("clear");
  });

  it("keeps suspension for defying district policy possible", () => {
    const quote = "Students may receive suspension for defying District policy.";
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text: quote }, doc, school, card: defianceCard });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  it("keeps serious-disruption wording possible", () => {
    const quote = "A pupil may receive suspension when conduct can seriously disrupt the educational process.";
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text: quote }, doc, school, card: defianceCard });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  it("keeps substantial-disruption wording possible", () => {
    const quote = "A pupil may receive suspension for conduct that causes substantial disruption at school.";
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text: quote }, doc, school, card: defianceCard });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  it("uses a teacher-only EC 48910 note elsewhere in the same document", () => {
    const quote = "Suspension (1-3); re-entry meeting with administrator upon return Disruption/Defiance";
    const passage = { ...defiancePassage, text: quote };
    const documentText = `${quote}\nNOTE: teacher suspension permissible under EC 48910`;
    const result = decide({ reading: reading(quote), passage, doc, school, card: defianceCard, documentText });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  it.each([
    "when legally authorized",
    "except as allowed by law",
    "pursuant to EC 48910",
    "pursuant to Education Code 48910",
    "Except as provided in Section 48910, pupils shall not be suspended",
    "by a teacher",
    "SB 274 says pupils may not be suspended for willful defiance",
    "shall not be suspended for any of the acts specified in paragraph (1)",
    "Education Code 48900 (k) states that disruption or defiance can lead to suspension",
  ])("keeps the result possible when an exception or ban is nearby: %s", (override) => {
    const quote = "Students who willfully defy school authority may receive suspension from school.";
    const result = decide({ reading: reading(quote), passage: { ...defiancePassage, text: `${quote} ${override}.` }, doc, school, card: defianceCard });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  const passage = { docId: doc.id, page: 1, text: "Students who repeatedly disrupt class will sit out at recess." };

  it("drops a quote that is not in the page text", () => {
    expect(decide({ reading: reading("Students lose their lunch privilege for six weeks."), passage, doc, school, card })).toBeNull();
  });

  it("drops a quote with an email address or phone number", () => {
    const contact = "Students will sit out at recess; contact sample@example.org for help.";
    const result = validateReading(reading(contact), { ...passage, text: contact }, doc, school, card);
    expect(result.checks.noPersonalData).toBe(false);
    expect(decide({ reading: reading(contact), passage: { ...passage, text: contact }, doc, school, card })).toBeNull();
    const phone = "Students will sit out at recess; call 555-867-5309 for help.";
    expect(decide({ reading: reading(phone), passage: { ...passage, text: phone }, doc, school, card })).toBeNull();
  });

  it("makes an unknown school year possible", () => {
    const result = decide({ reading: reading(passage.text), passage, doc: { ...doc, schoolYear: null }, school, card });
    expect(result?.level).toBe("possible");
    expect(result?.checks.yearOk).toBe(true);
  });

  it("returns clear when every row passes", () => {
    const result = decide({ reading: reading(passage.text), passage, doc, school, card });
    expect(result?.level).toBe("clear");
    expect(result?.checks).toEqual({ quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true });
  });

  it("returns possible when an override is nearby", () => {
    const text = "Students who repeatedly disrupt class will sit out at recess. Recess will not be taken away as a punishment in safety-only cases.";
    const result = decide({ reading: reading("Students who repeatedly disrupt class will sit out at recess."), passage: { ...passage, text }, doc, school, card });
    expect(result?.level).toBe("possible");
    expect(result?.checks.noOverride).toBe(false);
  });

  it("drops a clearly out-of-scope older-grade passage", () => {
    const text = "Grades 7–8 students will sit out at recess for repeated disruption.";
    expect(decide({ reading: reading("Grades 7–8 students will sit out at recess for repeated disruption."), passage: { ...passage, text }, doc, school, card })).toBeNull();
  });

  it("makes an unknown grade range possible and rejects charter schools when a card excludes them", () => {
    const unknownGrades = { ...school, gradeLow: "unknown", gradeHigh: "unknown" };
    const unknownResult = decide({ reading: reading(passage.text), passage, doc, school: unknownGrades, card });
    expect(unknownResult?.level).toBe("possible");
    expect(unknownResult?.checks.scopeOk).toBe(false);
    const noCharters = { ...card, scope: { ...card.scope, charters: false } };
    expect(decide({ reading: reading(passage.text), passage, doc, school: { ...school, charter: true }, card: noCharters })).toBeNull();
  });

  it("keeps an older-grade section out of scope when the school also serves younger grades", () => {
    const mixedSchool = { ...school, gradeHigh: "8" };
    const text = "Grades 7–8 students will sit out at recess for repeated disruption.";
    expect(decide({ reading: reading(text), passage: { ...passage, text }, doc, school: mixedSchool, card })).toBeNull();
  });

  it("keeps an older-grade section in a district handbook out of scope", () => {
    const mixedSchool = { ...school, gradeHigh: "8" };
    const districtDoc = { ...doc, cds: null, scope: "district" as const };
    const text = "Grades 7–8 students will sit out at recess for repeated disruption.";
    expect(decide({ reading: reading(text), passage: { ...passage, docId: districtDoc.id, text }, doc: districtDoc, school: mixedSchool, card })).toBeNull();
  });

  it("does not apply a grade-specific passage to a school that does not teach those grades", () => {
    const text = "Grades 6–8 students may face suspension for willful defiance.";
    const passage = { docId: doc.id, page: 1, text };
    const draft = RuleCardSchema.parse({ ...defiance, status: "draft" }); // the same rule whether or not it is on
    expect(shortlistText(doc.id, 1, text, draft)).toHaveLength(1);
    expect(decide({ reading: reading(text), passage, doc, school, card: draft })).toBeNull();
    expect(draft.status).toBe("draft");
  });

  it("does not turn a passage with both TK and a grade range into an unknown scope", () => {
    const mixed = { ...passage, text: "Grades TK–6: Students will sit out at recess after repeated disruption." };
    const result = validateReading(reading(mixed.text), mixed, doc, school, card);
    expect(result.unknownScope).toBe(false);
    expect(result.checks.scopeOk).toBe(true);
  });

  it("drops a non-conflict and a safety-only exception", () => {
    expect(decide({ reading: reading(passage.text, { verdict: "no_conflict" }), passage, doc, school, card })).toBeNull();
    expect(decide({ reading: reading(passage.text, { safetyExceptionOnly: true }), passage, doc, school, card })).toBeNull();
  });
});

describe("finding dedupe", () => {
  it("collapses repeated quotes on the same page but preserves page and school scope", () => {
    const quote = "Students who repeatedly disrupt class will sit out at recess.";
    const finding = decide({ reading: reading(quote), passage: { docId: doc.id, page: 1, text: quote }, doc, school, card })!;
    const possibleDuplicate = {
      ...finding,
      quote: `  ${quote}  `,
      level: "possible" as const,
      checks: { ...finding.checks, noOverride: false },
    };
    const otherPage = { ...finding, page: 2 };
    const otherSchool = { ...finding, cds: "99000000000002" };

    const result = dedupeFindings([finding, possibleDuplicate, otherPage, otherSchool]);
    expect(result).toHaveLength(3);
    expect(result.find((row) => row.cds === school.cds && row.page === 1)).toMatchObject({ level: "possible", checks: { noOverride: false } });
  });
});

describe("reader modes", () => {
  it("replays a saved reading without making any network call", async () => {
    let networkCalls = 0;
    const result = await readPassage(card, "sample", "sample passage", {
      recordingsDir: new URL("./recordings", import.meta.url).pathname,
      client: { messages: {
        countTokens: async () => { networkCalls += 1; return { input_tokens: 1 }; },
        create: async () => { networkCalls += 1; throw new Error("should not be called"); },
      } },
    });
    expect(result.verdict).toBe("conflict");
    expect(networkCalls).toBe(0);
  });

  it("stops before a generation call when the budget would be exceeded", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-ledger-"));
    let generationCalls = 0;
    try {
      const client = { messages: {
        countTokens: async () => ({ input_tokens: 100_000 }),
        create: async () => { generationCalls += 1; throw new Error("should be budget blocked"); },
      } };
      await expect(readPassage(card, "budget", "passage", { mode: "live", dataDir, budgetUsd: 0.01, client })).rejects.toThrow("budget guard");
      expect(generationCalls).toBe(0);
      await expect(readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("rejects model overrides without configured pricing before network calls", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-reader-model-"));
    let networkCalls = 0;
    try {
      const client = { messages: {
        countTokens: async () => { networkCalls += 1; return { input_tokens: 1 }; },
        create: async () => { networkCalls += 1; throw new Error("unsupported model must not call the API"); },
      } };
      await expect(readPassage(card, "model-override", "passage", {
        mode: "live", dataDir, budgetUsd: 1, model: "some-other-model", client,
      })).rejects.toThrow("Unsupported reader model");
      expect(networkCalls).toBe(0);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("allows only one concurrent live request to reserve the shared ledger budget", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-reader-lock-"));
    let generationCalls = 0;
    let notifyGenerationStarted!: () => void;
    const generationStarted = new Promise<void>((resolve) => { notifyGenerationStarted = resolve; });
    try {
      const client = { messages: {
        countTokens: async () => ({ input_tokens: 100 }),
        create: async () => {
          generationCalls += 1;
          notifyGenerationStarted();
          await new Promise((resolve) => setTimeout(resolve, 20));
          return { content: [{ type: "text", text: JSON.stringify(reading("Students who repeatedly disrupt class will sit out at recess.")) }], usage: { input_tokens: 100, output_tokens: 30 } };
        },
      } };
      const recordingsDir = join(dataDir, "recordings");
      const first = readPassage(card, "concurrent-one", "Students who repeatedly disrupt class will sit out at recess.", { mode: "live", dataDir, recordingsDir, budgetUsd: 1, client });
      await generationStarted;
      await expect(readPassage(card, "concurrent-two", "Students who repeatedly disrupt class will sit out at recess.", { mode: "live", dataDir, recordingsDir, budgetUsd: 1, client })).rejects.toThrow("ledger lock");
      await first;
      expect(generationCalls).toBe(1);
      expect((await readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).trim().split("\n")).toHaveLength(1);
      await expect(readFile(join(dataDir, "ai-ledger.lock"), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("never sends a shortlisted passage containing contact details", async () => {
    let networkCalls = 0;
    const result = await readPassage(card, "contact", "Students sit out at recess. Call 555-867-5309 for help.", {
      mode: "live", dataDir: "/tmp/bythebook-never-created", budgetUsd: 1,
      client: { messages: {
        countTokens: async () => { networkCalls += 1; return { input_tokens: 1 }; },
        create: async () => { networkCalls += 1; throw new Error("must not be sent"); },
      } },
    });
    expect(result.verdict).toBe("unclear");
    expect(networkCalls).toBe(0);
  });

  it("records a successful live answer with its token pricing for later replay", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-reader-live-"));
    const recordingsDir = join(dataDir, "recordings");
    const passageText = "Students who repeatedly disrupt class will sit out at recess.";
    const key = "live-fixture";
    let networkCalls = 0;
    const client = { messages: {
      countTokens: async () => ({ input_tokens: 100 }),
      create: async () => {
        networkCalls += 1;
        return { content: [{ type: "text", text: JSON.stringify(reading(passageText)) }], usage: { input_tokens: 100, output_tokens: 30 } };
      },
    } };
    try {
      const live = await readPassage(card, key, passageText, { mode: "live", dataDir, recordingsDir, budgetUsd: 1, client });
      expect(live.verdict).toBe("conflict");
      const ledger = JSON.parse((await readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).trim());
      expect(ledger).toMatchObject({ model: "claude-haiku-5-5", inputTokens: 100, outputTokens: 30, runningTotalUsd: 0.000025 });
      const replay = await readPassage(card, key, passageText, { mode: "replay", recordingsDir, client: { messages: {
        countTokens: async () => { networkCalls += 1; return { input_tokens: 1 }; },
        create: async () => { networkCalls += 1; throw new Error("replay must not call network"); },
      } } });
      expect(replay).toEqual(live);
      expect(networkCalls).toBe(1);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe("engine and public data scripts", () => {
  it("runs an explicitly selected draft card for high-school district schools", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-draft-card-"));
    const recordingsDir = join(dataDir, "recordings");
    const highSchool: School = { ...school, cds: "99000000000008", name: "Cedar Sample High School", gradeLow: "9", gradeHigh: "12", charter: true };
    const districtDoc: Doc = { ...doc, cds: null, scope: "district", title: "Cedar District Student Handbook" };
    const quote = "Students who repeatedly disrupt school activities or willfully defy school authority may receive suspension from school.";
    const passage = { docId: districtDoc.id, page: 2, text: `Student Handbook\n${quote}` };
    const { passageIdFor } = await import("@/engine/bench");
    const candidate = shortlistText(districtDoc.id, 2, passage.text, defianceCard)[0];
    const key = `${districtDoc.id}:2:${defiance.id}:${passageIdFor(candidate, defiance.id)}`;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([highSchool]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(districtDoc)}\n`);
      await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: reading(quote, { why: "The handbook lists school suspension for defiance." }) }));

      // While a draft it runs only when selected; once switched on it runs by default too.
      expect(await runEngine({ dataDir, mode: "replay", recordingsDir })).toHaveLength(defiance.status === "on" ? 1 : 0);
      const findings = await runEngine({ dataDir, mode: "replay", recordingsDir, cardIds: [defiance.id] });
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ cds: highSchool.cds, ruleId: defiance.id, level: "clear", status: "open" });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("uses cross-page teacher-only notes while replaying a draft card", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-document-override-"));
    const recordingsDir = join(dataDir, "recordings");
    const handbook: Doc = { ...doc, title: "Maple Sample Student Handbook", pages: 3 };
    const quote = "Suspension (1-3); Re-Entry Meeting with Administrator upon return Disruption/Defiance";
    const middlePage = { docId: handbook.id, page: 2, text: quote };
    const candidate = shortlistText(handbook.id, 2, quote, defianceCard)[0];
    const { passageIdFor } = await import("@/engine/bench");
    const key = `${handbook.id}:2:${defiance.id}:${passageIdFor(candidate, defiance.id)}`;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(handbook)}\n`);
      await writeFile(join(dataDir, "text", `${handbook.id}.jsonl`), [
        { docId: handbook.id, page: 1, text: "Student and family handbook" },
        middlePage,
        { docId: handbook.id, page: 3, text: "NOTE: teacher suspension permissible under EC 48910" },
      ].map((page) => JSON.stringify(page)).join("\n") + "\n");
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: reading(quote) }));

      const findings = await runEngine({ dataDir, mode: "replay", recordingsDir, cardIds: [defiance.id] });
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ level: "possible", checks: { noOverride: false } });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("runs on a small district fixture and writes schema-valid findings and public results", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-engine-"));
    const outputDir = join(dataDir, "out");
    const recordingsDir = join(dataDir, "recordings");
    const passageText = "Students who repeatedly disrupt class will sit out at recess.";
    const districtDoc: Doc = { ...doc, cds: null, scope: "district" };
    const upperSchool: School = { ...school, cds: "99000000000002", name: "Pine Sample School", gradeLow: "7", gradeHigh: "8" };
    const passage = { docId: districtDoc.id, page: 1, text: passageText };
    const key = `${districtDoc.id}:1:${card.id}:${(await import("@/engine/bench")).passageIdFor(passage, card.id)}`;
    const record = { reading: reading(passageText) };
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school, upperSchool]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(districtDoc)}\n`);
      await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), `${JSON.stringify({ page: 1, text: passageText })}\n${JSON.stringify({ page: 5, text: "Student handbook" })}\n`);
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify(record));
      const findings = await runEngine({ dataDir, mode: "replay", recordingsDir });
      expect(findings).toHaveLength(1);
      expect(findings[0].cds).toBe(school.cds);
      const built = await buildPublicData({ dataDir, outputDir, now: "2026-11-25T12:00:00.000Z" });
      expect(PublicIndexSchema.parse(built.index).counts).toEqual({ schools: 2, handbooksRead: 1, handbooksWithConflict: 1, handbooksFixed: 0 });
      const first = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${school.cds}.json`), "utf8")));
      const upper = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${upperSchool.cds}.json`), "utf8")));
      expect(first.state).toBe("findings");
      expect(upper.state).toBe("no_handbook");

      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify({ ...findings[0], level: "possible" })}\n`);
      const possibleOnly = await buildPublicData({ dataDir, outputDir, now: "2026-11-25T12:00:00.000Z" });
      expect(possibleOnly.index.counts.handbooksWithConflict).toBe(0);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("publishes district findings to dependent charters but not directly funded charters", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-charter-funding-"));
    const outputDir = join(dataDir, "out");
    const districtDoc: Doc = { ...doc, id: "fedcba9876543210", cds: null, scope: "district", title: "Maple District Student Handbook" };
    const dependent: School = { ...school, cds: "99000000000002", name: "Dependent Sample Charter", charter: true };
    const independent: School = { ...school, cds: "99000000000003", name: "Independent Sample Charter", charter: true };
    const unlisted: School = { ...school, cds: "99000000000004", name: "Unlisted Sample Charter", charter: true };
    const quote = "Students who repeatedly disrupt class will sit out at recess.";
    const passage = { docId: districtDoc.id, page: 1, text: `Student handbook\n${quote}` };
    const sourceFinding = decide({ reading: reading(quote), passage, doc: districtDoc, school, card })!;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(join(dataDir, "raw/directory"), { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school, dependent, independent, unlisted]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(districtDoc)}\n`);
      await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(sourceFinding)}\n`);
      await writeFile(join(dataDir, "raw/doc-links.jsonl"), `${JSON.stringify({ docId: districtDoc.id, scope: "district", cds: [dependent.cds], districtCds: school.districtCds })}\n`);
      await writeFile(join(dataDir, "raw/directory/pubschls-2026-11-25.txt"), [
        "CDSCode\tFundingType",
        `${dependent.cds}\tLocally funded`,
        `${independent.cds}\tDirectly funded`,
        `${unlisted.cds}\tLocally funded`,
      ].join("\n"));

      await buildPublicData({ dataDir, outputDir, now: "2026-11-25T12:00:00.000Z" });
      const dependentResult = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${dependent.cds}.json`), "utf8")));
      const independentResult = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${independent.cds}.json`), "utf8")));
      const unlistedResult = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${unlisted.cds}.json`), "utf8")));
      expect(dependentResult).toMatchObject({
        state: "findings",
        docs: [expect.objectContaining({ id: districtDoc.id, scope: "district" })],
        findings: [expect.objectContaining({ cds: dependent.cds, docId: districtDoc.id, level: "clear" })],
      });
      expect(independentResult).toMatchObject({ state: "no_handbook", docs: [], findings: [] });
      expect(unlistedResult).toMatchObject({ state: "no_handbook", docs: [], findings: [] });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("uses the last append-only document record for a repeated ID", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-latest-doc-"));
    const recordingsDir = join(dataDir, "recordings");
    const passageText = "Students who repeatedly disrupt class will sit out at recess.";
    const outdated = { ...doc, title: "Meeting minutes" };
    const current = { ...doc, title: "Student Handbook" };
    const passage = { docId: current.id, page: 1, text: passageText };
    const key = `${current.id}:1:${card.id}:${(await import("@/engine/bench")).passageIdFor(passage, card.id)}`;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(outdated)}\n${JSON.stringify(current)}\n`);
      await writeFile(join(dataDir, "text", `${current.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: reading(passageText) }));
      expect(await runEngine({ dataDir, mode: "replay", recordingsDir })).toHaveLength(1);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("keeps old findings when a current document fails the handbook filter", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-filtered-doc-"));
    const oldFinding = decide({ reading: reading("Students who repeatedly disrupt class will sit out at recess."), passage: { docId: doc.id, page: 1, text: "Students who repeatedly disrupt class will sit out at recess." }, doc, school, card })!;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify({ ...doc, title: "Meeting minutes" })}\n`);
      await writeFile(join(dataDir, "text", `${doc.id}.jsonl`), `${JSON.stringify({ page: 1, text: "Monthly meeting minutes and agenda." })}\n`);
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(oldFinding)}\n`);
      expect(await runEngine({ dataDir, mode: "replay" })).toEqual([]);
      expect((await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim()).toBe(JSON.stringify(oldFinding));
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("preserves findings and predictions for documents excluded from a partial run", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-partial-engine-"));
    const recordingsDir = join(dataDir, "recordings");
    const passageText = "Students who repeatedly disrupt class will sit out at recess.";
    const otherDoc = { ...doc, id: "fedcba9876543210" };
    const otherFinding = decide({ reading: reading(passageText), passage: { docId: otherDoc.id, page: 1, text: passageText }, doc: otherDoc, school, card })!;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(doc)}\n`);
      await writeFile(join(dataDir, "text", `${doc.id}.jsonl`), `${JSON.stringify({ page: 1, text: passageText })}\n${JSON.stringify({ page: 5, text: "Student handbook" })}\n`);
      const passage = { docId: doc.id, page: 1, text: passageText };
      const key = `${doc.id}:1:${card.id}:${(await import("@/engine/bench")).passageIdFor(passage, card.id)}`;
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: reading(passageText, { verdict: "no_conflict", isPunishment: false }) }));
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(otherFinding)}\n`);
      await writeFile(join(dataDir, "bench-predictions.jsonl"), `${JSON.stringify({ passageId: "preserved", docId: otherDoc.id, page: 1, ruleId: card.id, prediction: "clear" })}\n`);

      const findings = await runEngine({ dataDir, mode: "replay", recordingsDir, docIds: [doc.id] });
      expect(findings).toEqual([]);
      expect((await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line).docId)).toEqual([otherDoc.id]);
      const savedPredictions = (await readFile(join(dataDir, "bench-predictions.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
      expect(savedPredictions).toEqual(expect.arrayContaining([
        expect.objectContaining({ docId: otherDoc.id, passageId: "preserved", prediction: "clear" }),
        expect.objectContaining({ docId: doc.id, prediction: "none" }),
      ]));
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("samples blank labels and reports the frozen/dev bench without inventing labels", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-bench-data-"));
    const outputDir = await mkdtemp(join(tmpdir(), "bythebook-bench-output-"));
    const labelsPath = join(outputDir, "to-label.csv");
    const recordingsDir = join(dataDir, "recordings");
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(recordingsDir, { recursive: true });
      const passageText = "Students who repeatedly disrupt class will sit out at recess.";
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(doc)}\n`);
      await writeFile(join(dataDir, "text", `${doc.id}.json`), JSON.stringify([{ page: 1, text: passageText }, { page: 5, text: "Student handbook" }]));
      const passage = { docId: doc.id, page: 1, text: passageText };
      const key = `${doc.id}:1:${card.id}:${(await import("@/engine/bench")).passageIdFor(passage, card.id)}`;
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: reading(passageText) }));
      await runEngine({ dataDir, mode: "replay", recordingsDir });
      const sampled = await sampleForLabels({ dataDir, outputPath: labelsPath, count: 1, seed: 4 });
      expect(sampled).toMatchObject({ selected: 1, dev: 1, frozen: 0 });
      let csv = await readFile(labelsPath, "utf8");
      expect(csv).toContain("passageId,docId,page,text,label,labeler,date");
      expect(csv).toMatch(/,"","",""$/m);
      const [predictionLine] = (await readFile(join(dataDir, "bench-predictions.jsonl"), "utf8")).trim().split("\n");
      const prediction = JSON.parse(predictionLine) as { prediction: string };
      expect(prediction.prediction).toBe("clear");
      csv = csv.replace(/,"","",""/, ',"conflict","Sample reviewer","2026-11-25"');
      await writeFile(labelsPath, csv);
      const metrics = await runBench({ labelsPath, predictionsPath: join(dataDir, "bench-predictions.jsonl") });
      expect(metrics[0]).toMatchObject({ group: "dev", labeled: 1, precision: 1, recall: 1 });
      expect(metrics[1]).toMatchObject({ group: "frozen", labeled: 0, precision: null, recall: null });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});

describe("a district file's finding at each school keeps that school's own level (law fix, Nov 29)", () => {
  it("a middle school's grade-6-only 'possible' does not turn the elementary school's 'clear' into 'possible'", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-own-level-"));
    const outputDir = join(dataDir, "out");
    const districtDoc: Doc = { ...doc, id: "fedcba9876543210", cds: null, scope: "district", title: "Maple District Student Handbook" };
    const middle: School = { ...school, cds: "99000000000002", name: "Maple Sample Middle School", gradeLow: "6", gradeHigh: "8" };
    // A K-8 school of the same district with no finding of its own: it gets copies, and the middle school's grade-6 note
    // is about that school's grades, so the elementary school's copy wins.
    const k8: School = { ...school, cds: "99000000000003", name: "Maple Sample K-8 School", gradeLow: "K", gradeHigh: "8" };
    // A real sentence (doc c1226f5456bcc240).
    const quote = "Examples of consequences may be: • Time out at recess or in office for reflection";
    const passage = { docId: districtDoc.id, page: 1, text: `Student handbook\n${quote}` };
    const elementaryFinding = decide({ reading: reading(quote), passage, doc: districtDoc, school, card })!;
    const middleFinding = decide({ reading: reading(quote), passage, doc: districtDoc, school: middle, card })!;
    expect(elementaryFinding.level).toBe("clear");
    expect(middleFinding.level).toBe("possible");
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school, middle, k8]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(districtDoc)}\n`);
      await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(elementaryFinding)}\n${JSON.stringify(middleFinding)}\n`);
      await buildPublicData({ dataDir, outputDir, now: "2026-11-25T12:00:00.000Z" });
      const level = async (cds: string) => SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${cds}.json`), "utf8"))).findings.map((f) => f.level);
      expect(await level(school.cds)).toEqual(["clear"]);
      expect(await level(middle.cds)).toEqual(["possible"]);
      expect(await level(k8.cds)).toEqual(["clear"]);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("a middle school with no finding of its own gets the elementary school's 'clear' copy as 'possible' with the grade 6 note (review B1)", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-copy-grades-"));
    const outputDir = join(dataDir, "out");
    const districtDoc: Doc = { ...doc, id: "fedcba9876543211", cds: null, scope: "district", title: "Maple District Student Handbook" };
    const middle: School = { ...school, cds: "99000000000002", name: "Maple Sample Middle School", gradeLow: "6", gradeHigh: "8" };
    const quote = "Examples of consequences may be: • Time out at recess or in office for reflection";
    const passage = { docId: districtDoc.id, page: 1, text: `Student handbook\n${quote}` };
    const elementaryFinding = decide({ reading: reading(quote), passage, doc: districtDoc, school, card })!;
    expect(elementaryFinding.level).toBe("clear");
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school, middle]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(districtDoc)}\n`);
      await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(elementaryFinding)}\n`);
      await buildPublicData({ dataDir, outputDir, now: "2026-11-25T12:00:00.000Z" });
      const found = async (cds: string) => SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${cds}.json`), "utf8"))).findings;
      expect((await found(school.cds)).map((f) => f.level)).toEqual(["clear"]);
      const [copy] = await found(middle.cds);
      expect(copy.level).toBe("possible");
      expect(copy.note).toBe(card.maybeWhenOnlyGrades?.note);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
