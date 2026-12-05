// The shape of public-data/live/states/il/legislative.json. Its own file (no "server-only") so the browser test checks
// a file with the same rules the site uses.
import { z } from "zod";

const DistrictSchema = z.object({
  district: z.string().regex(/^\d{1,3}$/),
  name: z.string(),
  schools: z.number().int().nonnegative(),
  handbooksRead: z.number().int().nonnegative(),
  handbooksThatAppearToConflict: z.number().int().nonnegative(),
  schoolIds: z.array(z.string()),
});

export const LegislativeSchema = z.object({
  generatedAt: z.string(),
  // The generatedAt of the Illinois index the file was built from; must equal today's index exactly.
  indexGeneratedAt: z.string(),
  sources: z.object({
    schools: z.object({ name: z.string(), url: z.string().url() }),
    tiger: z.object({ name: z.string(), vintage: z.string(), house: z.string().url(), senate: z.string().url() }),
  }),
  counts: z.object({
    schoolsInIndex: z.number().int(),
    placedInBothChambers: z.number().int(),
    notPlaced: z.number().int(),
    indexHandbooksRead: z.number().int(),
    indexHandbooksThatAppearToConflict: z.number().int(),
  }),
  houseDistricts: z.array(DistrictSchema),
  senateDistricts: z.array(DistrictSchema),
});
