// The school search file, built once at build time (no request data is read, so Next prerenders it).
// The browser downloads it and searches locally: no server call per keystroke.
import { loadSchools } from "@/lib/ui/data";
import { buildSearchIndex, type SearchSchool } from "@/lib/ui/search";
import { loadStateSchools } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

export function GET(): Response {
  // Every state: California's schools, then each other state's once its data is published (its pages say "coming
  // soon" until its card is switched on). A school's link goes to its own state's pages (/il, /mn, /ok).
  const schools: SearchSchool[] = [
    ...loadSchools().map((s) => ({ ...s, state: "CA" as const })),
    ...OTHER_STATES.flatMap((code) => loadStateSchools(code).map((s) => ({ ...s, state: code }))),
  ];
  const index = buildSearchIndex(schools);
  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
