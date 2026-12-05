// A still California map for /story: each county filled by its share of read handbooks with a clear match (the same
// colors as /map), striped where no handbook was read yet. Made for recording, so nothing on it is clickable.
import { BUCKET_FILL } from "@/lib/ui/map";

export interface StoryMapCounty {
  fips: string;
  d: string;
  /** null = no handbook read yet. */
  bucket: number | null;
}

interface StoryMapProps {
  width: number;
  height: number;
  counties: StoryMapCounty[];
  /** What the map shows, for screen readers. */
  label: string;
  className?: string;
}

export function StoryMap({ width, height, counties, label, className = "" }: StoryMapProps) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className={className}>
      <defs>
        <pattern id="story-unread" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="#f4f6f9" />
          <line x1="0" y1="0" x2="0" y2="7" stroke="#b7c3d1" strokeWidth="2.5" />
        </pattern>
      </defs>
      {counties.map((c) => (
        <path
          key={c.fips}
          d={c.d}
          fill={c.bucket === null ? "url(#story-unread)" : BUCKET_FILL[c.bucket]}
          stroke="#ffffff"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}
