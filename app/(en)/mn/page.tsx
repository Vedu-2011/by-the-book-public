// /mn: Minnesota. The law (from the card and the text it points to), and once Minnesota is live its counts and counts
// per law (components/state-pages.tsx). Until its card is switched on it says "coming soon" and shows no quote.
import type { Metadata } from "next";
import { StateHome } from "@/components/state-pages";
import { t } from "@/lib/ui/i18n";

export function generateMetadata(): Metadata {
  return { title: t("states.MN"), description: t("mn.metaDescription") };
}

export default function MinnesotaPage() {
  return <StateHome code="MN" />;
}
