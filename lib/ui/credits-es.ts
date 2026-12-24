// Spanish for the /es/method credits list (docs/CREDITS.md stays English). Keyed by the exact English text;
// a line with no Spanish here is shown in English with lang="en". tests/ui/credits-es.test.ts checks coverage.
export const CREDITS_ES: Record<string, string> = {
  "App and site": "App y sitio",
  Pipeline: "Proceso de lectura",
  "Testing and tools": "Pruebas y herramientas",
  "Hosting and services": "Alojamiento y servicios",
  "Data and law sources": "Fuentes de datos y de leyes",
  "AI tools": "Herramientas de IA",

  "The website framework, and the starter template the app began from": "El framework del sitio y la plantilla inicial con la que empezó la app",
  UI: "Interfaz",
  "Renders the React app in the browser": "Muestra la app de React en el navegador",
  "One language for the site, the engine and the pipeline": "Un solo lenguaje para el sitio, el motor y el proceso de lectura",
  Styling: "Estilos",
  "Connects Tailwind CSS to the Next.js Turbopack build": "Conecta Tailwind CSS con la compilación Turbopack de Next.js",
  "Component setup and theme variables": "Configuración de componentes y variables del tema",
  "Accessible building blocks under shadcn/ui": "Piezas accesibles debajo de shadcn/ui",
  "Icons (installed by shadcn/ui)": "Íconos (instalados por shadcn/ui)",
  "Component variants (installed by shadcn/ui)": "Variantes de componentes (instaladas por shadcn/ui)",
  "Class-name helper (installed by shadcn/ui)": "Ayuda para nombres de clase (instalada por shadcn/ui)",
  "Animation utilities (installed by shadcn/ui)": "Utilidades de animación (instaladas por shadcn/ui)",
  "The data contracts in lib/schema": "Los contratos de datos en lib/schema",
  "Read-only Streamable HTTP MCP endpoint and tool registration": "Punto de acceso MCP de solo lectura (Streamable HTTP) y registro de herramientas",
  "Protocol types used by the MCP server and client packages": "Tipos del protocolo que usan los paquetes de servidor y cliente MCP",
  "School search in the browser, no server": "Búsqueda de escuelas en el navegador, sin servidor",
  "Keeps file-reading code out of the browser bundle": "Mantiene el código que lee archivos fuera del paquete del navegador",
  "Interface font, headlines and numbers (replaced Atkinson Hyperlegible Next in design pass 1, Nov 26)":
    "Fuente de la interfaz, los titulares y los números (reemplazó a Atkinson Hyperlegible Next en la primera ronda de diseño, 26 de nov.)",
  "Font for words quoted from a real document (handbook sentences, law text)": "Fuente para las palabras citadas de un documento real (frases de manuales, texto de leyes)",
  "Font used by the pipeline's local review page (pipeline/live/page.html)": "Fuente de la página local de revisión del proceso de lectura (pipeline/live/page.html)",
  "Fonts for the generated share images (Open Graph), design pass 2, Nov 26": "Fuentes de las imágenes para compartir (Open Graph), segunda ronda de diseño, 26 de nov.",
  "Body text in the Chrome extension popup (with the Archivo 600/800 and Literata files above), Dec 20":
    "Texto de la ventana de la extensión de Chrome (con los archivos Archivo 600/800 y Literata de arriba), 20 de dic.",
  "Draws the share images for the home and school pages from the data": "Dibuja con los datos las imágenes para compartir de la portada y de las páginas de escuela",
  "The Census county and state shapes as TopoJSON (used once to make lib/ui/geo/ca-counties.json, il-counties.json, us-covered.json and public/us-states.svg)":
    "Las formas de condados y estados del Censo en TopoJSON (se usaron una vez para hacer lib/ui/geo/ca-counties.json, il-counties.json, us-covered.json y public/us-states.svg)",
  "Home page motion: word reveals, the opening statement and the pinned \"How I check a handbook\" scene": "Movimiento de la portada: palabras que aparecen, la frase inicial y la escena fija «Cómo reviso un manual»",
  "Smooth scrolling on the home page only": "Desplazamiento suave, solo en la portada",
  "An earlier 3D handbook page; the code is kept, but the site does not show it": "Una página de manual en 3D anterior; el código se conserva, pero el sitio no la muestra",
  "Renders that 3D page from React (not shown on the site)": "Dibuja esa página 3D desde React (no se muestra en el sitio)",
  "The soft shadow under that 3D page (not shown on the site)": "La sombra suave debajo de esa página 3D (no se muestra en el sitio)",
  "TypeScript types for three.js": "Tipos de TypeScript para three.js",
  "Turns that TopoJSON into county outlines (one-time script)": "Convierte ese TopoJSON en contornos de condados (script de una sola vez)",
  "Map projection (conic equal-area) for the county outlines (one-time script)": "Proyección del mapa (cónica de áreas iguales) para los contornos de condados (script de una sola vez)",

  "Turns handbook PDFs into text, page by page": "Convierte los PDF de los manuales en texto, página por página",
  "Second, independent checker for the logic check (engine/logic): the same rules run through a real SMT solver and must agree with the plain TypeScript checker":
    "Segundo revisor, independiente, de la prueba lógica (engine/logic): las mismas reglas pasan por un solucionador SMT real y deben coincidir con el revisor en TypeScript",
  "Second PDF text extraction attempt when unpdf cannot read a PDF; runs locally and sends no document to a service":
    "Segundo intento de sacar el texto de un PDF cuando unpdf no puede leerlo; corre en la computadora y no envía ningún documento a un servicio",
  "Turns .docx handbooks into text": "Convierte los manuales .docx en texto",
  "Calls the Claude model that reads shortlisted handbook passages (engine reader)": "Llama al modelo Claude que lee los pasajes preseleccionados de los manuales (lector del motor)",

  "Unit tests": "Pruebas unitarias",
  "In-memory MCP client used to exercise every published tool in tests": "Cliente MCP en memoria que prueba cada herramienta publicada",
  "Bundles the Chrome extension popup (extension/build.mjs), Dec 20": "Empaqueta la ventana de la extensión de Chrome (extension/build.mjs), 20 de dic.",
  "The extension's popup and its activeTab permission (extension/manifest.json), Dec 20": "La ventana de la extensión y su permiso activeTab (extension/manifest.json), 20 de dic.",
  "Runs TypeScript scripts (pipeline and engine)": "Ejecuta los scripts de TypeScript (proceso de lectura y motor)",
  Linting: "Revisión de estilo del código",
  "Type checking for Node.js, React, D3 geo and TopoJSON": "Revisión de tipos para Node.js, React, D3 geo y TopoJSON",
  "Screenshots and keyboard smoke test (run locally, not in the repo)": "Capturas de pantalla y prueba rápida con teclado (se corren en la computadora, no están en el repositorio)",
  "Browser checks: search speed with 10,000 made-up schools, keyboard path, screenshots": "Pruebas en el navegador: velocidad de búsqueda con 10,000 escuelas inventadas, recorrido con teclado, capturas",
  "Accessibility check on the main pages": "Prueba de accesibilidad en las páginas principales",
  "Writes the Parquet copies of the research tables (research/dataset/build-tables.ts), Dec 21": "Escribe las copias Parquet de las tablas de investigación (research/dataset/build-tables.ts), 21 de dic.",
  "Packs the research release zip (by-the-book-data-*.zip), Dec 21": "Empaqueta el zip de datos de investigación (by-the-book-data-*.zip), 21 de dic.",

  "Hosting and preview links": "Alojamiento y enlaces de vista previa",
  "Code hosting": "Alojamiento del código",
  'Daily limits for /check and the "report a mistake" box': "Límites diarios para /check y para el cuadro de «reportar un error»",
  'Saved copies of handbook pages, shown as the "saved over the years" timeline with a link to each copy (docs/ARCHIVE.md)':
    "Copias guardadas de las páginas de manuales, que se muestran en la línea de tiempo «guardado a lo largo de los años» con un enlace a cada copia (docs/ARCHIVE.md)",

  "Source for the real school names, CDS codes, grades and websites in public-data/live/; downloaded Nov 25, 2026. The pipeline drops the phone, fax and administrator-name columns. Its NCESDist and NCESSchool columns give the NCES ids in the research tables (research/dataset/ca-nces.json, made by research/dataset/ca-nces.ts, Dec 21).":
    "Fuente de los nombres reales de las escuelas, los códigos CDS, los grados y los sitios web en public-data/live/; descargada el 25 de nov. de 2026. El proceso de lectura quita las columnas de teléfono, fax y nombre del administrador. Sus columnas NCESDist y NCESSchool dan los identificadores NCES de las tablas de investigación (research/dataset/ca-nces.json, hecho con research/dataset/ca-nces.ts, 21 de dic.).",
  'Source for the defiance-only suspension counts beside handbook findings in public-data/live/practice/defiance.json public-data/live/suspension/ca.json and public-data/live/suspension/ca-disability.json (the "students with disabilities" rows of the same file; school pages, /method); raw files and hashes are documented in docs/PRACTICE.md.':
    "Fuente de las cifras de suspensiones solo por desafío que aparecen junto a los hallazgos en public-data/live/practice/defiance.json, public-data/live/suspension/ca.json y public-data/live/suspension/ca-disability.json (las filas de «estudiantes con discapacidades» del mismo archivo; páginas de escuela, /method); los archivos originales y sus hashes están en docs/PRACTICE.md.",
  'Read for the "written vs. real" check beyond California (Dec 17, 2026). Research only: no data from them is published or shown on the site. Findings and why: docs/WRITTEN-VS-REAL-STATES.md.':
    "Se leyeron para la comparación «lo escrito frente a lo real» fuera de California (17 de dic. de 2026). Solo investigación: ningún dato de ellos se publica ni se muestra en el sitio. Resultados y razones: docs/WRITTEN-VS-REAL-STATES.md.",
  "The public handbook links and the short, cited passages in public-data/live/results/. Each result links to the school's source file. The app does not publish a whole handbook.":
    "Los enlaces públicos a los manuales y los pasajes cortos y citados en public-data/live/results/. Cada resultado enlaza al archivo de la escuela. La app no publica ningún manual completo.",
  "County outlines used by the California and Illinois maps, and the state outlines on the home page US map; 2017 files at 1:10,000,000 scale.":
    "Contornos de condados para los mapas de California e Illinois, y contornos de estados para el mapa de EE. UU. de la portada; archivos de 2017 a escala 1:10,000,000.",
  "The active recess rule. The official text and source details are saved in engine/laws/edc-49056.md.": "La regla de recreo activa. El texto oficial y los datos de la fuente están guardados en engine/laws/edc-49056.md.",
  "Restraint and seclusion. A draft rule, still being tested, so the site doesn't show what it finds yet. Text saved in engine/laws/edc-49005.md; § 56521.1 and § 48915.5 saved too.":
    "Sujeción y aislamiento. Una regla en borrador, todavía en prueba, así que el sitio aún no muestra lo que encuentra. Texto guardado en engine/laws/edc-49005.md; también se guardaron § 56521.1 y § 48915.5.",
  "Illinois play-time rule. Formerly § 27-6.3; renumbered by P.A. 104-391.": "Regla de tiempo de juego de Illinois. Antes § 27-6.3; cambió de número con la P.A. 104-391.",
  "Illinois public school and district records. File downloaded Nov 26, 2026; its LastUpdated field was Nov 25, 2026. The NCES ID is retained for a possible join to NCES Common Core of Data geography; NCES was not used as the Illinois school list.":
    "Registros de escuelas y distritos públicos de Illinois. Archivo descargado el 26 de nov. de 2026; su campo LastUpdated decía 25 de nov. de 2026. Se guarda el ID de NCES para una posible unión con la geografía del NCES Common Core of Data; NCES no se usó como lista de escuelas de Illinois.",
  "Coordinates joined by NCES ID to place Illinois schools in legislative districts; retrieved Dec 1, 2026.": "Coordenadas unidas por ID de NCES para ubicar las escuelas de Illinois en distritos legislativos; obtenidas el 1 de dic. de 2026.",
  "District enrollment, number of schools, agency type and locale (city/suburb/town/rural) in data/derived/district-demographics.csv (served at /data/district-demographics.csv), joined on the NCES LEA id by pipeline/demographics/build.ts; downloaded Dec 23, 2026. Codebook: docs/data/district-demographics-codebook.md.":
    "Matrícula, número de escuelas, tipo de agencia y localidad (ciudad/suburbio/pueblo/rural) de cada distrito en data/derived/district-demographics.csv (disponible en /data/district-demographics.csv), unidos por el ID de distrito (LEA) de NCES con pipeline/demographics/build.ts; descargado el 23 de dic. de 2026. Libro de códigos: docs/data/district-demographics-codebook.md.",
  "Illinois House and Senate district boundary polygons for the school-location assignment; 2026 vintage, retrieved Dec 1, 2026.":
    "Polígonos de los distritos de la Cámara y el Senado de Illinois para asignar la ubicación de cada escuela; versión 2026, obtenidos el 1 de dic. de 2026.",
  "Official coordinate geography lookup used to independently check ten Illinois school points against the TIGER/Line district assignments; retrieved Dec 1, 2026.":
    "Búsqueda geográfica oficial por coordenadas que se usó para revisar por separado diez escuelas de Illinois contra las asignaciones de distrito de TIGER/Line; obtenida el 1 de dic. de 2026.",
  "public-data/sample/ supplies fictional examples for development; it is separate from the real published school records in public-data/live/.":
    "public-data/sample/ trae ejemplos inventados para el desarrollo; está separado de los registros reales de escuelas publicados en public-data/live/.",

  "Helped build the codebase across project phases": "Ayudó a construir el código en todas las fases del proyecto",
  "Planning, architecture, task prompts, and the planner AI answer key (Claude Opus 5.5 plus rows re-labeled with Claude Fable 5.2; see public-data/live/bench.json)":
    "Planeación, arquitectura, instrucciones de tareas y la clave de respuestas de la IA planificadora (Claude Opus 5.5 más filas reetiquetadas con Claude Fable 5.2; ver public-data/live/bench.json)",
  "Code, documentation, code review, and the independent blind AI answer key in public-data/live/bench.json": "Código, documentación, revisión de código y la clave de respuestas ciega e independiente de IA en public-data/live/bench.json",
  "Model / price": "Modelo / precio",
  "claude-haiku-5-5 · $0.10 / million input tokens and $0.50 / million output tokens for prompts up to 100K tokens (checked Nov 25, 2026)":
    "claude-haiku-5-5 · $0.10 por millón de tokens de entrada y $0.50 por millón de tokens de salida, para instrucciones de hasta 100K tokens (revisado el 25 de nov. de 2026)",
  "claude-haiku-5-5 · $0.10 / $0.50 per million input / output tokens": "claude-haiku-5-5 · $0.10 / $0.50 por millón de tokens de entrada / salida",
  "claude-sonnet-5-5 · $2 / $10 per million input / output tokens": "claude-sonnet-5-5 · $2 / $10 por millón de tokens de entrada / salida",
  "claude-opus-5-5 · $4 / $20 per million input / output tokens": "claude-opus-5-5 · $4 / $20 por millón de tokens de entrada / salida",
  "claude-sonnet-5-5 · $2 / $10 per million input / output tokens (checked Nov 29, 2026 on platform.claude.com/docs/en/about-claude/pricing)":
    "claude-sonnet-5-5 · $2 / $10 por millón de tokens de entrada / salida (revisado el 29 de nov. de 2026 en platform.claude.com/docs/en/about-claude/pricing)",
  "Runs the starter notebook for researchers (notebooks/starter.ipynb) and its test, Dec 23": "Ejecuta el cuaderno de inicio para investigadores (notebooks/starter.ipynb) y su prueba, 23 de dic.",
  "Saved the outputs inside the starter notebook, Dec 23": "Guardó los resultados dentro del cuaderno de inicio, 23 de dic.",
  "Runs the starter script for researchers (scripts/starter.R), Dec 23": "Ejecuta el script de inicio para investigadores (scripts/starter.R), 23 de dic.",
};
