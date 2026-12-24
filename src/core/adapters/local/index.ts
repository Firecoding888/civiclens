import { getValidatedPhase1Issues } from '@/core/adapters/local/fixture';
import { computeImpactStats } from '@/core/domain/metrics';
import {
  SafeIdSchema,
  SampleIssueSchema,
  type ImpactStats,
  type SampleIssue,
} from '@/core/domain/types';
import type {
  AiPipelinePort,
  AuthPort,
  IssueRepository,
  ModerationRepository,
  ReportRepository,
  StoragePort,
} from '@/core/ports';

export function createLocalIssueRepository(): IssueRepository {
  return {
    async getImpactStats(): Promise<ImpactStats> {
      const issues = getValidatedPhase1Issues();
      return computeImpactStats(issues);
    },

    async listSampleIssues(limit = 3): Promise<SampleIssue[]> {
      const issues = getValidatedPhase1Issues();
      const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 3;
      return issues
        .slice(0, safeLimit)
        .map((issue) => SampleIssueSchema.parse(issue));
    },

    async getIssueById(id: string): Promise<SampleIssue | null> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return null;
      }
      const match = getValidatedPhase1Issues().find(
        (issue) => issue.id === parsedId.data,
      );
      return match ? SampleIssueSchema.parse(match) : null;
    },

    async getConvergencePreview(): Promise<SampleIssue> {
      const issues = getValidatedPhase1Issues();
      const highlight =
        issues.find((issue) => issue.id === 'dl-rd-001') ??
        issues.find((issue) => issue.isCanonicalHighlight) ??
        issues[0];
      return SampleIssueSchema.parse(highlight);
    },

    async listPublicIssues() {
      return [];
    },

    async getPublicIssueById() {
      return null;
    },
  };
}

export function createLocalReportRepository(): ReportRepository {
  return {
    async submitDraft() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Report submission ships in Phase 6 (AI Reporting Assistant).',
        },
      };
    },
    async listMyReports() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 4,
          message:
            'Resident report listings ship in Phase 4 (Resident Dashboard).',
        },
      };
    },
  };
}

export function createLocalModerationRepository(): ModerationRepository {
  return {
    async listTriageQueue() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 9,
          message:
            'Moderation triage queue ships in Phase 9 (Moderation & Accountability).',
        },
      };
    },
    async transitionIssueStatus() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 9,
          message:
            'Moderator status transitions ship in Phase 9 (Moderation & Accountability).',
        },
      };
    },
  };
}

export function createLocalAiPipelinePort(): AiPipelinePort {
  return {
    async classifyReport() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Multimodal issue classification ships in Phase 6 (Bedrock/mock pipeline).',
        },
      };
    },
    async transcribeVoice() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Voice transcription ships in Phase 6 (Amazon Transcribe/mock pipeline).',
        },
      };
    },
    async generateEmbedding() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 7,
          message:
            'Cross-lingual embedding generation ships in Phase 7 (Deduplication Engine).',
        },
      };
    },
  };
}

export function createLocalStoragePort(): StoragePort {
  return {
    async createPresignedUpload() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 2,
          message:
            'Presigned S3 upload URLs ship in Phase 2 (AWS Infrastructure).',
        },
      };
    },
    async getPublicReadUrl() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 2,
          message: 'Evidence read URLs ship in Phase 2 (AWS Infrastructure).',
        },
      };
    },
  };
}

export function createLocalAuthPort(): AuthPort {
  return {
    async getCurrentSession() {
      return {
        ok: true,
        data: null,
      };
    },
    async getUserProfile() {
      return {
        ok: true,
        data: null,
      };
    },
    async updateHideNamePublicly() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 3,
          message: 'Local profile privacy persistence is wired in Task 3.',
        },
      };
    },
  };
}
