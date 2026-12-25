// A made-up /family/<id> must not make the server read every school's results: that takes seconds each time.
import { beforeEach, expect, it, vi } from "vitest";

const scan = vi.hoisted(() => vi.fn(() => new Map()));
vi.mock("@/lib/ui/published-families", () => ({ publishedFamilies: scan }));

import { generateMetadata } from "@/app/(en)/family/[id]/page";
import { loadReuse } from "@/lib/ui/data";

const open = (id: string) => generateMetadata({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) });

beforeEach(() => scan.mockClear());

it("answers a made-up id from the short list, without the full scan", async () => {
  await open("no-such-family");
  expect(scan).not.toHaveBeenCalled();
});

it("does the full check for an id that is in the data", async () => {
  await open(loadReuse()!.sentenceFamilies[0].id);
  expect(scan).toHaveBeenCalledOnce();
});
