import type { PublicMapPayload } from '@/core/domain/map-analytics';
import type { PublicIssueDTO } from '@/core/domain/public-dto';
import type { ResidentDashboardDTO } from '@/core/domain/resident-dashboard';
import type {
  ImpactStats,
  IssueCategory,
  IssueStatus,
  LanguageCode,
  PortResult,
  SampleIssue,
} from '@/core/domain/types';
import type { AdapterModes } from '@/lib/env';

export interface IssueRepository {
  getImpactStats(): Promise<ImpactStats>;
  listSampleIssues(limit?: number): Promise<SampleIssue[]>;
  getIssueById(id: string): Promise<SampleIssue | null>;
  getConvergencePreview(): Promise<SampleIssue>;
  listPublicIssues(options?: {
    limit?: number;
    includeMerged?: boolean;
    locale?: 'en' | 'hi';
  }): Promise<PublicIssueDTO[]>;
  getPublicIssueById(
    id: string,
    options?: { locale?: 'en' | 'hi' },
  ): Promise<PublicIssueDTO | null>;
  listPublicMapIssues(): Promise<PublicMapPayload>;
  getResidentDashboardData(userId: string): Promise<ResidentDashboardDTO>;
}

export interface ReportRepository {
  submitDraft(input: {
    category?: IssueCategory;
    description: string;
    language: LanguageCode;
    hideNamePublicly: boolean;
  }): Promise<PortResult<{ reportId: string }>>;
  listMyReports(): Promise<PortResult<SampleIssue[]>>;
}

export interface ModerationRepository {
  listTriageQueue(): Promise<PortResult<SampleIssue[]>>;
  transitionIssueStatus(input: {
    issueId: string;
    nextStatus: IssueStatus;
    note: string;
  }): Promise<PortResult<{ issueId: string; status: IssueStatus }>>;
}

export interface AiPipelinePort {
  classifyReport(input: {
    text: string;
    language?: LanguageCode;
  }): Promise<
    PortResult<{
      category: IssueCategory;
      severity: number;
      normalizedTitleEn: string;
      mode: 'live_aws' | 'demo_fallback';
    }>
  >;
  transcribeVoice(input: {
    storageKey: string;
    languageHint: 'auto' | 'hi-IN' | 'en-IN';
  }): Promise<
    PortResult<{
      transcript: string;
      detectedLanguage: string;
    }>
  >;
  generateEmbedding(input: {
    text: string;
  }): Promise<
    PortResult<{
      vector: number[];
      modelId: string;
    }>
  >;
}

export interface StoragePort {
  createPresignedUpload(input: {
    fileName: string;
    contentType: string;
    entityId: string;
  }): Promise<
    PortResult<{
      uploadUrl: string;
      storageKey: string;
    }>
  >;
  getPublicReadUrl(storageKey: string): Promise<PortResult<{ url: string }>>;
}

export interface AuthPort {
  getCurrentSession(): Promise<
    PortResult<{
      userId: string;
      displayName: string;
      groups: string[];
      mode: 'local' | 'cognito';
    } | null>
  >;
  getUserProfile(userId: string): Promise<
    PortResult<{
      userId: string;
      displayName: string;
      role: 'residents' | 'moderators' | 'analysts';
      hideNamePublicly: boolean;
    } | null>
  >;
  updateHideNamePublicly(
    userId: string,
    hideNamePublicly: boolean,
    defaults?: {
      displayName?: string;
      role?: 'residents' | 'moderators' | 'analysts';
    },
  ): Promise<PortResult<{ userId: string; hideNamePublicly: boolean }>>;
}

export interface CivicPorts {
  modes: AdapterModes;
  issues: IssueRepository;
  reports: ReportRepository;
  moderation: ModerationRepository;
  ai: AiPipelinePort;
  storage: StoragePort;
  auth: AuthPort;
}
