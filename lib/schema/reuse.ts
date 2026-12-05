import { z } from "zod";

const school = z.object({ cds: z.string(), name: z.string(), districtCds: z.string(), district: z.string() }).strict();
const sentenceMember = z.object({ docId: z.string(), title: z.string(), page: z.number().int().positive(), schoolYear: z.string().nullable(), districtCds: z.string().nullable(), district: z.string().nullable(), schools: z.array(school), text: z.string(), normalized: z.string(), differencesFromWording: z.array(z.object({ commonWords: z.string(), memberWords: z.string() }).strict()), words: z.number().int().nonnegative(), alignmentScore: z.number(), similarity: z.number(), shorterCoverage: z.number().min(0).max(1), longestExactRun: z.number().int().nonnegative(), sourceIds: z.array(z.string()), matchesSavedLaw: z.array(z.string()) }).strict();
const sentenceFamily = z.object({ id: z.string(), wording: z.string(), earliestInOurData: z.string().nullable(), variantCount: z.number().int().nonnegative(), handbookCount: z.number().int().nonnegative(), schoolCount: z.number().int().nonnegative(), districtCount: z.number().int().nonnegative(), ruleIds: z.array(z.string()), members: z.array(sentenceMember) }).strict();
const handbookMember = z.object({ docId: z.string(), title: z.string(), schoolYear: z.string().nullable(), districtCds: z.string(), district: z.string().nullable(), schools: z.array(school), pages: z.array(z.number().int().positive()), words: z.number().int().nonnegative(), fiveWordRuns: z.number().int().nonnegative() }).strict();
const stretch = z.object({ docA: z.string(), pageA: z.number().int().positive(), docB: z.string(), pageB: z.number().int().positive(), jaccard: z.number().min(0).max(1), smallerBookCoverage: z.number().min(0).max(1), exactSharedRuns: z.number().int().nonnegative(), runsAtLeast5: z.number().int().nonnegative(), runsAtLeast10: z.number().int().nonnegative(), longestWords: z.number().int().nonnegative(), sharedText: z.string(), truncated: z.boolean(), attributionLine: z.string().nullable() }).strict();
const handbookFamily = z.object({ id: z.string(), kind: z.enum(["same-district", "cross-district"]), districtCds: z.string().nullable(), handbookCount: z.number().int().nonnegative(), schoolCount: z.number().int().nonnegative(), districtCount: z.number().int().nonnegative(), earliestInOurData: z.string().nullable(), members: z.array(handbookMember), sharedStretches: z.array(stretch) }).strict();

export const ReuseSchema = z.object({
  generatedAt: z.string(),
  sourceFindingsGeneratedAt: z.string(),
  method: z.object({ sentenceCandidateWords: z.number(), sentenceMinimumExactWords: z.number(), sentenceMinimumNormalizedScore: z.number(), sentenceMinimumAlignedWords: z.number(), sentenceMinimumShorterCoverage: z.number(), handbookFingerprint: z.string(), sameDistrictMinimumSharedWords: z.number(), crossDistrictMinimumSharedWords: z.number(), notes: z.array(z.string()) }).strict(),
  totals: z.object({ sentenceFamilies: z.number(), sentenceMembers: z.number(), clearFindings: z.number(), clearSourceRecords: z.number(), clearFindingsInMultiDistrictFamilies: z.number(), shareClearFindingsMultiDistrict: z.number(), handbookFamilies: z.number(), sameDistrictHandbookFamilies: z.number(), crossDistrictHandbookFamilies: z.number(), handbooksInFamilies: z.number(), savedReaderCalls: z.number(), savedReaderRecords: z.number(), distinctSavedPassageHashes: z.number(), distinctSavedPassagesAfterCleaning: z.number().nullable(), readOnceSavings: z.number().nullable() }).strict(),
  readOnceNote: z.string(),
  sentenceFamilies: z.array(sentenceFamily),
  handbookFamilies: z.array(handbookFamily),
  answerDifferences: z.array(z.object({ familyId: z.string(), ruleId: z.string(), docId: z.string(), page: z.number(), level: z.string(), reason: z.string() }).strict()),
}).strict();
export type ReuseData = z.infer<typeof ReuseSchema>;
