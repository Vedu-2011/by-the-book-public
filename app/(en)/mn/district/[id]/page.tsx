// /mn/district/<id>: a Minnesota district's schools, each linking to its Minnesota school page; once Minnesota is live each
// school shows its status (components/state-pages.tsx StateDistrict).
import type { Metadata } from "next";
import { StateDistrict, stateDistrictMeta } from "@/components/state-pages";
import { loadStateDistrictIds } from "@/lib/ui/state-data";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

const PRERENDER_CAP = 100;
// Cache Components needs at least one prerendered path; this id has the right shape and matches no district.
const PLACEHOLDER_ID = "00000000000000";

export function generateStaticParams() {
  const ids = loadStateDistrictIds("MN").slice(0, PRERENDER_CAP);
  return (ids.length > 0 ? ids : [PLACEHOLDER_ID]).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/mn/district/[id]">): Promise<Metadata> {
  return stateDistrictMeta("MN", decodeURIComponent((await params).id));
}

// params are awaited outside Suspense, like the California pages: one finished HTML page per id (docs/AUDIT-1.md P2).
export default function MinnesotaDistrictPage({ params }: PageProps<"/mn/district/[id]">) {
  return <Content params={params} />;
}

async function Content({ params }: { params: PageProps<"/mn/district/[id]">["params"] }) {
  const { id } = await params;
  return <StateDistrict code="MN" id={decodeURIComponent(id)} />;
}
