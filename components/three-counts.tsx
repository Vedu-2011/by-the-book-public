// One sentence that names the three counts and their units, the same on /method, /how-we-check and /judges.
import { formatNumber as n, t } from "@/lib/ui/i18n";
import type { ThreeCounts as Counts } from "@/lib/ui/three-counts";

export function ThreeCounts({ counts, className = "" }: { counts: Counts; className?: string }) {
  return (
    <p id="three-counts" className={`max-w-[62ch] ${className}`} data-testid="three-counts">
      {t("threeCounts.line", {
        handbooks: n(counts.handbooks),
        rows: n(counts.rows),
        caIl: n(counts.caIlRows),
        other: n(counts.otherRows),
      })}
    </p>
  );
}
