// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  filterPublicTimelineEvents,
  maskAuthorName,
  PublicEvidenceDTOSchema,
  PublicIssueDTOSchema,
  toPublicIssueDTO,
} from '@/core/domain/public-dto';

const VALID_ISSUE_INPUT = {
  issue: {
    publicKey: 'dl-rd-001',
    title: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
    summaryEn: 'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4.',
    language: 'en' as const,
    category: 'pothole' as const,
    open311Status: 'open' as const,
    workflowStatus: 'in_progress' as const,
    severity: 4,
    wardZone: 'Connaught Place',
    areaLabel: 'Connaught Place',
    jurisdiction: 'NDMC' as const,
    lat: 28.6328,
    lng: 77.2195,
    evidenceCount: 1,
    confirmCount: 8,
    uniqueReporters: 1,
    corroborationScore: 0.72,
    priorityIndex: 72,
    isCanonicalHighlight: true,
    resolutionNote: null,
    updatedAtIso: '2026-12-24T06:45:00.000Z',
  },
  mergedIntoPublicKey: null,
  evidenceItems: [
    {
      publicKey: 'rep-rc-001',
      mediaType: 'photo' as const,
      language: 'en' as const,
      originalText: 'Large pothole outside Rajiv Chowk Gate 4.',
      normalizedTextEn: 'Large pothole outside Rajiv Chowk Gate 4.',
      publicAssetPath: '/seed-evidence/pothole-preview.svg',
      transcriptText: null,
      authorLabel: 'Aarav Mehta',
      createdAtIso: '2026-12-24T04:45:00.000Z',
    },
  ],
  timelineEvents: [
    {
      id: 'evt-public-1',
      eventType: 'evidence_added',
      visibility: 'public' as const,
      actorLabel: 'Aarav Mehta',
      summary: 'Added photo evidence',
      originalText: 'Large pothole outside Rajiv Chowk Gate 4.',
      normalizedTextEn: 'Large pothole outside Rajiv Chowk Gate 4.',
      language: 'en' as const,
      statusFrom: null,
      statusTo: null,
      statusNotes: null,
      createdAtIso: '2026-12-24T04:45:00.000Z',
    },
    {
      id: 'evt-internal-1',
      eventType: 'internal_triage_note',
      visibility: 'internal' as const,
      actorLabel: 'Priya Sharma',
      summary: 'INTERNAL-TRIAGE-NOTE-ONLY',
      originalText: null,
      normalizedTextEn: null,
      language: 'en' as const,
      statusFrom: null,
      statusTo: null,
      statusNotes: 'INTERNAL-TRIAGE-NOTE-ONLY',
      createdAtIso: '2026-12-24T05:00:00.000Z',
    },
  ],
};

describe('maskAuthorName', () => {
  it('shows real display name when opt-in hideNamePublicly is OFF', () => {
    expect(
      maskAuthorName({
        displayName: 'Aarav Mehta',
        profileHideNamePublicly: false,
      }),
    ).toBe('Aarav Mehta');
  });

  it('masks to Verified Resident (EN) / सत्यापित निवासी (HI) when profile or report flag is true', () => {
    expect(
      maskAuthorName({
        displayName: 'Aarav Mehta',
        profileHideNamePublicly: true,
        locale: 'en',
      }),
    ).toBe('Verified Resident');
    expect(
      maskAuthorName({
        displayName: 'Aarav Mehta',
        profileHideNamePublicly: true,
        locale: 'hi',
      }),
    ).toBe('सत्यापित निवासी');
    expect(
      maskAuthorName({
        displayName: 'Aarav Mehta',
        profileHideNamePublicly: false,
        reportHideNamePublicly: true,
        locale: 'en',
      }),
    ).toBe('Verified Resident');
    expect(
      maskAuthorName({
        displayName: 'Aarav Mehta',
        profileHideNamePublicly: false,
        reportHideNamePublicly: true,
        locale: 'hi',
      }),
    ).toBe('सत्यापित निवासी');
  });
});

describe('Public DTO strict PII allowlists & timeline filtering', () => {
  it('strips internal timeline events via filterPublicTimelineEvents and toPublicIssueDTO', () => {
    const filtered = filterPublicTimelineEvents(VALID_ISSUE_INPUT.timelineEvents);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe('evt-public-1');

    const dto = toPublicIssueDTO(VALID_ISSUE_INPUT);
    expect(dto.timelineEvents).toHaveLength(1);
    expect(dto.timelineEvents[0]?.id).toBe('evt-public-1');
    expect(JSON.stringify(dto)).not.toContain('INTERNAL-TRIAGE-NOTE-ONLY');
  });

  it('defaults version to 1 on legacy inputs and accepts valid aiProvenance on timeline events', () => {
    const legacy = toPublicIssueDTO(VALID_ISSUE_INPUT);
    expect(legacy.version).toBe(1);

    const enriched = toPublicIssueDTO({
      ...VALID_ISSUE_INPUT,
      issue: { ...VALID_ISSUE_INPUT.issue, version: 4 },
      timelineEvents: [
        {
          ...VALID_ISSUE_INPUT.timelineEvents[0]!,
          aiProvenance: {
            taskType: 'classify_issue',
            modelId: 'local-seeded-classifier-v1',
            promptVersion: 'v1.0.0',
            mode: 'demo_fallback' as const,
            confidence: 0.91,
            factors: ['Category: pothole', 'Agency: NDMC'],
            isHumanOverridden: false,
            overrideNote: null,
          },
        },
      ],
    });
    expect(enriched.version).toBe(4);
    expect(enriched.timelineEvents[0]?.aiProvenance?.confidence).toBe(0.91);
  });

  it('rejects forbidden PII keys under .strict() at top level and inside aiProvenance', () => {
    const base = toPublicIssueDTO(VALID_ISSUE_INPUT);
    for (const forbiddenKey of [
      'email',
      'phone',
      'userId',
      'reporterId',
      'cognitoSub',
      's3Key',
      'internalNote',
      'overrideByUserId',
    ]) {
      const candidate = { ...base, [forbiddenKey]: 'leak' };
      expect(PublicIssueDTOSchema.safeParse(candidate).success).toBe(false);
    }

    const withLeakedProvenance = {
      ...base,
      timelineEvents: [
        {
          ...base.timelineEvents[0]!,
          aiProvenance: {
            modelId: 'local-seeded-classifier-v1',
            promptVersion: 'v1.0.0',
            mode: 'demo_fallback',
            confidence: 0.9,
            factors: ['Category: pothole'],
            isHumanOverridden: true,
            overrideNote: 'Checked',
            overrideByUserId: 'mod-uuid-secret',
          },
        },
      ],
    };
    expect(PublicIssueDTOSchema.safeParse(withLeakedProvenance).success).toBe(
      false,
    );
  });

  it('rejects external http:// or https:// asset URLs in PublicEvidenceDTOSchema', () => {
    const baseEv = VALID_ISSUE_INPUT.evidenceItems[0]!;
    expect(
      PublicEvidenceDTOSchema.safeParse({
        id: baseEv.publicKey,
        mediaType: baseEv.mediaType,
        language: baseEv.language,
        originalText: baseEv.originalText,
        normalizedTextEn: baseEv.normalizedTextEn,
        publicAssetPath: 'https://example.com/photo.jpg',
        transcriptText: null,
        authorLabel: baseEv.authorLabel,
        createdAtIso: baseEv.createdAtIso,
      }).success,
    ).toBe(false);

    expect(
      PublicEvidenceDTOSchema.safeParse({
        id: baseEv.publicKey,
        mediaType: baseEv.mediaType,
        language: baseEv.language,
        originalText: baseEv.originalText,
        normalizedTextEn: baseEv.normalizedTextEn,
        publicAssetPath: 'http://example.com/photo.jpg',
        transcriptText: null,
        authorLabel: baseEv.authorLabel,
        createdAtIso: baseEv.createdAtIso,
      }).success,
    ).toBe(false);
  });
});
