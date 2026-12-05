// /il/school/<id>: one Illinois school (components/state-pages.tsx StateSchool), with Illinois ids and links and
// "appears to conflict with Illinois law". While Illinois is not live it says "coming soon" and shows no finding.
import type { Metadata } from "next";
import { schoolParams, StateSchool, stateSchoolMeta } from "@/components/state-pages";

const PRERENDER_CAP = 300;
// Cache Components needs at least one prerendered path; this id has the right shape and matches no school.
const PLACEHOLDER_ID = "000000000000000";

export function generateStaticParams() {
  return schoolParams("IL", PRERENDER_CAP, PLACEHOLDER_ID);
}

export async function generateMetadata({ params }: PageProps<"/il/school/[id]">): Promise<Metadata> {
  return stateSchoolMeta("IL", decodeURIComponent((await params).id));
}

// params are awaited outside Suspense, like the California pages: one finished HTML page per id (docs/AUDIT-1.md P2).
export default function IllinoisSchoolPage({ params }: PageProps<"/il/school/[id]">) {
  return <Content params={params} />;
}

async function Content({ params }: { params: PageProps<"/il/school/[id]">["params"] }) {
  const { id } = await params;
  return <StateSchool code="IL" id={decodeURIComponent(id)} />;
}
