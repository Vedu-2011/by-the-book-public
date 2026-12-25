// /il/legislative/<house|senate>/<n>: one Illinois House or Senate district, its counts and its schools
// (components/il-legislative.tsx), every number from public-data/live/states/il/legislative.json.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { districtName, IlLegislativeDistrict } from "@/components/il-legislative";
import { t } from "@/lib/ui/i18n";
import { CHAMBERS, chamberDistricts, findDistrict, isChamber, legislativePath, loadIlLegislative } from "@/lib/ui/il-legislative";
import { officialAddress } from "@/lib/ui/site-url";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

// Cache Components needs at least one prerendered path; with no file yet this one matches no district.
const PLACEHOLDER = { chamber: "house", district: "0" };

export function generateStaticParams() {
  const file = loadIlLegislative();
  const params = file
    ? CHAMBERS.flatMap((chamber) =>
        chamberDistricts(file, chamber).map((d) => ({ chamber: chamber as string, district: String(Number(d.district)) })),
      )
    : [];
  return params.length > 0 ? params : [PLACEHOLDER];
}

export async function generateMetadata({ params }: PageProps<"/il/legislative/[chamber]/[district]">): Promise<Metadata> {
  const { chamber, district } = await params;
  const file = loadIlLegislative();
  if (!file || !isChamber(chamber) || !findDistrict(file, chamber, district)) return { title: t("notFound.title") };
  const name = districtName(chamber, district);
  return { title: name, description: t("il.legislative.metaDistrict", { district: name }), alternates: officialAddress(legislativePath(chamber, district)) };
}

export default function IllinoisLegislativePage({ params }: PageProps<"/il/legislative/[chamber]/[district]">) {
  return <Content params={params} />;
}

async function Content({ params }: { params: PageProps<"/il/legislative/[chamber]/[district]">["params"] }) {
  const { chamber, district } = await params;
  if (!isChamber(chamber)) notFound();
  return <IlLegislativeDistrict chamber={chamber} district={district} />;
}
