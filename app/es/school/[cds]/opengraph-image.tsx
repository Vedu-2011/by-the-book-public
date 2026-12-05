import { schoolImage } from "@/app/(en)/school/[cds]/opengraph-image";
import { OG_SIZE } from "@/app/_og/card";
import { translator } from "@/lib/ui/i18n";

export const alt = translator("es").t("og.altSchool");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ cds: string }> }) {
  return schoolImage((await params).cds, "es");
}
