// The research dataset's change log: one entry per release, newest first. /data shows it and
// docs/DATA-CHANGELOG.md repeats it (a test keeps the two in step and checks the newest entry is DATASET_VERSION).
// Only what changed in the files: no claims beyond the data. Dates come from git (MANIFEST.json history).

export interface ChangeLogEntry {
  version: string;
  /** Release day, YYYY-MM-DD. */
  date: string;
  en: readonly string[];
  es: readonly string[];
}

export const DATA_CHANGELOG: readonly ChangeLogEntry[] = [
  {
    version: "1.2.5",
    date: "2026-12-28",
    en: [
      "In recess-withholding-states.csv, North Carolina changed from UNCLEAR to BAN. AI read State Board of Education Policy SHLT-000 in a browser, and the row now has its exact text. It is a Board policy, not a statute, and how it is enforced on districts is a question for an expert. No handbooks are checked in North Carolina.",
      "California's quote was matched word for word with the official page, opened in a browser. Its checked date is now December 28, 2026, and its grades are more exact. No other state's row changed, and no finding, handbook or panel number changed.",
    ],
    es: [
      "En recess-withholding-states.csv, Carolina del Norte pasó de UNCLEAR a BAN. La IA leyó en un navegador la Política SHLT-000 de la Junta Estatal de Educación, y la fila ahora tiene su texto exacto. Es una política de la Junta, no una ley, y cómo se aplica a los distritos es una pregunta para un experto. No se revisan manuales en Carolina del Norte.",
      "La cita de California coincide palabra por palabra con la página oficial, abierta en un navegador. Su fecha de revisión ahora es el 28 de diciembre de 2026, y sus grados son más exactos. No cambió la fila de ningún otro estado, ni ningún hallazgo, manual o número del panel.",
    ],
  },
  {
    version: "1.2.4",
    date: "2026-12-28",
    en: [
      "In recess-withholding-states.csv, AI went through all 51 rows again; the official text could not be opened for California and North Carolina, so their checked dates did not move. Alabama changed from NONE to UNCLEAR: the State Board's 2019 physical education course of study calls withholding recess for behavior an inappropriate practice, and it is not settled whether that binds schools. No other state's type changed.",
      "North Carolina has a new official link, because the old one opened an error page. Notes now say what was searched for each NONE state.",
      "The codebook now says an AI sorted the state-law list, and says more exactly what LIMIT and POLICY_ONLY mean. No finding, handbook or panel number changed.",
    ],
    es: [
      "En recess-withholding-states.csv, la IA repasó otra vez las 51 filas; no se pudo abrir el texto oficial de California ni de Carolina del Norte, así que sus fechas de revisión no cambiaron. Alabama pasó de NONE a UNCLEAR: el programa de educación física de 2019 de la Junta Estatal llama práctica inapropiada a quitar el recreo por conducta, y no está resuelto si eso obliga a las escuelas. El tipo de ningún otro estado cambió.",
      "Carolina del Norte tiene un nuevo enlace oficial, porque el anterior abría una página de error. Las notas ahora dicen qué se buscó en cada estado NONE.",
      "El diccionario de datos ahora dice que una IA clasificó la lista de leyes estatales, y explica con más exactitud qué significan LIMIT y POLICY_ONLY. No cambió ningún hallazgo, manual ni número del panel.",
    ],
  },
  {
    version: "1.2.3",
    date: "2026-12-25",
    en: [
      "Removed 11 rows from findings.csv. They were one possible finding, shown at 11 schools in one California district. The sentence is in the booklet for the district's child-care program, not in a school handbook. Findings went from 872 to 861. The finding counts in handbooks.csv, and the finding count, level and handbook_state columns in the California panel, changed to match. No clear finding changed.",
    ],
    es: [
      "Se quitaron 11 filas de findings.csv. Eran un solo hallazgo posible, mostrado en 11 escuelas de un distrito de California. La frase está en el folleto del programa de cuidado infantil del distrito, no en un manual escolar. Los hallazgos pasaron de 872 a 861. Los conteos de hallazgos en handbooks.csv, y las columnas de conteo de hallazgos, level y handbook_state en el panel de California, cambiaron para coincidir. Ningún hallazgo claro cambió.",
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-25",
    en: [
      "Words only: the codebook and methods now call the counts documents, not handbooks, because some of the files are not a general student or family handbook. No row, column or number changed.",
    ],
    es: [
      "Solo palabras: el diccionario de datos y los métodos ahora llaman documentos a los conteos, no manuales, porque algunos archivos no son un manual general para estudiantes o familias. Ninguna fila, columna ni número cambió.",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-25",
    en: [
      "Removed 3 rows from handbooks.csv, all for one school: they were spam ads, not handbooks. Handbook files went from 2,065 to 2,062, and the school's 2 rows left the California panel because no handbook was found for it. No finding changed.",
    ],
    es: [
      "Se quitaron 3 filas de handbooks.csv, todas de una escuela: eran publicidad basura, no manuales. Los archivos de manuales pasaron de 2,065 a 2,062, y las 2 filas de la escuela salieron del panel de California porque no se encontró un manual suyo. Ningún hallazgo cambió.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-24",
    en: [
      "Added recess-withholding-states.csv: one row for each of the 50 states and DC, with the rule type (BAN, LIMIT, UNCLEAR, POLICY_ONLY or NONE), citation, official link, exact text where there is one, and the day it was checked. The codebook explains every column. It is also in the zip.",
      "Findings: 139 rows were removed because a hand read found the quoted sentence does not say what the finding claims (for example a table-of-contents line, or text that says the opposite), and 1 row at a middle school changed from clear to possible because the handbook it came from is for younger grades. Findings went from 1,011 to 872. Handbook rows list the same handbooks as in 1.1.0, but their finding-count columns changed to match. In laws.csv, the Minnesota and Oklahoma rows now fill the accuracy-test columns from their Dec 23 hidden test (Minnesota passed, Oklahoma did not). No columns were added or removed.",
      "Still four states checked against handbooks: California, Illinois, Minnesota and Oklahoma.",
    ],
    es: [
      "Se agregó recess-withholding-states.csv: una fila por cada uno de los 50 estados y DC, con el tipo de regla (BAN, LIMIT, UNCLEAR, POLICY_ONLY o NONE), la cita, el enlace oficial, el texto exacto cuando existe y el día en que se revisó. El libro de códigos explica cada columna. También está en el zip.",
      "Hallazgos: se quitaron 139 filas porque una lectura a mano mostró que la frase citada no dice lo que afirma el hallazgo (por ejemplo, una línea del índice o un texto que dice lo contrario), y 1 fila de una escuela secundaria pasó de clara a posible porque el manual del que vino es para grados menores. Los hallazgos pasaron de 1,011 a 872. Las filas de manuales son los mismos manuales que en 1.1.0, pero sus columnas de conteo de hallazgos cambiaron para coincidir. En laws.csv, las filas de Minnesota y Oklahoma ahora llenan las columnas de la prueba de precisión con su prueba oculta del 23 de diciembre (Minnesota pasó, Oklahoma no). No se agregaron ni quitaron columnas.",
      "Siguen siendo cuatro estados revisados contra manuales: California, Illinois, Minnesota y Oklahoma.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-21",
    en: [
      "Added three tables covering every state: handbooks.csv (the denominator), findings.csv and laws.csv, each with a Parquet copy, plus one zip.",
      "Added NCES school and district ids and Internet Archive links where we had them.",
      "The data is now licensed CC BY 4.0 (the build code stays MIT).",
    ],
    es: [
      "Se agregaron tres tablas con todos los estados: handbooks.csv (el denominador), findings.csv y laws.csv, cada una con una copia en Parquet, y un zip.",
      "Se agregaron los identificadores escolares y de distrito del NCES y enlaces al Internet Archive cuando los teníamos.",
      "Los datos ahora tienen licencia CC BY 4.0 (el código de construcción sigue con MIT).",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-17",
    en: [
      "First release: per-state findings and school × law panel files for California, Illinois, Minnesota and Oklahoma (CSV and JSON), with a codebook, a citation file, the validation numbers and the methods PDF.",
    ],
    es: [
      "Primera publicación: archivos por estado de hallazgos y del panel escuela × ley para California, Illinois, Minnesota y Oklahoma (CSV y JSON), con un libro de códigos, un archivo de cita, las cifras de validación y el PDF de métodos.",
    ],
  },
];

export const CHANGELOG_FILE = "CHANGELOG.md";

/** CHANGELOG.md in the release and docs/DATA-CHANGELOG.md: the English entries above, as Markdown. */
export function changelogMarkdown(entries: readonly ChangeLogEntry[] = DATA_CHANGELOG): string {
  const out = [
    "# By the Book research dataset — change log",
    "",
    "Newest first. Generated from `research/dataset/changelog.ts` by `research/dataset/build.ts`; the /data page shows the same list.",
  ];
  for (const e of entries) out.push("", `## ${e.version} — ${e.date}`, "", ...e.en.map((line) => `- ${line}`));
  return `${out.join("\n")}\n`;
}
