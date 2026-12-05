import { homeImage } from "@/app/(en)/opengraph-image";
import { OG_SIZE } from "@/app/_og/card";
import { translator } from "@/lib/ui/i18n";

export const alt = translator("es").t("og.altHome");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return homeImage("es");
}
