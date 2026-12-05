// Share image for /il (app/_og/states.tsx).
import { OG_SIZE } from "@/app/_og/card";
import { illinoisImage } from "@/app/_og/states";
import { translator } from "@/lib/ui/i18n";

export const alt = translator("en").t("og.altIllinois");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return illinoisImage("en");
}
