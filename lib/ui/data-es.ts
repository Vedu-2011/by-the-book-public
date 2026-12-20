// Sentences that the data files write in English (bench reports, the trap test, docs/LOGIC.md's "where it is worse"
// list), matched word for word to a Spanish line for /es. Same idea as noteText in i18n.ts: a sentence with no entry
// here stays English and is marked lang="en", so a changed data file never shows a stale translation.
import { getLang, type Lang } from "@/lib/ui/i18n";

const SPANISH: Readonly<Record<string, string>> = {
  // public-data/live/bench.json and states/il/bench.json → publicWording
  "Tested on 100 hidden passages against two independent answer keys; a person labelled the 41 practice passages.":
    "Probado con 100 pasajes ocultos frente a dos claves de respuestas independientes; una persona etiquetó los 41 pasajes de práctica.",
  "Tested on 80 hidden passages against 2 independent AI answer keys; the keys decided 75 and 76 of them.":
    "Probado con 80 pasajes ocultos frente a 2 claves de respuestas de IA independientes; las claves decidieron 75 y 76 de ellos.",

  // bench key makers (labelers)
  "planner (Claude Opus 5.5, blind)": "planificador (Claude Opus 5.5, a ciegas)",
  "planner (Claude Fable 5.2, relabelled Nov 25 after an alignment error; not blind)":
    "planificador (Claude Fable 5.2, reetiquetado el 25 de nov. tras un error de alineación; no a ciegas)",
  "Codex (blind)": "Codex (a ciegas)",
  "Claude Code (blind)": "Claude Code (a ciegas)",

  // public-data/live/trap.json → why (the failed cases are listed on /how-we-check)
  "A document-level exception must keep the passage uncertain.":
    "Una excepción escrita en otra parte del documento debe dejar el pasaje como dudoso.",
  "A teacher-only suspension note elsewhere in the document prevents a clear label.":
    "Una nota sobre suspensiones solo del maestro en otra parte del documento impide una etiqueta clara.",

  // docs/LOGIC.md → "Where it is worse, plainly:"
  'Many more false "possible" calls in IL and MN (from 0–3 up to 9–12 per key). Most come from a fact the handbook leaves open: what the consequence is for, or whether a changed or supervised recess counts as denying recess. The logic check says "possible" and names that missing fact; today\'s decision said none.':
    "Muchos más «posible» falsos en IL y MN (de 0–3 a 9–12 por clave). La mayoría vienen de un dato que el manual deja abierto: para qué es la consecuencia, o si un recreo cambiado o supervisado cuenta como quitar el recreo. La revisión lógica dice «posible» y nombra ese dato que falta; la decisión de hoy decía ninguno.",
  "Lower clear precision on defiance: 5 of 7 and 6 of 9 clear calls right, against 2 of 2 and 3 of 3 for today. Defiance 2 (codex key) catches 13 conflicts against today's 14.":
    "Menos precisión en los «claros» de desafío: 5 de 7 y 6 de 9 aciertos, frente a 2 de 2 y 3 de 3 hoy. Desafío 2 (clave de Codex) detecta 13 conflictos frente a los 14 de hoy.",
  "Where it is better: more conflicts caught on CA recess (28 vs 23, 24 vs 20), IL, MN and defiance; fewer false flags on defiance.":
    "Donde es mejor: detecta más conflictos en recreo de CA (28 frente a 23, 24 frente a 20), IL, MN y desafío; menos falsas alarmas en desafío.",
  "Of the 76 hidden passages whose answer changed, counting only the passages where both keys agree: 24 moved to the right side of the key, 31 to the wrong side (20 of those 31 are IL/MN \"none → possible\"), and 13 stayed on the same side.":
    "De los 76 pasajes ocultos cuya respuesta cambió, contando solo los pasajes donde ambas claves coinciden: 24 pasaron al lado correcto de la clave, 31 al lado equivocado (20 de esos 31 son IL/MN «ninguno → posible») y 13 se quedaron del mismo lado.",
};

/** An English data sentence in the page's language, with the lang to mark it with. */
export function dataText(english: string, lang: Lang = getLang()): { text: string; lang: Lang } {
  if (lang !== "es") return { text: english, lang: "en" };
  const spanish = SPANISH[english.trim()];
  return spanish ? { text: spanish, lang: "es" } : { text: english, lang: "en" };
}
