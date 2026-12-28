// Spanish text for /es/data/codebook. Keys are the exact English strings from codebook.ts; column names, `code`
// spans and file names stay as they are. CODEBOOK.md (the download) stays in English. A missing key falls back to the
// English text marked lang="en"; tests/research/codebook-es.test.ts fails if any string is missing.
export const CODEBOOK_ES: Record<string, string> = {
  "In CSV a missing value is an empty cell. In Parquet it is NULL. Ids are text: never let a spreadsheet turn them into numbers.":
    "En CSV, un valor que falta es una celda vacía. En Parquet es NULL. Los identificadores son texto: no deje que una hoja de cálculo los convierta en números.",
  "Every row is a sentence that appears to conflict with a state law, found by an AI reader and checked by code. It is never a legal finding. Do not write \"illegal\", \"violation\" or \"broke the law\" about a school from this data. Not legal advice.":
    "Cada fila es una oración que parece entrar en conflicto con una ley estatal, encontrada por un lector de IA y revisada por código. Nunca es una conclusión legal. Al hablar de una escuela con estos datos, diga solo que el texto \"parece entrar en conflicto con\" la ley; nunca afirme que la escuela infringió una ley. No es asesoría legal.",
  "A sample of handbooks we could find and read online, not a census of every school. Schools that publish no handbook online are missing.":
    "Es una muestra de los manuales que pudimos encontrar y leer en internet, no un censo de todas las escuelas. Faltan las escuelas que no publican su manual en internet.",
  "`clear` precision was measured on small double-labelled samples (laws.csv, /method). It is not 100%.":
    "La precisión de `clear` se midió con muestras pequeñas etiquetadas dos veces (laws.csv, /method). No es 100 %.",
  "Oklahoma has not passed the accuracy test (too few clear calls); Minnesota passed a small one on Dec 23. Both states' `clear` rows are only those both second readers confirmed.":
    "Oklahoma no ha pasado la prueba de precisión (muy pocos hallazgos claros); Minnesota pasó una pequeña el 23 de diciembre. En los dos estados, las filas `clear` son solo las que confirmaron los dos segundos lectores.",
  "A sentence can be softened by a later page. The readers see one passage at a time.":
    "Una página posterior puede suavizar una oración. Los lectores ven un pasaje a la vez.",
  "District handbooks repeat across schools, so rows are not independent. Cluster by `handbook_id` or district.":
    "Los manuales del distrito se repiten en varias escuelas, así que las filas no son independientes. Agrupe por `handbook_id` o por distrito.",
  "Spanish and English copies of the same handbook are separate files.":
    "Las copias en español y en inglés del mismo manual son archivos separados.",
  "The site's headline counts documents I pulled text from, most of them student or family handbooks: files for the same schools with the same title and file name count once. An older year or a copy counts on its own only if its name differs by more than the year or the language. handbooks.csv lists every readable file attached to a school, so its distinct `handbook_id` count differs from the headline (it can be higher or lower; MANIFEST.json gives both numbers per state).":
    "La cifra principal del sitio cuenta documentos de los que saqué texto, la mayoría manuales para estudiantes o familias: los archivos de las mismas escuelas con el mismo título y nombre de archivo cuentan una vez. Un año anterior o una copia cuenta aparte solo si su nombre cambia en algo más que el año o el idioma. handbooks.csv lista cada archivo legible asociado a una escuela, así que su número de `handbook_id` distintos no coincide con la cifra principal (puede ser mayor o menor; MANIFEST.json da los dos números por estado).",
  Handbooks: "Manuales",
  "One school × one handbook file we could read (text found), with or without findings. This is the denominator for rates. For one law, keep only rows whose `laws_checked` lists that `rule_id` (a law is checked only when it covers the school's grades and the handbook's school year); other rows were not checked for that law and are not negatives. Count flagged rows in the same unit: rows of that subset with a finding for that law in findings.csv (join on `state`, `state_school_id`, `handbook_id`).":
    "Una escuela × un archivo de manual que pudimos leer (con texto), con o sin hallazgos. Es el denominador para calcular tasas. Para una ley, conserve solo las filas cuyo `laws_checked` incluya ese `rule_id` (una ley se revisa solo cuando cubre los grados de la escuela y el año escolar del manual); las demás filas no se revisaron para esa ley y no cuentan como negativas. Cuente las filas marcadas en la misma unidad: las filas de ese subconjunto con un hallazgo para esa ley en findings.csv (unir por `state`, `state_school_id`, `handbook_id`).",
  "Version of this dataset release.": "Versión de esta publicación del conjunto de datos.",
  "Semantic version, e.g. `1.2.0`.": "Versión semántica, por ejemplo `1.2.0`.",
  "An AI (Claude) sorted this list and re-checked it on December 28, 2026, but it can be wrong: two states' official pages could not be opened, and some state rules were read on public copies or not read at all. Check the official link in each row before you rely on it. Found a mistake? Open an issue on the public GitHub repository.":
    "Una IA (Claude) clasificó esta lista y la volvió a revisar el 28 de diciembre de 2026, pero puede tener errores: no se pudieron abrir las páginas oficiales de dos estados, y algunas normas estatales se leyeron en copias públicas o no se leyeron. Revise el enlace oficial de cada fila antes de confiar en ella. ¿Encontró un error? Abra un issue en el repositorio público de GitHub.",
  "Recess laws in all 50 states and DC": "Leyes sobre el recreo en los 50 estados y DC",
  "One state (or DC): whether its law or state policy lets schools take recess away as punishment, with the official text and link. Added in version 1.2.0. Only California, Illinois, Minnesota and Oklahoma are checked against handbooks.":
    "Un estado (o DC): si su ley o su política estatal permite a las escuelas quitar el recreo como castigo, con el texto oficial y el enlace. Se agregó en la versión 1.2.0. Solo California, Illinois, Minnesota y Oklahoma se revisan contra los manuales.",
  "State, or DC (two-letter code). One row each.": "Estado, o DC (código de dos letras). Una fila por cada uno.",
  "51 codes: the 50 states and `DC`.": "51 códigos: los 50 estados y `DC`.",
  "The statute, rule or state policy the row is based on, as cited by its official source.":
    "La ley, la norma o la política estatal en la que se basa la fila, citada como la cita su fuente oficial.",
  "Empty when we found no state rule about recess.": "Vacía cuando no encontramos ninguna norma estatal sobre el recreo.",
  "The official page we read (legislature, state board or state agency). For states with no rule, the page we checked.":
    "La página oficial que leímos (legislatura, junta estatal o agencia estatal). En los estados sin norma, la página que revisamos.",
  "The sentence about taking recess or physical activity away, copied from the official page.":
    "La oración sobre quitar el recreo o la actividad física, copiada de la página oficial.",
  "Empty when the source has no such sentence.": "Vacía cuando la fuente no tiene esa oración.",
  "When the rule took effect, as the source gives it: a day, a year or a school year, sometimes with the bill.":
    "Cuándo entró en vigor la norma, como lo indica la fuente: un día, un año o un año escolar, a veces con el proyecto de ley.",
  "Free text, e.g. `2024-25 school year`.": "Texto libre, por ejemplo `2024-25 school year`.",
  "Empty when the source does not say or there is no rule.": "Vacía cuando la fuente no lo dice o no hay norma.",
  "Grades the rule covers, in the source's own words.": "Grados que cubre la norma, con las palabras de la fuente.",
  "For example `K-5`, `elementary`.": "Por ejemplo `K-5`, `elementary`.",
  "Cases where the rule lets a school keep a student in, separated by `;`.":
    "Casos en los que la norma permite que una escuela deje a un alumno sin recreo, separados por `;`.",
  "Empty when the source lists none.": "Vacía cuando la fuente no indica ninguno.",
  "What kind of rule it is. BAN = recess (or physical activity) may not be taken away as punishment, with any listed exceptions. LIMIT = allowed only within limits, or schools must discourage it (Washington, Rhode Island). UNCLEAR = we could not settle it from official text. POLICY_ONLY = the state requires recess or a district recess or activity policy, but does not limit taking recess away. NONE = no state rule found.":
    "Qué tipo de norma es. BAN = no se puede quitar el recreo (o la actividad física) como castigo, salvo las excepciones indicadas. LIMIT = se permite solo dentro de ciertos límites, o las escuelas deben desalentarlo (Washington, Rhode Island). UNCLEAR = no pudimos decidirlo con el texto oficial. POLICY_ONLY = el estado exige recreo o una política distrital de recreo o de actividad, pero no limita que se quite el recreo. NONE = no encontramos ninguna norma estatal.",
  "`BAN`, `LIMIT`, `UNCLEAR`, `POLICY_ONLY`, `NONE`.": "`BAN`, `LIMIT`, `UNCLEAR`, `POLICY_ONLY`, `NONE`.",
  "Plain-words notes: scope, how binding the source is, and anything we could not check.":
    "Notas en palabras sencillas: alcance, qué tan obligatoria es la fuente y lo que no pudimos revisar.",
  "Empty when there is nothing to add.": "Vacía cuando no hay nada que agregar.",
  "The state's official school list we would use to find handbooks, with its link.":
    "La lista oficial de escuelas del estado que usaríamos para encontrar manuales, con su enlace.",
  "Text with a URL.": "Texto con una URL.",
  "Empty when we have not looked for one.": "Vacía cuando todavía no la buscamos.",
  "Day we last checked the row against the official source.": "Día en que revisamos la fila por última vez contra la fuente oficial.",
  "Never empty.": "Nunca está vacía.",
  "US state (two-letter code).": "Estado de EE. UU. (código de dos letras).",
  "`CA`, `IL`, `MN`, `OK`.": "`CA`, `IL`, `MN`, `OK`.",
  "NCES school id (12 digits): the federal id used by the Common Core of Data. Kept as text so leading zeros survive.":
    "Identificador escolar del NCES (12 dígitos): el identificador federal que usa el Common Core of Data. Se guarda como texto para no perder los ceros iniciales.",
  "12 digits.": "12 dígitos.",
  "Empty when the state file gives none. Oklahoma's school file has no NCES ids, so Oklahoma rows are always empty.":
    "Vacía cuando el archivo estatal no lo da. El archivo de escuelas de Oklahoma no tiene identificadores del NCES, así que las filas de Oklahoma siempre están vacías.",
  "NCES district (LEA) id: the first 7 digits of the NCES school id (California: the CDE file's NCESDist).":
    "Identificador del distrito (LEA) del NCES: los primeros 7 dígitos del identificador escolar del NCES (California: el campo NCESDist del archivo del CDE).",
  "7 digits.": "7 dígitos.",
  "Empty when not known (always for Oklahoma).": "Vacía cuando no se conoce (siempre en Oklahoma).",
  "The state's own school id: California CDS (14 digits), Illinois RCDTS (15 digits), Minnesota (14 digits), Oklahoma OSDE (e.g. `01-C019:105`). Minnesota ids look like California's: always read it with `state`.":
    "El identificador escolar propio del estado: CDS de California (14 dígitos), RCDTS de Illinois (15 dígitos), Minnesota (14 dígitos), OSDE de Oklahoma (por ejemplo `01-C019:105`). Los de Minnesota se parecen a los de California: léalo siempre junto con `state`.",
  "Text, unique within a state.": "Texto, único dentro de un estado.",
  "School name from the state's public school file.": "Nombre de la escuela según el archivo público de escuelas del estado.",
  "Text.": "Texto.",
  "Empty when the source does not give it.": "Vacía cuando la fuente no lo da.",
  "District name from the state's public school file.": "Nombre del distrito según el archivo público de escuelas del estado.",
  "Lowest and highest grade the school serves, as in the state file, joined by `-`.":
    "Grado más bajo y más alto que atiende la escuela, como en el archivo estatal, unidos con `-`.",
  "For example `K-5`, `6-8`, `PK-12`, `EC-6`.": "Por ejemplo `K-5`, `6-8`, `PK-12`, `EC-6`.",
  "The state file marks the school a charter.": "El archivo estatal marca la escuela como chárter.",
  "`true`, `false`.": "`true`, `false`.",
  "First 16 hex characters of the SHA-256 of the handbook file we saved. Two rows with the same id came from byte-identical files. Count distinct ids to count handbook files.":
    "Los primeros 16 caracteres hexadecimales del SHA-256 del archivo del manual que guardamos. Dos filas con el mismo identificador vienen de archivos idénticos byte por byte. Cuente identificadores distintos para contar archivos de manuales.",
  "16 hex characters.": "16 caracteres hexadecimales.",
  "Whose file it is. A district file is shared by its schools, so one file can appear on many rows.":
    "De quién es el archivo. Un archivo del distrito lo comparten sus escuelas, así que un archivo puede aparecer en muchas filas.",
  "`school`, `district`.": "`school`, `district`.",
  "School year the handbook is for, read from its title, link or text.":
    "Año escolar del manual, leído de su título, su enlace o su texto.",
  "`YYYY-YY`, e.g. `2026-27`.": "`YYYY-YY`, por ejemplo `2026-27`.",
  "Empty when the file does not say.": "Vacía cuando el archivo no lo dice.",
  "Pages in the saved file. For Word and web files a page is a part of about 3,000 characters.":
    "Páginas del archivo guardado. En archivos de Word y páginas web, una página es una parte de unos 3,000 caracteres.",
  "0 or more.": "0 o más.",
  "The school's or district's own link to the file. Schools can change or remove it: check before you quote.":
    "El enlace propio de la escuela o del distrito al archivo. Las escuelas pueden cambiarlo o quitarlo: revíselo antes de citar.",
  "`http(s)://` URL.": "URL `http(s)://`.",
  "Newest Internet Archive (Wayback Machine) copy of the same link that we found and checked.":
    "La copia más nueva del mismo enlace en el Internet Archive (Wayback Machine) que encontramos y revisamos.",
  "`https://web.archive.org/web/<timestamp>/<link>`.": "`https://web.archive.org/web/<timestamp>/<link>`.",
  "Empty when we have not looked up or found a saved copy (most rows). Empty never means the file was not archived.":
    "Vacía cuando no buscamos o no encontramos una copia guardada (la mayoría de las filas). Vacía nunca significa que el archivo no se guardó.",
  "Day we downloaded and read the file (for a finding: the last day we re-read it).":
    "Día en que descargamos y leímos el archivo (para un hallazgo: el último día en que lo volvimos a leer).",
  "`YYYY-MM-DD`.": "`YYYY-MM-DD`.",
  "Laws (`rule_id`s) the engine applies to this handbook at this school: the law covers the school's grades (and charters), and the handbook's school year is not before the law's first school year. A handbook with no year is checked. Finer grade rules inside a law (e.g. California 48900(k) grade bands) can narrow it further.":
    "Leyes (`rule_id`) que el motor aplica a este manual en esta escuela: la ley cubre los grados de la escuela (y las chárter), y el año escolar del manual no es anterior al primer año escolar de la ley. Un manual sin año sí se revisa. Reglas de grado más finas dentro de una ley (por ejemplo, los rangos de grado de 48900(k) en California) pueden reducirlo más.",
  "`rule_id`s joined by `;`.": "Valores `rule_id` unidos con `;`.",
  "Empty when no published law applies (e.g. a high school in a state whose only law covers grades K-5).":
    "Vacía cuando no se aplica ninguna ley publicada (por ejemplo, una preparatoria en un estado cuya única ley cubre los grados K-5).",
  "Visible `clear` findings in this row's school and handbook (handbooks.csv) or school and law (panel files).":
    "Hallazgos `clear` visibles para la escuela y el manual de esta fila (handbooks.csv) o para la escuela y la ley (archivos panel).",
  "Visible `possible` findings in this row's school and handbook (handbooks.csv) or school and law (panel files).":
    "Hallazgos `possible` visibles para la escuela y el manual de esta fila (handbooks.csv) o para la escuela y la ley (archivos panel).",
  Findings: "Hallazgos",
  "One visible finding: a quote on one page of one handbook that appears to conflict with one law, at one school.":
    "Un hallazgo visible: una cita en una página de un manual que parece entrar en conflicto con una ley, en una escuela.",
  "Stable finding id: `<state_school_id>:<handbook_id>:<rule_id>:p<page>`. Unique within a state.":
    "Identificador estable del hallazgo: `<state_school_id>:<handbook_id>:<rule_id>:p<page>`. Único dentro de un estado.",
  "Page of the saved file where the quote is.": "Página del archivo guardado donde está la cita.",
  "1 or more.": "1 o más.",
  "The flagged sentence plus a little context, at most 60 words. E-mail addresses and phone numbers are rejected before publishing.":
    "La oración marcada con un poco de contexto, hasta 60 palabras. Los correos electrónicos y los números de teléfono se rechazan antes de publicar.",
  "The law's citation as shown on the site.": "La cita de la ley tal como aparece en el sitio.",
  "Official source of the law text.": "Fuente oficial del texto de la ley.",
  "`https://` URL.": "URL `https://`.",
  "The law card the engine used. Join to laws.csv.": "La regla que usó el motor. Se une con laws.csv.",
  "`recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`.":
    "`recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`.",
  "`clear` = the AI reader said conflict, every code check passed, and (for clear) two more AI readers confirmed it. `possible` = a maybe: show it, do not count it as a finding. Handbooks read with no finding have no row here (see handbooks.csv).":
    "`clear` = el lector de IA dijo conflicto, pasaron todas las revisiones del código y (para clear) otros dos lectores de IA lo confirmaron. `possible` = un quizás: se muestra, pero no se cuenta como hallazgo. Los manuales leídos sin hallazgos no tienen fila aquí (vea handbooks.csv).",
  "`clear`, `possible`.": "`clear`, `possible`.",
  "`open` = still in the newest copy we read. `fixed` = a newer copy no longer has the sentence. Hidden findings are never published.":
    "`open` = sigue en la copia más nueva que leímos. `fixed` = una copia más nueva ya no tiene la oración. Los hallazgos ocultos nunca se publican.",
  "`open`, `fixed`.": "`open`, `fixed`.",
  "Publish date of the state's results and the AI reader model: `<YYYY-MM-DD>/claude-haiku-5-5`. The code rules are the repository at that date.":
    "Fecha de publicación de los resultados del estado y el modelo del lector de IA: `<YYYY-MM-DD>/claude-haiku-5-5`. Las reglas del código son las del repositorio en esa fecha.",
  "`YYYY-MM-DD/<model>`.": "`YYYY-MM-DD/<model>`.",
  "`both_confirmed` = two separate AI readers who did not see the engine's answer both said conflict (every `clear` row). `readers_disagreed` = the engine said clear but the two readers did not both agree, so it was lowered to `possible`. `not_second_read` = a `possible` row the second readers were not asked about.":
    "`both_confirmed` = dos lectores de IA separados, que no vieron la respuesta del motor, dijeron conflicto los dos (todas las filas `clear`). `readers_disagreed` = el motor dijo clear pero los dos lectores no estuvieron de acuerdo, así que bajó a `possible`. `not_second_read` = una fila `possible` sobre la que no se preguntó a los segundos lectores.",
  "`both_confirmed`, `readers_disagreed`, `not_second_read`.": "`both_confirmed`, `readers_disagreed`, `not_second_read`.",
  "A person has checked this finding by hand.": "Una persona revisó este hallazgo a mano.",
  "The school's page on the site, with the quote, the file link and the law text.":
    "La página de la escuela en el sitio, con la cita, el enlace al archivo y el texto de la ley.",
  Laws: "Leyes",
  "One law the engine checks (a switched-on rule card), with its accuracy test.":
    "Una ley que revisa el motor (una regla activada), con su prueba de precisión.",
  "Same as `law_citation` (laws.csv).": "Igual que `law_citation` (laws.csv).",
  "Day the law took effect, when the law names a calendar day.": "Día en que la ley entró en vigor, cuando la ley nombra un día del calendario.",
  "Empty when the law names a school year instead (see `first_school_year`).":
    "Vacía cuando la ley nombra un año escolar en su lugar (vea `first_school_year`).",
  "First school year whose handbooks the engine checks against this law. Older handbooks are not checked against it.":
    "Primer año escolar cuyos manuales el motor revisa con esta ley. Los manuales más antiguos no se revisan con ella.",
  "`YYYY-YY`.": "`YYYY-YY`.",
  "Grades the law covers, as the rule card reads it.": "Grados que cubre la ley, según la regla.",
  "For example `K-5`, `K-8`, `PK-12`.": "Por ejemplo `K-5`, `K-8`, `PK-12`.",
  "The law covers charter schools.": "La ley cubre las escuelas chárter.",
  "What the engine checks: `conflict` = flags handbook text that appears to conflict with the law.":
    "Lo que revisa el motor: `conflict` = marca texto del manual que parece entrar en conflicto con la ley.",
  "`conflict`.": "`conflict`.",
  "For recess laws, the kind of law in the 50-state list (data/laws/recess-withholding-states.csv): BAN = may not take recess away as punishment (with listed exceptions); LIMIT = allowed only within limits, or schools must discourage it; POLICY_ONLY = the state requires recess or a district policy, but does not limit taking recess away; NONE = no state rule.":
    "Para las leyes de recreo, el tipo de ley en la lista de los 50 estados (data/laws/recess-withholding-states.csv): BAN = no se puede quitar el recreo como castigo (con las excepciones indicadas); LIMIT = se permite solo con límites, o las escuelas deben desalentarlo; POLICY_ONLY = el estado exige recreo o una política distrital, pero no limita que se quite el recreo; NONE = no hay regla estatal.",
  "`BAN`, `LIMIT`, `POLICY_ONLY`, `NONE`.": "`BAN`, `LIMIT`, `POLICY_ONLY`, `NONE`.",
  "Empty for laws that are not about recess (defiance-suspension).": "Vacía para las leyes que no tratan del recreo (defiance-suspension).",
  "Which passages the key columns are scored on. `hidden` = a frozen set the engine was never tuned on.":
    "Con qué pasajes se califican las columnas key. `hidden` = un grupo congelado con el que nunca se ajustó el motor.",
  "`hidden`.": "`hidden`.",
  "The law passed the site's bar: precision of `clear` ≥ 0.9 against both AI keys on the hidden set, with at least 10 clear calls both keys decided.":
    "La ley pasó el estándar del sitio: precisión de `clear` ≥ 0.9 contra las dos claves de IA en el grupo oculto, con al menos 10 respuestas clear que las dos claves decidieron.",
  "Empty when the law has no accuracy test yet.": "Vacía cuando la ley todavía no tiene prueba de precisión.",
  "Name of AI answer key 1 used in the law's accuracy test (labelled the same passages the engine read).":
    "Nombre de la clave de respuestas de IA 1 usada en la prueba de precisión de la ley (etiquetó los mismos pasajes que leyó el motor).",
  "For example `planner`, `codex`, `claude`.": "Por ejemplo `planner`, `codex`, `claude`.",
  "Hidden-set passages where key 1 gave a yes/no answer (not \"can't tell\").":
    "Pasajes del grupo oculto en los que la clave 1 respondió sí o no (no \"no se puede saber\").",
  "Of those, passages the engine called `clear`.": "De esos, los pasajes que el motor llamó `clear`.",
  "Of the engine's `clear` calls, how many key 1 also called a conflict.":
    "De las respuestas `clear` del motor, cuántas la clave 1 también llamó conflicto.",
  "0 to key1_clear_calls.": "De 0 a key1_clear_calls.",
  "key1_clear_correct ÷ key1_clear_calls, rounded to 4 places.": "key1_clear_correct ÷ key1_clear_calls, redondeado a 4 decimales.",
  "0 to 1.": "De 0 a 1.",
  "Empty when the law has no accuracy test yet, or the engine made no clear call.":
    "Vacía cuando la ley todavía no tiene prueba de precisión, o el motor no dio ninguna respuesta clear.",
  "Name of AI answer key 2 used in the law's accuracy test (labelled the same passages the engine read).":
    "Nombre de la clave de respuestas de IA 2 usada en la prueba de precisión de la ley (etiquetó los mismos pasajes que leyó el motor).",
  "Hidden-set passages where key 2 gave a yes/no answer (not \"can't tell\").":
    "Pasajes del grupo oculto en los que la clave 2 respondió sí o no (no \"no se puede saber\").",
  "Of the engine's `clear` calls, how many key 2 also called a conflict.":
    "De las respuestas `clear` del motor, cuántas la clave 2 también llamó conflicto.",
  "0 to key2_clear_calls.": "De 0 a key2_clear_calls.",
  "key2_clear_correct ÷ key2_clear_calls, rounded to 4 places.": "key2_clear_correct ÷ key2_clear_calls, redondeado a 4 decimales.",
  "Per-state findings (v1.0 layout)": "Hallazgos por estado (formato v1.0)",
  "One visible finding, one file per state.": "Un hallazgo visible, un archivo por estado.",
  "Same as `state_school_id` (name used in the per-state files).": "Igual que `state_school_id` (nombre usado en los archivos por estado).",
  "Same as `district_name` (per-state files).": "Igual que `district_name` (archivos por estado).",
  "County from the state file.": "Condado según el archivo estatal.",
  "City from the state file.": "Ciudad según el archivo estatal.",
  "Lowest grade the school serves, as in the state file.": "Grado más bajo que atiende la escuela, como en el archivo estatal.",
  "For example `PK`, `K`, `1`…`12`.": "Por ejemplo `PK`, `K`, `1`…`12`.",
  "Highest grade the school serves, as in the state file.": "Grado más alto que atiende la escuela, como en el archivo estatal.",
  "For example `5`, `8`, `12`.": "Por ejemplo `5`, `8`, `12`.",
  "Findings files: same as `decision`. Panel files: the strongest visible finding for that school and law, or `none`.":
    "Archivos de hallazgos: igual que `decision`. Archivos panel: el hallazgo visible más fuerte para esa escuela y esa ley, o `none`.",
  "`clear`, `possible`, `none` (panel only).": "`clear`, `possible`, `none` (solo panel).",
  "The file's title as read.": "El título del archivo tal como se leyó.",
  "Empty when the file has no title.": "Vacía cuando el archivo no tiene título.",
  "Same as `school_year` (per-state files).": "Igual que `school_year` (archivos por estado).",
  "Same as `handbook_id` (per-state files).": "Igual que `handbook_id` (archivos por estado).",
  "First day the sentence was seen.": "Primer día en que se vio la oración.",
  "Last day the sentence was seen.": "Último día en que se vio la oración.",
  "Plain-words reason a finding is only `possible`.": "La razón, en palabras sencillas, de que un hallazgo sea solo `possible`.",
  "Empty when there is no note.": "Vacía cuando no hay nota.",
  "Per-state school × law panel (v1.0 layout)": "Panel por estado de escuela × ley (formato v1.0)",
  "One school whose handbook we could read × one law switched on for that state.":
    "Una escuela cuyo manual pudimos leer × una ley activada para ese estado.",
  "What we found for the school. Schools with no handbook, or one we could not read, are left out of the panel.":
    "Lo que encontramos para la escuela. Las escuelas sin manual, o con uno que no pudimos leer, quedan fuera del panel.",
  "`findings`, `none_found`.": "`findings`, `none_found`.",
};
