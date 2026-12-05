// The states the site covers, and how a school or district id says which state it is in. Pure; no file reads.
// California ids are the 14-digit CDS code (district: 7 digits). Illinois ids are ISBE's 15-character RCDTS code
// (Region 2 + County 3 + District 4 + Type 2 + School 4; districts can carry a letter, charters end in C), and the
// district id is the 11-character RCDT (docs/states/il.md → "Import"). Minnesota ids are 14 digits like California's
// (docs/states/mn.md), so a bare id never says "Minnesota": its pages live under /mn. Oklahoma ids are OSDE's
// "<county>-<district>:<site>" (01-C019:105; district 01-C019, docs/states/ok.md).

export type StateCode = "CA" | "IL" | "MN" | "OK";
/** Every state with its own part of the site (/il, /mn, /ok); California has the site's original pages. */
export type OtherState = Exclude<StateCode, "CA">;

export interface StateInfo {
  code: StateCode;
  /** Message key for the state's name ("states.CA"). */
  nameKey: string;
  /** Where the state's own pages live: "" for California (the site's original pages), "/il" for Illinois, … */
  base: string;
}

export const STATES: readonly StateInfo[] = [
  { code: "CA", nameKey: "states.CA", base: "" },
  { code: "IL", nameKey: "states.IL", base: "/il" },
  { code: "MN", nameKey: "states.MN", base: "/mn" },
  { code: "OK", nameKey: "states.OK", base: "/ok" },
];

export const OTHER_STATES: readonly OtherState[] = ["IL", "MN", "OK"];

const CA_SCHOOL = /^\d{14}$/;
export const IL_SCHOOL = /^\d{8}[0-9A-Z]\d{5}[0-9A-Z]$/;
export const IL_DISTRICT = /^\d{8}[0-9A-Z]\d{2}$/;
export const MN_SCHOOL = /^\d{14}$/;
export const OK_SCHOOL = /^\d{2}-[A-Z]\d{3}:\d{3}$/;
export const OK_DISTRICT = /^\d{2}-[A-Z]\d{3}$/;

/** The shape of a school id, and of a district id, in each state's own part of the site. */
export const SCHOOL_ID: Record<OtherState, RegExp> = { IL: IL_SCHOOL, MN: MN_SCHOOL, OK: OK_SCHOOL };
export const DISTRICT_ID: Record<OtherState, RegExp> = { IL: IL_DISTRICT, MN: MN_SCHOOL, OK: OK_DISTRICT };

export function stateInfo(code: StateCode): StateInfo {
  return STATES.find((s) => s.code === code) ?? STATES[0];
}

/**
 * Which state a bare school id belongs to, or null when it is neither shape. Only California and Illinois: a Minnesota
 * id looks like a California one, so Minnesota and Oklahoma schools are always found through their own /mn and /ok paths.
 */
export function stateOfSchoolId(id: string): "CA" | "IL" | null {
  if (CA_SCHOOL.test(id)) return "CA";
  if (IL_SCHOOL.test(id)) return "IL";
  return null;
}

/** A school's page, in its own state's part of the site (not yet in a language: pass it through href()). */
export function schoolPath(state: StateCode, id: string): string {
  return `${stateInfo(state).base}/school/${id}`;
}

export function districtPath(state: StateCode, id: string): string {
  return `${stateInfo(state).base}/district/${id}`;
}

/** The state a rule card covers ("CA", "IL", "MN", "OK"); cards from before v2 name none and are California's. */
export function cardState(card: { jurisdiction?: string }): StateCode | null {
  const j = (card.jurisdiction ?? "CA").toUpperCase();
  return STATES.find((s) => s.code === j)?.code ?? null;
}
