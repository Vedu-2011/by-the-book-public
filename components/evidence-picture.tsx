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
      className="group relative block overflow-hidden bg-paper"
      data-testid="evidence-picture"
    >
      {/* The inner layer can zoom toward the marked sentence (the home page's pinned scene does), clipped by the link. */}
      <span
        className="evidence-inner relative block"
        style={{
          transformOrigin: `${((row.boxes[0]?.x ?? 0.5) + (row.boxes[0]?.w ?? 0) / 2) * 100}% ${((row.boxes[0]?.y ?? 0.5) + (row.boxes[0]?.h ?? 0) / 2) * 100}%`,
        }}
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
      {row.boxes.map((b, i) => (
        // The red pen: a faint red wash that keeps the page's black text black (multiply), and a red box drawn around
        // the sentence on top (never colour alone).
        <span
          key={i}
          aria-hidden
          data-part="mark"
          className="pointer-events-none absolute"
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
        >
          <span className="absolute inset-0 bg-[var(--pen-tint)]/70 mix-blend-multiply" />
          <span className="absolute -inset-[2px] rounded-[2px] border-2 border-pen" />
        </span>
      ))}
      </span>
      {/* The link's name is the alt text (the sentence), then this. */}
      <span className="sr-only"> {zoomLabel}</span>
    </a>
  );
}
