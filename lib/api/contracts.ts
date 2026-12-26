import { z } from "zod";

export const ApiStateSchema = z.enum(["CA", "IL", "MN", "OK"]);
export type ApiState = z.infer<typeof ApiStateSchema>;

const count = z.number().int().nonnegative();

export const ApiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }).strict(),
}).strict();

export const SchoolSummarySchema = z.object({
  cds: z.string().min(1),
  state: ApiStateSchema,
  name: z.string().min(1),
  district: z.string().min(1),
  county: z.string().min(1),
  city: z.string().min(1),
  gradeLow: z.string(),
  gradeHigh: z.string(),
  charter: z.boolean(),
  website: z.string().nullable(),
  clearFindings: count,
  possibleFindings: count,
}).strict();
export type SchoolSummary = z.infer<typeof SchoolSummarySchema>;

export const FindingProofSchema = z.object({
  quote: z.string().min(1),
  page: z.number().int().positive(),
  handbookLink: z.string().url(),
  dateRead: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lawCitation: z.string().min(1),
  lawLink: z.string().url(),
  level: z.enum(["clear", "possible"]),
  status: z.enum(["open", "fixed"]),
  line: z.literal("Appears to conflict with the law quoted. Not legal advice."),
}).strict();
export type FindingProof = z.infer<typeof FindingProofSchema>;

export const SchoolDetailSchema = z.object({
  school: SchoolSummarySchema,
  handbookStatus: z.enum(["findings", "none_found", "other_document", "unconfirmed", "no_handbook", "unreadable", "not_checked"]),
  checkedAt: z.string().nullable(),
  findings: z.array(FindingProofSchema),
}).strict();
export type SchoolDetail = z.infer<typeof SchoolDetailSchema>;

export const SchoolSearchSchema = z.object({
  items: z.array(SchoolSummarySchema),
  total: count,
  page: z.number().int().positive(),
  pageSize: z.number().int().positive().max(100),
  pages: count,
}).strict();

export const LawSchema = z.object({
  id: z.string().min(1),
  state: ApiStateSchema,
  title: z.string().min(1),
  citation: z.string().min(1),
  url: z.string().url(),
  summary: z.string(),
  text: z.string().nullable(),
}).strict();
export type ApiLaw = z.infer<typeof LawSchema>;

export const StateStatsSchema = z.object({
  code: ApiStateSchema,
  name: z.string().min(1),
  dataDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  schools: count,
  handbooksRead: count,
  handbooksWithFindings: count,
  handbooksFixed: count,
  activeLaws: count,
  clearFindings: count,
  possibleFindings: count,
}).strict();
export type StateStats = z.infer<typeof StateStatsSchema>;

export const StatsResponseSchema = z.object({ states: z.array(StateStatsSchema) }).strict();
export const StatesResponseSchema = z.object({ states: z.array(StateStatsSchema) }).strict();
export const LawsResponseSchema = z.object({ laws: z.array(LawSchema) }).strict();

export const OpenApiSchema = z.record(z.string(), z.unknown());
