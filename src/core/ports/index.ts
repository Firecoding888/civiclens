import type {
  CheckDuplicatesRequest,
  CheckDuplicatesResponse,
  UnlinkReportResult,
} from '@/core/domain/duplicate-detection';
import type {
  ConfirmIssueResponse,
  IssueViewerState,
  ReopenIssueResponse,
} from '@/core/domain/issue-timeline';
import type { PublicMapPayload } from '@/core/domain/map-analytics';
import type { PublicIssueDTO } from '@/core/domain/public-dto';
import type {
  AiExtraction,
  AiProvenance,
  ReportJobRecord,
  SubmitReportRequest,
  SubmitReportResult,
  VoiceLanguageHint,
} from '@/core/domain/report-intake';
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
  getIssueViewerState?(
    id: string,
    viewer: { userId: string; groups: readonly string[] },
  ): Promise<IssueViewerState>;
  toggleIssueConfirmation?(input: {
    id: string;
    action: 'confirm' | 'unconfirm';
    userId: string;
    displayName: string;
    role: 'residents' | 'moderators' | 'analysts';
  }): Promise<PortResult<ConfirmIssueResponse>>;
  reopenResolvedIssue?(input: {
    id: string;
    note: string;
    expectedVersion: number;
    photoKey?: string | null;
    userId: string;
    displayName: string;
    role: 'residents' | 'moderators' | 'analysts';
    groups: readonly string[];
  }): Promise<PortResult<ReopenIssueResponse>>;
}

export interface ReportRepository {
  submitDraft(input: {
    category?: IssueCategory;
    description: string;
    language: LanguageCode;
    hideNamePublicly: boolean;
  }): Promise<PortResult<{ reportId: string }>>;
  listMyReports(): Promise<PortResult<SampleIssue[]>>;
  submitReport?(
    input: SubmitReportRequest & {
      reporterUserId: string;
      reporterDisplayName: string;
      reporterRole: 'residents' | 'moderators' | 'analysts';
      queryEmbedding?: { vector: number[]; modelId: string } | null;
      documentEmbedding?: { vector: number[]; modelId: string } | null;
      aiMode?: 'live_aws' | 'demo_fallback';
      now?: Date;
    },
  ): Promise<PortResult<SubmitReportResult>>;
  findDuplicateCandidates?(
    input: CheckDuplicatesRequest & {
      queryEmbedding: { vector: number[]; modelId: string } | null;
      aiMode: 'live_aws' | 'demo_fallback';
      now?: Date;
    },
  ): Promise<PortResult<CheckDuplicatesResponse>>;
  unlinkAutoLinkedReport?(input: {
    reportId: string;
    actorUserId: string;
    expectedVersion?: number;
    reason?: string;
    documentEmbedding?: { vector: number[]; modelId: string } | null;
  }): Promise<PortResult<UnlinkReportResult>>;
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
    inputType?: 'search_document' | 'search_query';
    category?: IssueCategory;
  }): Promise<
    PortResult<{
      vector: number[];
      modelId: string;
      mode: 'live_aws' | 'demo_fallback';
    }>
  >;
  extractStructuredReport?(input: {
    descriptionText: string;
    editedTranscript?: string;
    photoBytes?: Uint8Array;
    photoMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    photoFileName?: string;
    lat: number;
    lng: number;
  }): Promise<
    PortResult<{
      extraction: AiExtraction;
      provenance: AiProvenance;
    }>
  >;
  dispatchTranscribeJob?(input: {
    jobId: string;
    ownerUserId: string;
    audioKey: string;
    languageHint: VoiceLanguageHint;
  }): Promise<PortResult<ReportJobRecord>>;
  dispatchAnalyzeJob?(input: {
    jobId: string;
    ownerUserId: string;
    descriptionText: string;
    editedTranscript?: string;
    photoKey?: string;
    audioKey?: string;
    photoFileName?: string;
    languageHint?: VoiceLanguageHint;
    lat: number;
    lng: number;
  }): Promise<PortResult<ReportJobRecord>>;
}

export interface StoragePort {
  createPresignedUpload(input: {
    fileName: string;
    contentType: string;
    entityId: string;
    sizeBytes?: number;
    kind?: 'photo' | 'audio';
  }): Promise<
    PortResult<{
      uploadUrl: string;
      storageKey: string;
      mode?: 's3' | 'local';
      expiresIn?: number;
    }>
  >;
  getPublicReadUrl(storageKey: string): Promise<PortResult<{ url: string }>>;
  getObjectBytes?(
    storageKey: string,
    maxBytes: number,
  ): Promise<PortResult<{ bytes: Uint8Array; contentType: string | null }>>;
  putJobRecord?(job: ReportJobRecord): Promise<PortResult<{ jobId: string }>>;
  getJobRecord?(
    jobId: string,
    ownerUserIdHint?: string,
  ): Promise<PortResult<ReportJobRecord | null>>;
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
