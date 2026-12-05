# Spanish review — messages/es.json

Read by Claude Code (lane claude-d) on Nov 27, 2026 at about 2:30 PM PT. I read it as a Spanish-speaking parent in California would.
I read every one of the 444 keys on `next` (`8ccecef6`) next to `messages/en.json`. This is a report only: I didn't change `es.json`. Codex applies the fixes.

## Summary

- **The Spanish is good overall.** It sounds natural and is mostly plain. It's not a word-for-word copy of the English.
- **The wording rule holds everywhere.** Every result uses "parece estar en conflicto con …" or "podría estar en conflicto con …".
  "ilegal", "viola" and "infringe" appear **0 times**. "cumpla/cumplir la ley" appears only in "eso no demuestra que el manual cumpla todas las leyes" and "deben cumplir la ley". Both are fine: neither says a school broke a law.
- **Decision: use usted, not tú.** The file uses **tú in 65 keys** and usted only in the note to the school ("¿Podrían decirme…?").
  The readers are parents, often writing to or about a school. Usted is the respectful default for US school communication in Spanish, and it matches the note. Table A lists every key to switch.
- **5 lines say something different from the English** (Table B, the most important after usted). Two drop the "next to the law" proof idea, one wrongly tells the parent they used up *their* checks, and one calls a possibly unofficial copy of the law "oficial".
- **About 20 lines sound machine-made, too formal, or inconsistent** (Table C). None are blockers.

How to apply: change only the Spanish text. Keep every `{placeholder}` exactly as it is, and keep the plural pairs (`.one` / `.other`).

## A. Switch tú → usted (65 keys)

| Key | Current | Better |
|---|---|---|
| banner.unchecked | Estos resultados aún se están revisando. Todavía no se ha realizado nuestra prueba de precisión, así que toma cada resultado como una posibilidad. | Estos resultados aún se están revisando. Todavía no hemos hecho nuestra prueba de precisión, así que tome cada resultado solo como una posibilidad. |
| home.title | ¿El manual de tu escuela coincide con la ley de California? | ¿El manual de la escuela de su hijo cumple con la ley de California? |
| home.searchHint | Escribe el nombre de una escuela, distrito o ciudad. | Escriba el nombre de una escuela, un distrito o una ciudad. |
| home.searchNone | No encontramos ninguna escuela que coincida con «{q}». Prueba con menos letras o con el nombre de la ciudad. | No encontramos ninguna escuela que coincida con «{q}». Pruebe con menos letras o con el nombre de la ciudad. |
| home.how3Title | Puedes ver las pruebas | Usted ve las pruebas |
| home.methodLink | Lee exactamente cómo revisamos | Vea exactamente cómo revisamos |
| home.searchFailed | No se pudo cargar la lista de escuelas. Revisa tu conexión y vuelve a cargar la página. | No se pudo cargar la lista de escuelas. Revise su conexión y vuelva a cargar la página. |
| home.searchLinkHint | Parece que pegaste un enlace a un manual, no el nombre de una escuela. | Parece que pegó un enlace a un manual, no el nombre de una escuela. |
| home.pendingTest | Nuestra prueba de precisión aún no se ha aprobado; toma estos resultados como posibilidades. | Nuestra prueba de precisión aún no se ha aprobado; tome estos resultados solo como posibilidades. |
| school.levelHelp.possible | No pudimos confirmar algunas comprobaciones, así que tómalo como una posibilidad. | No pudimos confirmar algunas comprobaciones, así que tómelo como una posibilidad. |
| school.whatToDoLabel | Qué puedes hacer | Qué puede hacer |
| school.notFoundBody | El enlace podría ser antiguo o tener un error. Busca la escuela por nombre. | Es posible que el enlace sea antiguo o tenga un error. Busque la escuela por su nombre. |
| school.summaryMaybe.one | … No pudimos confirmarlo; tómalo como una posibilidad. | … No pudimos confirmarlo; tómelo como una posibilidad. |
| school.summaryMaybe.other | … No pudimos confirmarlas; tómalas como posibilidades. | … No pudimos confirmarlas; tómelas como posibilidades. |
| rule.whatToDoLabel | Qué puedes hacer | Qué puede hacer |
| method.testBodyPending | … La prueba aún no se ha aprobado, así que toma cada resultado como una posibilidad. | … La prueba aún no se ha aprobado, así que tome cada resultado solo como una posibilidad. |
| notFound.body | Esta página no existe. Empieza por la búsqueda de escuelas. | Esta página no existe. Empiece por la búsqueda de escuelas. |
| note.label | Una nota que puedes enviar | Una nota que puede enviar |
| note.help | Cópiala y envíala tú, por ejemplo, a la oficina de la escuela. Nosotros no enviamos nada. | Cópiela y envíela usted mismo, por ejemplo, a la oficina de la escuela. Nosotros no enviamos nada. |
| note.copyFailed | No se pudo copiar. Selecciona el texto y cópialo a mano. | No se pudo copiar. Seleccione el texto y cópielo a mano. |
| report.help | ¿Encontraste un error o cambió el manual? Cuéntanos brevemente. No incluyas nombres, correos electrónicos ni números de teléfono. | ¿Encontró un error o cambió el manual? Cuéntenos en pocas palabras. Por favor, no incluya nombres, correos electrónicos ni números de teléfono. |
| report.errors.bad_request | Algo salió mal con el formulario. Vuelve a cargar la página e inténtalo otra vez. | Algo salió mal con el formulario. Vuelva a cargar la página e inténtelo otra vez. |
| report.errors.empty | Escribe unas palabras primero. | Escriba unas palabras primero. |
| report.errors.too_long | Usa menos de 500 caracteres. | Por favor, escriba menos de 500 caracteres. |
| report.errors.personal | Quita los correos electrónicos y números de teléfono y vuelve a enviarlo. | Quite los correos electrónicos y los números de teléfono y vuelva a enviarlo. |
| report.errors.limit | Hoy ya recibimos todos los informes posibles. Gracias. Inténtalo de nuevo mañana. | Por hoy ya no podemos recibir más informes. Gracias. Inténtelo de nuevo mañana. |
| report.errors.unavailable | No pudimos guardarlo ahora. Inténtalo más tarde. | No pudimos guardarlo en este momento. Inténtelo más tarde. |
| district.notFoundBody | El enlace podría ser antiguo o tener un error. Busca una escuela de ese distrito. | Es posible que el enlace sea antiguo o tenga un error. Busque una escuela de ese distrito. |
| district.summaryMaybe.one | {n} tiene texto en su manual que podría estar en conflicto con la ley estatal. Tómalo como una posibilidad. | {n} tiene texto en su manual que podría estar en conflicto con la ley estatal. Tómelo solo como una posibilidad. |
| district.summaryMaybe.other | {n} tienen texto en sus manuales que podría estar en conflicto con la ley estatal. Tómalo como una posibilidad. | {n} tienen texto en sus manuales que podría estar en conflicto con la ley estatal. Tómelos solo como posibilidades. *(also fixes singular "Tómalo" for a plural)* |
| district.summaryMoreMaybe.one | {n} más podría estarlo; tómala como una posibilidad. | {n} más podría estarlo; tómela como una posibilidad. |
| district.summaryMoreMaybe.other | {n} más podrían estarlo; tómalas como posibilidades. | {n} más podrían estarlo; tómelas como posibilidades. |
| data.intro | Todo lo que muestra el sitio, en archivos que puedes abrir por tu cuenta. | Todo lo que muestra el sitio, en archivos que usted puede abrir. |
| map.intro | … Toca un condado para ver sus cifras y escuelas. | … Toque un condado para ver sus cifras y escuelas. |
| map.pick | Toca o selecciona un condado en el mapa para ver sus cifras y escuelas. | Toque o seleccione un condado en el mapa para ver sus cifras y escuelas. |
| map.panelMore | Y {n} más. Usa la búsqueda para encontrarlas. | Y {n} más. Use la búsqueda para encontrarlas. |
| check.intro | *(see Table B, meaning is off too)* | |
| check.introMore | Tarda alrededor de un minuto. Puedes revisar 3 manuales al día. | Tarda alrededor de un minuto. Puede revisar 3 manuales al día. |
| check.fileLabel | O sube un PDF | O suba un PDF |
| check.fileHelp | Solo PDF, hasta {mb} MB. Si el archivo es más grande, pega el enlace. | Solo PDF, hasta {mb} MB. Si el archivo es más grande, pegue el enlace. |
| check.privacy | Qué pasa con tu archivo: lo leemos una vez para revisarlo y no guardamos el archivo ni el enlace. | Qué pasa con su archivo: lo leemos una vez para revisarlo y no guardamos ni el archivo ni el enlace. |
| check.progressTitle | Revisando tu manual | Revisando su manual |
| check.errors.bad_url | Ese enlace no parece llevar a una página web pública. Pega el enlace completo, que empiece con https:// | Ese enlace no parece llevar a una página web pública. Pegue el enlace completo, que empiece con https:// |
| check.errors.bad_file | *(see Table B)* | |
| check.errors.too_big | El archivo es demasiado grande para subirlo aquí. Pega el enlace al manual. | El archivo es demasiado grande para subirlo aquí. Pegue el enlace al manual. |
| check.errors.limit | *(see Table B)* | |
| check.errors.failed | … Prueba con otro enlace o con un PDF. | … Pruebe con otro enlace o con un PDF. |
| check.errors.unavailable | La revisión no está disponible ahora. Inténtalo más tarde. | La revisión no está disponible en este momento. Inténtelo más tarde. |
| check.errors.word_file | Ese es un archivo de Word. Guarda el manual como PDF (Archivo → Guardar como → PDF) y sube ese archivo. | Ese es un archivo de Word. Guarde el manual como PDF (Archivo → Guardar como → PDF) y suba ese archivo. |
| check.errors.private | El sitio pide iniciar sesión, bloqueó nuestra visita o el enlace está roto. Abre el enlace tú: si funciona, descarga el PDF y súbelo aquí. | El sitio pide iniciar sesión, bloqueó nuestra visita o el enlace no funciona. Abra el enlace usted mismo: si funciona, descargue el PDF y súbalo aquí. |
| check.errors.not_handbook | Abrimos el enlace, pero no encontramos texto de un manual. Busca un enlace que termine en .pdf o la página web del manual y pégalo aquí. | Abrimos el enlace, pero no encontramos el texto de un manual. Busque un enlace que termine en .pdf, o la página web del manual, y péguelo aquí. |
| check.errors.slow | El sitio de la escuela tardó en responder. Inténtalo de nuevo en unos minutos o descarga el PDF y súbelo aquí. | El sitio de la escuela tardó en responder. Inténtelo de nuevo en unos minutos o descargue el PDF y súbalo aquí. |
| check.errorTitles.limit | *(see Table B)* | |
| check.openFile | Abrir el archivo que revisaste | Abrir el archivo que revisó |
| check.previewCaption | Esto recibirás: la oración exacta, la página y el texto de la ley al lado. | Esto es lo que recibirá: la oración exacta, la página y el texto de la ley al lado. |
| check.uploadToggle | O sube un PDF | O suba un PDF |
| check.examplesTitle | O prueba un manual real que ya leímos: | O pruebe con un manual real que ya leímos: |
| check.scannedBody | … (un PDF donde puedes seleccionar las palabras o una página web), pega ese enlace. | … (un PDF donde se puedan seleccionar las palabras, o una página web), pegue ese enlace. |
| check.copied | Copiado. Pégalo en un correo o mensaje. | Copiado. Péguelo en un correo o un mensaje. |
| check.copyFailed | No se pudo copiar. Selecciona el texto de abajo y cópialo. | No se pudo copiar. Seleccione el texto de abajo y cópielo. |
| check.copyNothingKept | No guardamos información sobre ti ni sobre esta revisión. | No guardamos información sobre usted ni sobre esta revisión. |
| meta.check | Pega el enlace a cualquier manual escolar de California. … | Pegue el enlace a cualquier manual escolar de California. … |
| meta.data | Descarga cada resultado como hoja de cálculo o JSON: … | Descargue cada resultado como hoja de cálculo o JSON: … |
| story.deckLabel | Historia en siete pasos. Usa las flechas del teclado o los botones para avanzar. | Historia en siete pasos. Use las flechas del teclado o los botones para avanzar. |
| story.hint | Usa las flechas para avanzar. Pulsa H para ocultar estos botones. | Use las flechas para avanzar. Pulse H para ocultar estos botones. |

(I checked the scanner's other hits. "lee", "usa", "selecciona", "prueba" (the noun), "vuelve a comprobar" and "se abre" are third person or nouns, not tú, so they stay as they are. Examples: site.footer, method.steps, school.districtHandbook, check.californiaLaw, data.csvBody.)

## B. Says something different from the English (fix these first)

| Key | Current | Better | Why |
|---|---|---|---|
| check.intro | Pega el enlace a un manual escolar o sube un archivo PDF. Lo leemos igual que los manuales de California y te mostramos lo que encontramos. | Pegue el enlace a un manual escolar. Lo leemos igual que leemos cada manual de California y le mostramos las oraciones exactas que encontramos, junto a la ley. | It drops "the exact sentences … next to the law", which is the proof idea. It also adds a PDF upload the English doesn't mention there, and "igual que los manuales" reads as "like the manuals do". |
| check.errors.limit | Hoy ya hiciste todas las revisiones disponibles. Inténtalo de nuevo mañana. | Por hoy ya hicimos todas las revisiones que podemos. Inténtelo de nuevo mañana. Todavía puede buscar cualquier escuela de California desde la página principal. | The English is a site-wide limit ("as many checks as **we** can do"), but the Spanish blames the parent. It also drops the "you can still search" sentence. |
| check.errorTitles.limit | Ya hiciste todas las revisiones de hoy | Por hoy ya no hay más revisiones | Same problem: it isn't the parent's limit. |
| check.errors.bad_file | No podemos leer ese archivo PDF. Prueba con el enlace al manual. | Ese archivo no es un PDF que podamos leer. Pruebe con el enlace al manual. | The English says it may not be a PDF at all, and the title says "Ese archivo no es un PDF". |
| rule.lawTextLabel | Texto oficial de la ley (en inglés) | Texto de la ley (en inglés) | Some saved copies are marked unofficial (rule.unofficial, the LegiScan fallback), so "oficial" can be wrong. The English label is just "Law text". |

## C. Machine-sounding, too formal, or inconsistent

| Key | Current | Better | Why |
|---|---|---|---|
| home.fixed.one / .other | {n} manual ya no incluye su regla. / {n} manuales ya no incluyen su regla. | {n} manual ya quitó esa regla. / {n} manuales ya quitaron esa regla. | "su regla" sounds like the rule belongs to them. The English says it "removed". |
| method.countsFixed.one / .other | {n} ya no incluye su regla. / {n} ya no incluyen su regla. | {n} ya quitó esa regla. / {n} ya quitaron esa regla. | Same as above. |
| home.how2Body | … Luego, un código sencillo comprueba que la cita aparezca de verdad y que la ley corresponda. | … Luego, un programa común (sin IA) comprueba que la cita esté de verdad en el manual y que la ley se aplique. | "un código sencillo" and "la ley corresponda" read as translated. Plain code here means "no AI". |
| school.level.clear / .possible | Coincidencia clara / Posible coincidencia | Resultado claro / Resultado posible | A parent may read "coincidencia" as "it matches the law" (the opposite meaning). The same applies to rule.handbooksClear, check.example.clear/maybe, check.alsoMaybe, check.share.maybe, method.testTableCaption, method.testColPrecision, story.s4Map and story.s6RightLabel: use "resultado claro / posible" throughout. |
| school.fixedTitle | Se corrigió | Corregido | It should match status.fixed ("Corregido"), which is shorter and is the same label. |
| school.fixedBody | … Ya no aparecía cuando volvimos a revisar el {last}. | … Ya no aparecía cuando volvimos a revisar después del {last}. | The English says "after {last}", not "on". |
| school.charter | Escuela autónoma (charter) | Escuela chárter | California parents and schools say "chárter". "autónoma" is the Spain/Mexico term. |
| method.steps (1st item), district.summarySchools, map.panelSchools | … grados TK a 6 / de TK a 6 | … de kínder de transición (TK) a 6.º grado | "TK" alone is unclear to many Spanish-speaking parents. Spell it out once on each page. |
| method.coverageCols.tried | Escuelas intentadas | Escuelas buscadas | "intentadas" is a literal copy of "tried". |
| method.coverageCols.withCandidate | Se encontró un enlace a un manual | Con enlace a un manual | It's a column heading: keep it short, like the English. |
| method.coverageCols.readableSchool / readableDistrict | Se leyó el manual de la escuela / Solo se leyó el del distrito | Manual propio leído / Solo el del distrito | Column headings. |
| method.coverageCols.none | No se encontró | Sin manual | The column means "no handbook found". |
| method.limits (5th item) | … y enumeramos cada error. | … y publicamos cada error. | The English "list every miss" means publish. "enumeramos" sounds technical. |
| map.legendLabel | Clave del mapa | Leyenda del mapa | "Leyenda" is the normal word, and "clave" is already used for "answer key". |
| map.colShare | Proporción | Porcentaje | The column shows a %. |
| map.panelNotRead | Aún no hemos leído ningún manual de aquí. | Aún no hemos leído ningún manual de este condado. | "de aquí" is vague on a map. |
| district.scopeDistrict | Manual del distrito; cuenta para todas las escuelas de aquí | Manual del distrito; se aplica a todas sus escuelas | "cuenta para … de aquí" is a literal copy. |
| district.sharedOne / sharedMany | … de una escuela de aquí. / … de las {total} escuelas de aquí. | … de una escuela de este distrito. / … de las {total} escuelas de este distrito. | Same reason. |
| check.noneTitle | No encontramos nada de las leyes que revisamos | No encontramos nada sobre las leyes que revisamos | "nada de" reads wrong. |
| og.altHome / og.altSchool | … revisados con la ley estatal / … revisado con la ley de California | … revisados según la ley estatal / … revisado según la ley de California | Use the same phrase as site.tagline ("revisados según la ley estatal"). |
| story.stage.now | Revisada | Ya se revisa | The English is "Checked now", meaning the site checks it today. "Revisada" alone sounds finished. |
| story.how.shortlist | Seleccionar | Filtrar | It's the step where code narrows the sentences down. "Seleccionar" sounds like an action the user takes. |

## Checked and fine (no change)

- **note.body** (the email to the school): polite usted plural ("¿Podrían decirme…?"), with the right wording-rule sentence.
- "Esto no es asesoría legal." is common in US Spanish, so keep it.
- The method, history, data and meta pages read naturally, apart from the lines above.
- Quotes use «…», which is correct. Numbers keep `{placeholders}`; I saw none missing.
- story.s4Title uses first person singular ("que pude encontrar"), which matches the "I, not we" rule for the video.
