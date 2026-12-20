// The logic check's test-case lines and open questions are built in English from fixed templates
// (engine/logic/testcase.ts, engine/logic/vocab.ts, engine/check/logic.ts, engine/logic/rules/*.json). On /es each line
// is matched to its template and rebuilt in Spanish from the same slot words. A line that matches no template stays
// English and is marked lang="en". Law citations stay as written.
import { BEHAVIOR_WORDS, CONSEQUENCE_WORDS } from "@/engine/logic/vocab";
import { getLang, type Lang } from "@/lib/ui/i18n";

export interface LangText {
  text: string;
  lang: Lang;
}

const BEHAVIOR_ES: Readonly<Record<string, string>> = {
  [BEHAVIOR_WORDS.misbehavior]: "rompió una regla de la clase (por ejemplo, hablar sin turno) y no puso a nadie en peligro",
  [BEHAVIOR_WORDS.defiance]: "interrumpió la clase o no siguió una indicación del maestro, y nada más",
  [BEHAVIOR_WORDS.incomplete_work]: "no terminó una tarea escolar",
  [BEHAVIOR_WORDS.safety_threat]: "fue una amenaza inmediata para la seguridad física de alguien",
  [BEHAVIOR_WORDS.serious_harm]: "causó, o probablemente iba a causar, un daño físico grave a alguien",
  [BEHAVIOR_WORDS.medical]: "tenía una razón médica (una lesión o enfermedad)",
  [BEHAVIOR_WORDS.other]: "rompió otro tipo de regla escolar (por ejemplo, de vestimenta o de aparatos)",
};

const CONSEQUENCE_ES: Readonly<Record<string, string>> = {
  [CONSEQUENCE_WORDS.recess_lost]: "pierde el recreo (o lo pasa castigado)",
  [CONSEQUENCE_WORDS.recess_changed]: "solo tiene recreo en una forma cambiada o supervisada",
  [CONSEQUENCE_WORDS.lunch_recess_lost]: "pierde el descanso del almuerzo o del mediodía",
  [CONSEQUENCE_WORDS.suspension]: "es suspendido de la escuela",
  [CONSEQUENCE_WORDS.class_removal]: "es sacado de la clase por el maestro",
  [CONSEQUENCE_WORDS.expulsion_recommend]: "es recomendado para expulsión",
  [CONSEQUENCE_WORDS.other]: "recibe otra consecuencia",
};

// engine/logic/testcase.ts FORCE_WORDS
const FORCE_ES: Readonly<Record<string, string>> = {
  "says this happens": "dice que esto pasa",
  "says this may happen": "dice que esto puede pasar",
  "says this will not happen": "dice que esto no pasará",
  "only defines it": "solo lo define",
};

// The assumption's quoted force value ("may happen", or the raw slot value).
const FORCE_VALUE_ES: Readonly<Record<string, string>> = {
  "may happen": "puede pasar",
  required: "debe pasar",
  forbidden: "no pasará",
  defines_only: "solo lo define",
};

// engine/check/logic.ts DIM_QUESTIONS + every engine/logic/rules/*.json meanings question.
const QUESTION_ES: Readonly<Record<string, string>> = {
  "whether the handbook says this must happen, may happen, or only defines a word":
    "si el manual dice que esto debe pasar, que puede pasar, o solo define una palabra",
  "what the consequence is for (ordinary misbehavior, a safety threat, or a medical reason)":
    "para qué es la consecuencia (mala conducta común, una amenaza a la seguridad o una razón médica)",
  "which grades the rule is for": "para qué grados es la regla",
  "which school year the handbook is for": "para qué año escolar es el manual",
  "whether recess in a changed or supervised form still counts as being denied recess":
    "si un recreo en forma cambiada o supervisada todavía cuenta como quitar el recreo",
  "whether recess in a changed or supervised form, not chosen by the student, still keeps the student from participating in recess":
    "si un recreo en forma cambiada o supervisada, que el estudiante no eligió, todavía le impide participar en el recreo",
  "whether recess in a changed form, not chosen by the student, counts as recess detention":
    "si un recreo en forma cambiada, que el estudiante no eligió, cuenta como castigo durante el recreo",
  "whether play time in a changed or supervised form still counts as play time":
    "si el tiempo de juego en forma cambiada o supervisada todavía cuenta como tiempo de juego",
  "whether the lunch or noon break named here includes recess time":
    "si el descanso del almuerzo o del mediodía que se nombra aquí incluye tiempo de recreo",
  "whether the lunch or noon break named here is one of the recess periods":
    "si el descanso del almuerzo o del mediodía que se nombra aquí es uno de los recreos",
  "whether the lunch or noon break named here is a scheduled recess period":
    "si el descanso del almuerzo o del mediodía que se nombra aquí es un recreo en el horario",
  "whether the lunch or noon break named here includes play time":
    "si el descanso del almuerzo o del mediodía que se nombra aquí incluye tiempo de juego",
  "whether a student who caused or may cause serious harm is still an immediate threat when recess is taken":
    "si un estudiante que causó o puede causar un daño grave sigue siendo una amenaza inmediata cuando se le quita el recreo",
  "whether a student who caused or may cause serious harm is still an immediate threat when play time is taken":
    "si un estudiante que causó o puede causar un daño grave sigue siendo una amenaza inmediata cuando se le quita el tiempo de juego",
  "whether an immediate safety threat means the student is likely to cause serious physical harm":
    "si una amenaza inmediata a la seguridad significa que el estudiante probablemente causará un daño físico grave",
  "whether a consequence the handbook gives for a reason it does not call misbehavior (weather, a schedule, a student's request) is a form of discipline":
    "si una consecuencia que el manual da por una razón que no llama mala conducta (el clima, un horario, lo que pidió el estudiante) es una forma de disciplina",
  'whether the handbook\'s own words "as the law allows" (or "when legally authorized") still leave this consequence in place':
    "si las propias palabras del manual «según lo permita la ley» (o «cuando la ley lo autorice») todavía dejan esta consecuencia en pie",
  'whether the handbook\'s own words "as the law allows" (or "in accordance with state law") still leave this consequence in place':
    "si las propias palabras del manual «según lo permita la ley» (o «de acuerdo con la ley estatal») todavía dejan esta consecuencia en pie",
  "whether this school's grade 6 is part of a middle school (or a grade 6–12 school) and gets physical education under Section 51222":
    "si el 6.º grado de esta escuela es parte de una secundaria (o de una escuela de 6.º a 12.º grado) y recibe educación física según la Sección 51222",
};

const FIXED_ES: Readonly<Record<string, string>> = {
  "The handbook does not say what the consequence is for; this case takes ordinary misbehavior.":
    "El manual no dice para qué es la consecuencia; este caso toma mala conducta común.",
  "The parent consented.": "El padre o la madre dio su permiso.",
};

/** engine/logic/vocab.ts gradeName in Spanish ("TK", "kindergarten", "grade N"). */
export function gradeEs(grade: string): string | null {
  if (grade === "TK") return "TK";
  if (grade === "kindergarten") return "kínder";
  const m = /^grade (\d{1,2})$/.exec(grade);
  return m ? `${m[1]}.º grado` : null;
}

type Template = readonly [RegExp, (m: RegExpExecArray) => string | null];

const TEMPLATES: readonly Template[] = [
  [
    /^A student in (TK|kindergarten|grade \d{1,2}) (.+)\.$/,
    (m) => {
      const grade = gradeEs(m[1]);
      const act = BEHAVIOR_ES[m[2]];
      return grade && act ? `Un estudiante de ${grade} ${act}.` : null;
    },
  ],
  [
    /^The handbook (.+?): the student (.+)\.$/,
    (m) => (FORCE_ES[m[1]] && CONSEQUENCE_ES[m[2]] ? `El manual ${FORCE_ES[m[1]]}: el estudiante ${CONSEQUENCE_ES[m[2]]}.` : null),
  ],
  [/^(.+) does not allow this, and none of its exceptions fits this student\.$/, (m) => `${m[1]} no permite esto, y ninguna de sus excepciones aplica a este estudiante.`],
  [/^(.+) does not allow this, and it has no exception for it\.$/, (m) => `${m[1]} no permite esto, y no tiene ninguna excepción para ello.`],
  [
    /^The handbook does not say whether this must or may happen; this case takes "(.+)"\.$/,
    (m) => (FORCE_VALUE_ES[m[1]] ? `El manual no dice si esto debe o puede pasar; este caso toma «${FORCE_VALUE_ES[m[1]]}».` : null),
  ],
  [
    /^The handbook rule does not name grades; this case takes (TK|kindergarten|grade \d{1,2})\.$/,
    (m) => {
      const grade = gradeEs(m[1]);
      return grade ? `La regla del manual no nombra grados; este caso toma ${grade}.` : null;
    },
  ],
  [
    /^This case takes "yes" on an open question: (.+)\.$/,
    (m) => (QUESTION_ES[m[1]] ? `Este caso responde «sí» a una pregunta abierta: ${QUESTION_ES[m[1]]}.` : null),
  ],
];

/** One English test-case sentence (or open question) in the page's language. */
export function logicText(english: string, lang: Lang = getLang()): LangText {
  if (lang !== "es") return { text: english, lang: "en" };
  const line = english.trim();
  const fixed = FIXED_ES[line] ?? QUESTION_ES[line];
  if (fixed) return { text: fixed, lang: "es" };
  for (const [pattern, build] of TEMPLATES) {
    const m = pattern.exec(line);
    if (!m) continue;
    const spanish = build(m);
    if (spanish) return { text: spanish, lang: "es" };
  }
  return { text: english, lang: "en" };
}
