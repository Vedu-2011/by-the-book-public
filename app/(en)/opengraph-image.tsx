// Share image for the home page: the headline counts (all live states, from the data) and the featured handbook sentence.
import { ogImage, OG_SIZE } from "@/app/_og/card";
import { pickProof } from "@/app/_lib/proof";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";
import { loadAllResults, loadRule } from "@/lib/ui/data";
import { stateSummaries, totalHeadline } from "@/lib/ui/state-data";
import { translator, type Lang } from "@/lib/ui/i18n";
import { displayTitle } from "@/lib/ui/doc-title";

export const alt = translator("en").t("og.altHome");
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return homeImage("en");
}

/** Also used by the Spanish home page (app/es/opengraph-image.tsx). */
export async function homeImage(lang: Lang) {
  const { t, tCount } = translator(lang);
  // The same total as the home headline: every live state added up (California only until Illinois is on).
  const headline = totalHeadline(stateSummaries());
  // The same example the home page shows (polish 2).
  const proof = pickProof(loadAllResults(), HOME_EXAMPLE_CDS);
  const rule = proof ? loadRule(proof.finding.ruleId) : null;
  return ogImage({
    headline: `${tCount("home.read", headline.handbooksRead)} ${tCount("home.conflict", headline.handbooksWithConflict)}`,
    quote: proof?.finding.quote,
    quoteSource: proof
      ? t("og.source", { page: proof.finding.page, title: displayTitle(proof.doc, lang) })
      : undefined,
    footer: rule ? t("og.lawFooter", { cite: rule.law.cite }) : t("site.footer"),
  });
}
