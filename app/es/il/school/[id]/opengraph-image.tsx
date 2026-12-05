// Share image for an Illinois school page in Spanish (app/_og/states.tsx).
import { OG_SIZE } from "@/app/_og/card";
import { illinoisSchoolImage } from "@/app/_og/states";
import { translator } from "@/lib/ui/i18n";

export const alt = translator("es").t("og.altIllinoisSchool");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  return illinoisSchoolImage((await params).id, "es");
}
