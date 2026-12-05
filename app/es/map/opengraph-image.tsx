// Share image for /es/map (app/_og/states.tsx).
import { OG_SIZE } from "@/app/_og/card";
import { californiaImage } from "@/app/_og/states";
import { translator } from "@/lib/ui/i18n";

export const alt = translator("es").t("og.altCalifornia");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return californiaImage("es");
}
