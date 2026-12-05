// Minnesota: a handbook glossary that DEFINES recess detention and restates § 121A.611's own limits next to it follows
// the law, so it is not a conflict. All text below is made up in the style of the hand-checked handbooks.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RuleCardSchema } from "@/lib/schema";
import { restatesLaw } from "@/engine/validate";

const card = RuleCardSchema.parse(JSON.parse(readFileSync("engine/cards/mn-recess.json", "utf8")));
const filler = "Families can read the full attendance and transportation policies on the district website. ".repeat(3);

describe("mn-recess restatesLaw", () => {
  it("drops a 'means' definition when the same paragraph lists the harm and consent limits (SoWashCo style)", () => {
    const quote = '"Recess detention" means keeping a student out of a scheduled recess period as a consequence for behavior.';
    const passage = `${quote} If recess detention is used, staff will try to reach a parent the same day. Staff will not use recess detention for incomplete schoolwork. It may be used only when a student is likely to cause serious physical harm to others or when a parent specifically consents.`;
    expect(restatesLaw(quote, passage, `${filler}${passage}${filler}`, card)).toBe(true);
  });

  it("drops a dash glossary entry whose limits continue on the next page (Saint Paul style)", () => {
    const quote = "Recess Detention – Taking away recess from a student as an intervention or a disciplinary response.";
    const passage = `Glossary. ${quote}`;
    const nextPage = " Recess detention is not allowed unless the student may cause physical harm, a family member agrees, or the IEP team decides it fits the student. Recess may never be taken away because of incomplete schoolwork.";
    expect(restatesLaw(quote, passage, `${filler}${passage}${nextPage}${filler}`, card)).toBe(true);
  });

  it("keeps a definition with no limits nearby (only one limit word, or the limits are pages away)", () => {
    const quote = "Recess detention means a student spends recess in the office as a consequence for breaking rules.";
    expect(restatesLaw(quote, quote, `${filler}${quote} Staff may also call home about physical harm.${filler}`, card)).toBe(false);
    const far = `${quote}${" Lunch is served at noon in the cafeteria.".repeat(40)} Only for physical harm, with specific consent of a parent, or by the IEP team.`;
    expect(restatesLaw(quote, quote, far, card)).toBe(false);
  });

  it("drops the next sentence of the same definition paragraph too (the parent-notice line)", () => {
    const quote = "When recess detention is assigned, the school must try to notify a parent or guardian within 24 hours.";
    const passage = `"Recess detention" means keeping a student out of a scheduled recess period as a consequence for behavior. ${quote} It may be used only when a student is likely to cause serious physical harm or when a parent specifically consents.`;
    expect(restatesLaw(quote, passage, passage, card)).toBe(true);
  });

  it("keeps a missed-work quote even right beside a definition and the limits (Hancock style stays clear, § 121A.611(d))", () => {
    const quote = "Catch-up: students may be kept in from recess to finish missed assignments and projects.";
    const passage = `"Recess detention" means keeping a student out of recess as a consequence. ${quote} Recess detention is allowed only for physical harm, specific parent consent, or an IEP team decision.`;
    expect(restatesLaw(quote, passage, passage, card)).toBe(false);
  });

  it("keeps an incomplete-schoolwork consequence beside a definition, but drops the law's own ban on it (codex P1)", () => {
    const definition = '"Recess detention" means keeping a student out of a scheduled recess period as a consequence for behavior. It may be used only when a student is likely to cause serious physical harm or when a parent specifically consents.';
    const consequence = "Incomplete schoolwork may result in a student losing recess time.";
    expect(restatesLaw(consequence, `${definition} ${consequence}`, `${definition} ${consequence}`, card)).toBe(false);
    const ban = "The school will not use recess detention based on incomplete schoolwork.";
    expect(restatesLaw(ban, `${definition} ${ban}`, `${definition} ${ban}`, card)).toBe(true);
    const glossaryBan = "It is prohibited to withhold recess because a student has incomplete schoolwork.";
    expect(restatesLaw(glossaryBan, `${definition} ${glossaryBan}`, `${definition} ${glossaryBan}`, card)).toBe(true);
    // Another negation is not the ban (codex P1, round 2): kept.
    const other = "Students who have incomplete schoolwork may not go outside and will stay in from recess.";
    expect(restatesLaw(other, `${definition} ${other}`, `${definition} ${other}`, card)).toBe(false);
    const other2 = "Students may not complete incomplete schoolwork during recess.";
    expect(restatesLaw(other2, `${definition} ${other2}`, `${definition} ${other2}`, card)).toBe(false);
  });

  it("keeps a plain consequence beside the limits when nothing defines recess detention", () => {
    const quote = "Students who break playground rules will lose their afternoon recess.";
    const passage = `${quote} Recess detention is allowed only for physical harm, specific parent consent, or an IEP team decision.`;
    expect(restatesLaw(quote, passage, passage, card)).toBe(false);
  });
});
