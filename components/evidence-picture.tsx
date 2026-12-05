// The school's own page, cut out around the sentence, with the sentence marked. The mark is a dark outline box AND a
// soft fill (never colour alone); the sentence is in the alt text. Tapping the picture opens it full size (zoom).
// No client code: works on server pages and inside the /check client component alike.
import Image from "next/image";
import type { EvidenceRow } from "@/lib/ui/evidence";

interface EvidencePictureProps {
  row: EvidenceRow;
  /** Says what the picture shows, with the sentence word for word. */
  alt: string;
  /** Read after the alt text, e.g. "(opens the picture full size)". */
  zoomLabel: string;
  /** The home page's first picture loads first (it is the largest paint on a phone). */
  priority?: boolean;
  /** Width the picture is shown at, for the image service (smaller file on a phone). */
  sizes?: string;
}

export function EvidencePicture({
  row,
  alt,
  zoomLabel,
  priority = false,
  sizes = "(min-width: 1024px) 640px, 100vw",
}: EvidencePictureProps) {
  return (
    <a
      href={row.image}
      className="group relative block overflow-hidden rounded-md bg-paper"
      data-testid="evidence-picture"
    >
      <Image
        src={row.image}
        width={row.width}
        height={row.height}
        alt={alt}
        sizes={sizes}
        priority={priority}
        className="block h-auto w-full"
      />
      {/* The link's name is the alt text (the sentence), then this. */}
      <span className="sr-only"> {zoomLabel}</span>
      {row.boxes.map((b, i) => (
        // Two layers: a fill that turns any colour under it (the page's own highlight) into the accent's hue while
        // keeping black text black (mix-blend "color"), and the accent outline box on top (never colour alone).
        <span
          key={i}
          aria-hidden
          className="pointer-events-none absolute"
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
        >
          <span className="absolute inset-0 rounded-[3px] bg-brick mix-blend-color" />
          <span className="absolute inset-0 rounded-[3px] bg-[var(--brick-tint)]/40 mix-blend-multiply" />
          <span className="absolute inset-0 rounded-[3px] border-2 border-brick" />
        </span>
      ))}
    </a>
  );
}
