import { z } from 'zod';

export const IssueCategorySchema = z.enum([
  'pothole',
  'garbage',
  'water_leakage',
  'streetlight',
  'drainage',
]);

export const IssueStatusSchema = z.enum([
  'reported',
  'in_progress',
  'needs_review',
  'reopened',
  'resolved',
]);

export const JurisdictionSchema = z.enum([
  'MCD',
  'PWD',
  'DJB',
  'NDMC',
  'DDA',
  'Noida Authority',
  'GMDA',
]);

export const LanguageCodeSchema = z.enum(['en', 'hi', 'hinglish']);

export const SafeIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);

export const ReportSnippetSchema = z
  .object({
    id: SafeIdSchema,
    language: LanguageCodeSchema,
    text: z.string().min(1),
    submittedAgoLabel: z.string(),
    authorLabel: z.string(),
  })
  .strict();

export const SampleIssueSchema = z
  .object({
    id: SafeIdSchema,
    title: z.string().min(1),
    language: LanguageCodeSchema,
    category: IssueCategorySchema,
    status: IssueStatusSchema,
    severity: z.number().int().min(1).max(5),
    wardZone: z.string().min(1),
    areaLabel: z.string().min(1),
    jurisdiction: JurisdictionSchema,
    evidenceCount: z.number().int().min(1),
    confirmCount: z.number().int().min(0),
    updatedAtIso: z.string().datetime(),
    isCanonicalHighlight: z.boolean().optional(),
    snippets: z.array(ReportSnippetSchema).optional(),
  })
  .strict();

export const ImpactStatsSchema = z
  .object({
    canonicalIssues: z.number().int().min(0),
    totalEvidenceReports: z.number().int().min(0),
    duplicatesConsolidated: z.number().int().min(0),
    noiseReductionPercent: z.number().int().min(0).max(100),
    activeWards: z.number().int().min(0),
  })
  .strict();

export type IssueCategory = z.infer<typeof IssueCategorySchema>;
export type IssueStatus = z.infer<typeof IssueStatusSchema>;
export type Jurisdiction = z.infer<typeof JurisdictionSchema>;
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;
export type SafeId = z.infer<typeof SafeIdSchema>;
export type ReportSnippet = z.infer<typeof ReportSnippetSchema>;
export type SampleIssue = z.infer<typeof SampleIssueSchema>;
export type ImpactStats = z.infer<typeof ImpactStatsSchema>;

export type PortErrorCode =
  | 'NOT_IMPLEMENTED'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNAVAILABLE'
  | 'FORBIDDEN'
  | 'CONFLICT';

export interface PortError {
  code: PortErrorCode;
  message: string;
  ownerPhase?: number;
}

export type PortResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: PortError };
