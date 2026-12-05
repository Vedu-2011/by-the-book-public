// Home page "By state": a small US map. Only the states the site covers are coloured (accent colour when live, striped while
// their law is still "Coming soon"); every other state is a light, cached background image (public/us-states.svg).
// Picture only: the counts and links are the "By state" labels in components/state-counts.tsx, so it is hidden from
// screen readers.
// Shapes: lib/ui/geo/make-us-states.ts (US Census Bureau 2017 boundaries via us-atlas, Albers USA).
import geo from "@/lib/ui/geo/us-covered.json";
import type { StateSummary } from "@/lib/ui/state-data";
import type { StateCode } from "@/lib/ui/states";

const LIVE_FILL = "#e9a68b"; // between --brick-tint and --brick
const PATTERN_ID = "us-map-soon";

export function UsMap({ states, className = "" }: { states: readonly StateSummary[]; className?: string }) {
  const byCode = new Map(states.map((s) => [s.code, s]));
  return (
    <div aria-hidden="true" className={`relative ${className}`.trim()} data-testid="us-map">
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here */}
      <img
        src="/us-states.svg"
        alt=""
        loading="lazy"
        decoding="async"
        width={geo.width}
        height={geo.height}
        className="block h-auto w-full"
      />
      <svg viewBox={`0 0 ${geo.width} ${geo.height}`} className="absolute inset-0 h-full w-full" focusable="false">
        <defs>
          <pattern id={PATTERN_ID} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="9" height="9" fill="#fbe3d6" />
            <line x1="0" y1="0" x2="0" y2="9" stroke="#e9a68b" strokeWidth="4" />
          </pattern>
        </defs>
        {geo.states.map((g) => {
          const s = byCode.get(g.code as StateCode);
          return (
            <path
              key={g.code}
              d={g.d}
              data-state={g.code}
              data-live={s?.live ? "true" : "false"}
              fill={s?.live ? LIVE_FILL : `url(#${PATTERN_ID})`}
              stroke="#eef2f6"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    </div>
  );
}
