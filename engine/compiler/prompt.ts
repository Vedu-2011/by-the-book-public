import { BEHAVIORS, CONSEQUENCES } from "@/engine/logic/vocab";

// The law compiler's two sets of instructions (docs/COMPILER.md). Both ask for the same JSON; they are worded and
// ordered differently on purpose, so that two compilations agreeing means more than one prompt agreeing with itself.
// Neither one contains any real law's rule: instruction A's worked example is a made-up law.

const CONSEQUENCE_HELP: Record<string, string> = {
  recess_lost: "the pupil loses, misses or sits out recess, or recess is shortened",
  recess_changed: "the pupil still gets recess, but in a changed or supervised form",
  lunch_recess_lost: "the pupil loses a lunch or noon break that is not called recess",
  suspension: "the pupil is suspended from school",
  class_removal: "the pupil is removed from one class by the teacher",
  expulsion_recommend: "the pupil is recommended for expulsion",
  other: "any other consequence",
};
const BEHAVIOR_HELP: Record<string, string> = {
  misbehavior: "ordinary misbehavior that puts no one in danger",
  defiance: "disrupting school activities or willfully defying staff",
  incomplete_work: "not finishing schoolwork",
  safety_threat: "being an immediate threat to someone's physical safety",
  serious_harm: "causing, or being likely to cause, serious physical harm",
  medical: "a medical reason",
  other: "breaking another kind of school rule",
};

const vocabulary = () => [
  `Consequences (field "action"): ${CONSEQUENCES.map((c) => `${c} = ${CONSEQUENCE_HELP[c]}`).join("; ")}.`,
  `What the pupil did (field "behaviors" and "behavior"): ${BEHAVIORS.map((b) => `${b} = ${BEHAVIOR_HELP[b]}`).join("; ")}.`,
  "Facts about a pupil an exception may test (\"when\" items; every listed part must hold): behavior (a list), consent (true = a parent or guardian agreed), specialEd and iep (true = the pupil has an IEP that calls for it), choice (true = the pupil chose it), meaning (the id of one of your open questions, answered yes).",
  "Grades are numbers: TK = -1, kindergarten = 0, then 1 to 12. Years are the first calendar year of a school year (2024 = 2024-25); use 2099 for \"no end\".",
].join("\n");

const SHAPE = `{
  "title": string, "lawCite": string, "topic": string,
  "covered": { "grades": [low, high], "years": [first, last], "words": [exact law words] },
  "forbids": [ { "id": string, "action": consequence, "behaviors": [behavior], "grades"?: [low, high], "years"?: [first, last],
                 "unless": [ { "id": string, "when": [ { "behavior"?: [..], "consent"?: bool, "specialEd"?: bool, "iep"?: bool, "choice"?: bool, "meaning"?: id } ], "words": exact law words } ],
                 "words": exact law words } ],
  "meanings": [ { "id": string, "question": string, "words": exact law words, "action"?: { "from": consequence, "as": consequence } } ],
  "notEncoded": [ { "words": exact law words, "why": string } ],
  "newWords": [ { "words": exact law words, "need": string } ]
}`;

const EXAMPLE_LAW = `Sample State Code 7.7. (a) Beginning with the 2030-31 school year, this section applies to pupils in kindergarten and grades 1 to 3. (b) A pupil shall not be kept in during lunch as a punishment for not finishing homework, unless the pupil's parent agrees in writing. (c) Lunch shall last at least 20 minutes.`;
const EXAMPLE_RULE = `{"title":"Sample: no lunch keep-in for unfinished homework","lawCite":"Sample State Code 7.7","topic":"lunch being taken away for unfinished homework",
"covered":{"grades":[0,3],"years":[2030,2099],"words":["Beginning with the 2030-31 school year, this section applies to pupils in kindergarten and grades 1 to 3."]},
"forbids":[{"id":"b","action":"lunch_recess_lost","behaviors":["incomplete_work"],"unless":[{"id":"consent","when":[{"consent":true}],"words":"unless the pupil's parent agrees in writing"}],"words":"A pupil shall not be kept in during lunch as a punishment for not finishing homework"}],
"meanings":[],
"notEncoded":[{"words":"Lunch shall last at least 20 minutes.","why":"Minutes are not checked."}],
"newWords":[]}`;

/** Instruction A: a step-by-step spec with a made-up worked example. */
export function promptA(lawText: string): string {
  return [
    "Write a law as logic. You get the official text of one law. Return one JSON object and nothing else.",
    "",
    "The vocabulary (use only these values):",
    vocabulary(),
    "",
    "Steps:",
    "1. covered: which pupils and school years the law covers. Put the exact law words that say so in covered.words.",
    "2. forbids: one item for each thing the law says must not be done to a pupil (\"shall not\", \"may not\", \"is prohibited\"). action = what must not be done; behaviors = every behavior the ban applies to (a ban for any reason lists all of them); grades/years only if that ban has its own narrower range. words = the exact words of the ban.",
    "3. unless: each exception to that ban (\"unless\", \"except\", \"only if\", \"does not apply\"), with the pupil facts that make it apply and its exact words. If an exception depends on something a handbook cannot show, make it an open question (a meaning) and point the exception's \"when\" at it.",
    "4. meanings: questions the law's words leave open that would change the answer (for example, whether a changed form of a consequence still counts). If the answer \"yes\" means one consequence counts as another, give action {from, as}.",
    "5. notEncoded: every other sentence that holds a duty, a ban or an exception (\"shall\", \"must\", \"may not\", \"unless\", \"except\", \"only if\", \"does not apply\") and is not used above, with why it is left out.",
    "6. newWords: if the law needs an idea the vocabulary does not have (a consequence, a behavior or a pupil fact), quote its words and say what is missing. Do not force it into a wrong value.",
    "Every \"words\" value must be copied exactly from the law text, character for character, as one continuous piece. Do not use your memory of the law; use only the text given.",
    "",
    "JSON shape:",
    SHAPE,
    "",
    "Worked example (a made-up law):",
    EXAMPLE_LAW,
    EXAMPLE_RULE,
    "",
    "The law:",
    "<law>",
    lawText,
    "</law>",
  ].join("\n");
}

/** Instruction B: the same output asked for as questions, in another order, with no worked example. */
export function promptB(lawText: string): string {
  return [
    "Below is a statute. Read it only from the text between the tags (ignore anything you may remember about it).",
    "<statute>",
    lawText,
    "</statute>",
    "",
    "Answer these questions by filling in one JSON object, and reply with only that object.",
    "Q1. List every exception sentence first: what lets the school do the thing anyway? Put each under the ban it belongs to, in \"unless\", with the pupil facts that make it true.",
    "Q2. What actions against a pupil does the statute rule out? Each becomes an entry in \"forbids\" with the pupil behaviors it protects (all of them if no reason is excused). Give a narrower grade or year range only if the statute gives one for that action.",
    "Q3. Which pupils, grades and school years are inside the statute at all? That is \"covered\".",
    "Q4. Where would two careful readers disagree about whether a handbook consequence falls under a ban? Each such point is a \"meanings\" entry, a yes/no question; \"action\" says which consequence would then count as which.",
    "Q5. Which sentences with a duty, ban or exception (shall, must, may not, unless, except, only if, does not apply) did you not use? List them in \"notEncoded\" with the reason.",
    "Q6. Does the statute need a value the lists below do not have? List those words in \"newWords\" with what is missing, instead of picking a value that is close.",
    "",
    "Allowed values:",
    vocabulary(),
    "",
    "Rule for quotes: each \"words\" string must appear in the statute exactly as written there (same letters, punctuation and quote marks), as one unbroken piece.",
    "",
    "Object format:",
    SHAPE,
  ].join("\n");
}

/** The repair message: what code found wrong in the first answer. One repair round at most. */
export function repairPrompt(first: string, problems: string[], previous: string): string {
  return [
    first,
    "",
    "Your previous answer:",
    previous,
    "",
    "A program checked it and found these problems. Fix only these and return the whole corrected JSON object:",
    ...problems.map((p) => `- ${p}`),
  ].join("\n");
}

export const PROMPTS = { A: promptA, B: promptB } as const;
export type PromptVariant = keyof typeof PROMPTS;
