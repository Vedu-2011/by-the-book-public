// The Internet Archive copies behind the home page's proof sentence (the 'saved copies' timeline). Built at build time.
import { pickProof } from "@/app/_lib/proof";
import { loadAllResults, loadSavedTimeline } from "@/lib/ui/data";

export function GET(): Response {
  const proof = pickProof(loadAllResults());
  return Response.json({ timeline: proof ? (loadSavedTimeline([proof.finding])?.timeline ?? null) : null });
}
