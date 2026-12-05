// A stand-in for Codex's checkDocument, used only when CHECK_ENGINE=fake, so the /check page can be built and tested
// before the real engine lands. It returns the made-up sample finding, pointed at the link that was checked.
import sample from "@/public-data/sample/results/99000010100001.json";
import { FindingSchema } from "@/lib/schema";
import type { CheckEngine } from "@/lib/ui/check";

const wait = () => new Promise((r) => setTimeout(r, Number(process.env.CHECK_FAKE_STEP_MS ?? 400)));

export const fakeCheckEngine: CheckEngine = async (input, { onProgress }) => {
  const passages = 4;
  onProgress?.({ stage: "fetching" });
  await wait();
  onProgress?.({ stage: "reading", done: 12, total: 12 });
  await wait();
  onProgress?.({ stage: "shortlisting" });
  await wait();
  for (let i = 1; i <= passages; i++) {
    onProgress?.({ stage: "checking", done: i, total: passages });
    await wait();
  }
  onProgress?.({ stage: "done" });
  if (input.url?.includes("nothing-found")) return { findings: [], pagesRead: 12, costUsd: 0, notes: [] };
  const finding = FindingSchema.parse(sample.findings[0]);
  return {
    findings: [{ ...finding, id: "check-1", sourceUrl: input.url ?? "" }],
    pagesRead: 12,
    costUsd: 0,
    notes: [],
  };
};
