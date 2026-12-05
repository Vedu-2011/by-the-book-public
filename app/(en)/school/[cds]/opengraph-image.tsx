// Share image for a school page: the school, what we found, and the handbook sentence when there is one.
import { mergeRepeats, shareFinding } from "@/lib/ui/laws";
import { ogImage, OG_SIZE } from "@/app/_og/card";
import { loadResult, loadRule, loadSchool } from "@/lib/ui/data";
import { translator, type Lang } from "@/lib/ui/i18n";
import { schoolStatus } from "@/lib/ui/school-status";
import { displayTitle } from "@/lib/ui/doc-title";

export const alt = translator("en").t("og.altSchool");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ cds: string }> }) {
  return schoolImage((await params).cds, "en");
}

/** Also used by the Spanish school page (app/es/school/[cds]/opengraph-image.tsx). */
export async function schoolImage(cds: string, lang: Lang) {
  const { t } = translator(lang);
  const school = loadSchool(cds);
  if (!school) return ogImage({ headline: t("site.tagline"), footer: t("site.footer") });
  const result = loadResult(cds);
  const status = schoolStatus(result);
  const finding = shareFinding(mergeRepeats(result?.findings ?? []).findings);
  const doc = finding ? result?.docs.find((d) => d.id === finding.docId) : undefined;
  const rule = finding ? loadRule(finding.ruleId) : null;
  const kicker = `${school.district}, ${school.city}`;

  if (!finding || (status !== "clear" && status !== "possible")) {
    return ogImage({
      kicker,
      headline: school.name,
      footer: t("og.statusFooter", { status: t(`status.${status}`) }),
    });
  }
  return ogImage({
    kicker,
    headline: t(status === "clear" ? "og.schoolClear" : "og.schoolMaybe", { school: school.name }),
    quote: finding.quote,
    quoteSource: t("og.source", { page: finding.page, title: displayTitle(doc, lang) }),
    footer: rule ? t("og.lawFooter", { cite: rule.law.cite }) : t("site.footer"),
  });
}
