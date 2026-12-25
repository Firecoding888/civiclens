import { z } from 'zod';

import {
  PublicAiProvenanceSchema,
  type PublicAiProvenance,
} from '@/core/domain/issue-timeline';
import {
  IssueCategorySchema,
  JurisdictionSchema,
  LanguageCodeSchema,
  SafeIdSchema,
  type IssueStatus,
} from '@/core/domain/types';

export const Open311StatusSchema = z.enum(['open', 'closed']);

export const WorkflowStatusSchema = z.enum([
  'reported',
  'in_progress',
  'needs_review',
  'reopened',
  'resolved',
  'merged',
  'rejected',
]);

export const MediaTypeSchema = z.enum(['photo', 'audio', 'text']);

export const PublicAssetPathSchema = z
  .string()
  .min(1)
  .refine(
    (value) =>
      value.startsWith('/') &&
      !value.startsWith('//') &&
      !value.includes('\\') &&
      !value.includes('..') &&
      !/^https?:\/\//i.test(value),
    {
      message: 'publicAssetPath must be a safe relative path starting with /',
    },
  )
  .nullable();

export const MASKED_AUTHOR_LABELS = {
  en: 'Verified Resident',
  hi: 'सत्यापित निवासी',
} as const;

export function maskAuthorName(options: {
  displayName: string;
  profileHideNamePublicly: boolean;
  reportHideNamePublicly?: boolean;
  locale?: 'en' | 'hi';
}): string {
  const locale = options.locale === 'hi' ? 'hi' : 'en';
  const fallback = MASKED_AUTHOR_LABELS[locale];
  if (options.profileHideNamePublicly || options.reportHideNamePublicly) {
    return fallback;
  }
  const trimmed = options.displayName.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export const PublicEvidenceDTOSchema = z
  .object({
    id: SafeIdSchema,
    mediaType: MediaTypeSchema,
    language: LanguageCodeSchema,
    originalText: z.string().min(1),
    normalizedTextEn: z.string().min(1),
    publicAssetPath: PublicAssetPathSchema,
    transcriptText: z.string().nullable(),
    authorLabel: z.string().min(1),
    createdAtIso: z.string().datetime(),
  })
  .strict();

export const PublicTimelineEventDTOSchema = z
  .object({
    id: z.string().min(1),
    eventType: z.string().min(1),
    actorLabel: z.string().min(1),
    summary: z.string().min(1),
    originalText: z.string().nullable(),
    normalizedTextEn: z.string().nullable(),
    language: LanguageCodeSchema.nullable(),
    statusFrom: z.string().nullable(),
    statusTo: z.string().nullable(),
    statusNotes: z.string().nullable(),
    createdAtIso: z.string().datetime(),
    aiProvenance: PublicAiProvenanceSchema.nullable().optional(),
    mediaType: MediaTypeSchema.nullable().optional(),
    publicAssetPath: PublicAssetPathSchema.optional(),
    evidenceKey: SafeIdSchema.nullable().optional(),
  })
  .strict();

export const PublicIssueDTOSchema = z
  .object({
    id: SafeIdSchema,
    title: z.string().min(1),
    summaryEn: z.string().min(1),
    language: LanguageCodeSchema,
    category: IssueCategorySchema,
    open311Status: Open311StatusSchema,
    workflowStatus: WorkflowStatusSchema,
    severity: z.number().int().min(1).max(5),
    wardZone: z.string().min(1),
    areaLabel: z.string().min(1),
    jurisdiction: JurisdictionSchema,
    lat: z.number().finite().min(-90).max(90),
    lng: z.number().finite().min(-180).max(180),
    evidenceCount: z.number().int().min(0),
    confirmCount: z.number().int().min(0),
    uniqueReporters: z.number().int().min(0),
    corroborationScore: z.number().finite(),
    priorityIndex: z.number().finite(),
    isCanonicalHighlight: z.boolean(),
    mergedIntoIssueId: SafeIdSchema.nullable(),
    resolutionNote: z.string().nullable(),
    version: z.number().int().min(1).default(1),
    updatedAtIso: z.string().datetime(),
    evidenceItems: z.array(PublicEvidenceDTOSchema),
    timelineEvents: z.array(PublicTimelineEventDTOSchema),
  })
  .strict();

export type Open311Status = z.infer<typeof Open311StatusSchema>;
export type WorkflowStatus = z.infer<typeof WorkflowStatusSchema>;
export type MediaType = z.infer<typeof MediaTypeSchema>;
export type PublicEvidenceDTO = z.infer<typeof PublicEvidenceDTOSchema>;
export type PublicTimelineEventDTO = z.infer<typeof PublicTimelineEventDTOSchema>;
export type PublicIssueDTO = z.infer<typeof PublicIssueDTOSchema>;

export function filterPublicTimelineEvents<
  T extends { visibility: 'public' | 'internal' },
>(events: readonly T[]): T[] {
  return events.filter((event) => event.visibility === 'public');
}

export function mapWorkflowToSampleStatus(
  workflowStatus: WorkflowStatus,
): IssueStatus {
  if (workflowStatus === 'merged' || workflowStatus === 'rejected') {
    return 'needs_review';
  }
  return workflowStatus;
}

export interface ToPublicIssueInput {
  issue: {
    publicKey: string;
    title: string;
    summaryEn: string;
    language: z.infer<typeof LanguageCodeSchema>;
    category: z.infer<typeof IssueCategorySchema>;
    open311Status: Open311Status;
    workflowStatus: WorkflowStatus;
    severity: number;
    wardZone: string;
    areaLabel: string;
    jurisdiction: z.infer<typeof JurisdictionSchema>;
    lat: number;
    lng: number;
    evidenceCount: number;
    confirmCount: number;
    uniqueReporters: number;
    corroborationScore: number;
    priorityIndex: number;
    isCanonicalHighlight: boolean;
    resolutionNote: string | null;
    version?: number;
    updatedAtIso: string;
  };
  mergedIntoPublicKey: string | null;
  evidenceItems: readonly {
    publicKey: string;
    mediaType: MediaType;
    language: z.infer<typeof LanguageCodeSchema>;
    originalText: string;
    normalizedTextEn: string;
    publicAssetPath: string | null;
    transcriptText: string | null;
    authorLabel: string;
    createdAtIso: string;
  }[];
  timelineEvents: readonly {
    id: string;
    eventType: string;
    visibility: 'public' | 'internal';
    actorLabel: string;
    summary: string;
    originalText: string | null;
    normalizedTextEn: string | null;
    language: z.infer<typeof LanguageCodeSchema> | null;
    statusFrom: string | null;
    statusTo: string | null;
    statusNotes: string | null;
    createdAtIso: string;
    aiProvenance?: PublicAiProvenance | null;
    mediaType?: MediaType | null;
    publicAssetPath?: string | null;
    evidenceKey?: string | null;
  }[];
}

/**
 * Strictly constructs and validates a PII-stripped PublicIssueDTO from
 * explicitly allowlisted fields, dropping internal timeline events and
 * resolving merged target UUIDs to publicKey slugs.
 */
export function toPublicIssueDTO(input: ToPublicIssueInput): PublicIssueDTO {
  const { issue } = input;
  const publicEvents = filterPublicTimelineEvents(input.timelineEvents);

  return PublicIssueDTOSchema.parse({
    id: issue.publicKey,
    title: issue.title,
    summaryEn: issue.summaryEn,
    language: issue.language,
    category: issue.category,
    open311Status: issue.open311Status,
    workflowStatus: issue.workflowStatus,
    severity: issue.severity,
    wardZone: issue.wardZone,
    areaLabel: issue.areaLabel,
    jurisdiction: issue.jurisdiction,
    lat: issue.lat,
    lng: issue.lng,
    evidenceCount: issue.evidenceCount,
    confirmCount: issue.confirmCount,
    uniqueReporters: issue.uniqueReporters,
    corroborationScore: issue.corroborationScore,
    priorityIndex: issue.priorityIndex,
    isCanonicalHighlight: issue.isCanonicalHighlight,
    mergedIntoIssueId: input.mergedIntoPublicKey,
    resolutionNote: issue.resolutionNote,
    version: issue.version ?? 1,
    updatedAtIso: issue.updatedAtIso,
    evidenceItems: input.evidenceItems.map((item) => ({
      id: item.publicKey,
      mediaType: item.mediaType,
      language: item.language,
      originalText: item.originalText,
      normalizedTextEn: item.normalizedTextEn,
      publicAssetPath: item.publicAssetPath,
      transcriptText: item.transcriptText,
      authorLabel: item.authorLabel,
      createdAtIso: item.createdAtIso,
    })),
    timelineEvents: publicEvents.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      actorLabel: event.actorLabel,
      summary: event.summary,
      originalText: event.originalText,
      normalizedTextEn: event.normalizedTextEn,
      language: event.language,
      statusFrom: event.statusFrom,
      statusTo: event.statusTo,
      statusNotes: event.statusNotes,
      createdAtIso: event.createdAtIso,
      ...(event.aiProvenance !== undefined
        ? { aiProvenance: event.aiProvenance }
        : {}),
      ...(event.mediaType !== undefined ? { mediaType: event.mediaType } : {}),
      ...(event.publicAssetPath !== undefined
        ? { publicAssetPath: event.publicAssetPath }
        : {}),
      ...(event.evidenceKey !== undefined
        ? { evidenceKey: event.evidenceKey }
        : {}),
    })),
  });
}
