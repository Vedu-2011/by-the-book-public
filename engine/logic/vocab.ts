// The small fixed vocabulary of the logic check (docs/LOGIC.md). The reader fills these slots from one passage;
// the checker reasons only over these values, never over free text.

/** What the handbook rule does to the student (slot "consequence"). */
export const CONSEQUENCES = [
  "recess_lost", // loses, misses, shortens or sits out recess; detention, bench time or make-up work during recess
  "recess_changed", // still gets recess, but in a changed or supervised form ("structured recess", "alternative recess")
  "lunch_recess_lost", // loses a lunch or noon period that the words do not call recess on its own
  "suspension", // suspended from school (the word "suspension" with no mention of a class or teacher)
  "class_removal", // removed from one class by the teacher (a teacher suspension from class)
  "expulsion_recommend", // recommended for expulsion
  "other", // any other consequence
] as const;

/** Whether the handbook makes the school do it, lets staff do it, says it will not happen, or only defines a term. */
export const FORCES = ["required", "allowed", "forbidden", "defines_only"] as const;

/** Why the consequence happens (slot "reason"; several may be stated). */
export const REASONS = ["misbehavior", "defiance", "incomplete_work", "safety_threat", "serious_harm", "medical", "other"] as const;

/** Limits the handbook puts on its own rule (slot "condition"; several may be stated). */
export const CONDITIONS = ["safety_threat_only", "serious_harm_only", "parent_consent", "iep_team", "student_choice", "as_law_allows", "other"] as const;

/** The acts a made-up student in a test case can have done (the checker's "behavior"). */
export const BEHAVIORS = ["misbehavior", "defiance", "incomplete_work", "safety_threat", "serious_harm", "medical", "other"] as const;

export type Consequence = (typeof CONSEQUENCES)[number];
export type Force = (typeof FORCES)[number];
export type Reason = (typeof REASONS)[number];
export type Condition = (typeof CONDITIONS)[number];
export type Behavior = (typeof BEHAVIORS)[number];

/** Grades as numbers: TK/PK = -1, K = 0, then 1–12. */
export const GRADE_MIN = -1;
export const GRADE_MAX = 12;
export const GRADE_BANDS: ReadonlyArray<readonly [number, number]> = [[-1, 5], [6, 8], [9, 12]];

export const gradeName = (grade: number) => (grade === -1 ? "TK" : grade === 0 ? "kindergarten" : `grade ${grade}`);

/** Plain words for a made-up student's act, used in test cases (built from the slot value only). */
export const BEHAVIOR_WORDS: Record<Behavior, string> = {
  misbehavior: "broke a class rule (for example, talking out of turn) and put no one in danger",
  defiance: "disrupted class or refused a teacher's direction, and did nothing else",
  incomplete_work: "did not finish a schoolwork assignment",
  safety_threat: "was an immediate threat to someone's physical safety",
  serious_harm: "caused, or was likely to cause, serious physical harm to someone",
  medical: "had a medical reason (an injury or illness)",
  other: "broke a school rule of another kind (for example, a dress or device rule)",
};

export const CONSEQUENCE_WORDS: Record<Consequence, string> = {
  recess_lost: "loses recess (or spends it in detention)",
  recess_changed: "gets recess only in a changed or supervised form",
  lunch_recess_lost: "loses the lunch or noon break",
  suspension: "is suspended from school",
  class_removal: "is removed from the class by the teacher",
  expulsion_recommend: "is recommended for expulsion",
  other: "gets another consequence",
};
