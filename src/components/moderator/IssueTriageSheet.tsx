'use client';

import {
  AlertTriangleIcon,
  CameraIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  Loader2Icon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SplitIcon,
  Trash2Icon,
  XCircleIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { toast } from 'sonner';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { AiProvenancePopover } from '@/components/report/AiProvenancePopover';
import {
  compressAndStripExif,
  formatBytesKb,
} from '@/components/report/media-utils';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import {
  ALLOWED_STAGE_TRANSITIONS,
  ClosingPhotoCheckResponseSchema,
  MODERATION_NOTE_MAX_LENGTH,
  MODERATION_NOTE_MIN_LENGTH,
  MODERATION_OVERRIDE_NOTE_MAX_LENGTH,
  MODERATION_OVERRIDE_NOTE_MIN_LENGTH,
  MODERATION_REASON_MAX_LENGTH,
  MODERATION_REASON_MIN_LENGTH,
  ModeratorActionResponseSchema,
  OverrideIssueAiResponseSchema,
  type ClosingPhotoCheckResponse,
  type ModeratorIssueItem,
  type WorkflowStatus,
} from '@/core/domain/moderation';
import { IssueCategorySchema, type IssueCategory } from '@/core/domain/types';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface IssueTriageSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issue: ModeratorIssueItem | null;
  onMutated: () => Promise<void> | void;
  onConflict: () => void;
  onOpenSplit: (issue: ModeratorIssueItem) => void;
}

const ALL_CATEGORIES = IssueCategorySchema.options;
const SEVERITY_OPTIONS = [1, 2, 3, 4, 5] as const;

const STATUS_BADGE_STYLES: Record<WorkflowStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress:
    'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review:
    'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
  merged:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
  rejected:
    'border-destructive/20 bg-[var(--status-error-bg)] text-destructive',
};

function isSafePublicAssetPath(value: string | null | undefined): value is string {
  if (!value) return false;
  return (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.includes('..') &&
    !/^https?:\/\//i.test(value)
  );
}

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

interface IssueTriageFormProps {
  issue: ModeratorIssueItem;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onMutated: () => Promise<void> | void;
  onConflict: () => void;
  onOpenSplit: (issue: ModeratorIssueItem) => void;
}

function IssueTriageForm({
  issue,
  onClose,
  onBusyChange,
  onMutated,
  onConflict,
  onOpenSplit,
}: IssueTriageFormProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allowedTransitions = ALLOWED_STAGE_TRANSITIONS[issue.workflowStatus];

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickBusy, setQuickBusy] = useState<'verify' | 'reject' | null>(null);

  const [overrideCategory, setOverrideCategory] = useState<IssueCategory>(
    issue.category,
  );
  const [overrideSeverity, setOverrideSeverity] = useState<string>(
    String(issue.severity),
  );
  const [overrideNote, setOverrideNote] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [overrideBusy, setOverrideBusy] = useState(false);

  const [nextStatus, setNextStatus] = useState<WorkflowStatus | ''>(
    allowedTransitions[0] ?? '',
  );
  const [statusNote, setStatusNote] = useState('');
  const [stageError, setStageError] = useState<string | null>(null);
  const [stageBusy, setStageBusy] = useState(false);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoSizeBytes, setPhotoSizeBytes] = useState<number | null>(null);
  const [closingPhotoKey, setClosingPhotoKey] = useState<string | null>(null);
  const [photoUploadState, setPhotoUploadState] = useState<
    'idle' | 'uploading' | 'checking' | 'ready' | 'upload_error' | 'check_error'
  >('idle');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [closingPhotoCheck, setClosingPhotoCheck] =
    useState<ClosingPhotoCheckResponse | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const anyActionBusy =
    quickBusy !== null || overrideBusy || stageBusy;

  useEffect(() => {
    onBusyChange(anyActionBusy);
  }, [anyActionBusy, onBusyChange]);

  const clearClosingPhoto = () => {
    setClosingPhotoKey(null);
    setClosingPhotoCheck(null);
    setPhotoSizeBytes(null);
    setPhotoUploadState('idle');
    setPhotoError(null);
    setPhotoPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClosingPhotoChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    setPhotoError(null);
    setClosingPhotoCheck(null);
    setClosingPhotoKey(null);
    setPhotoUploadState('uploading');

    try {
      const compressed = await compressAndStripExif(selectedFile);
      const nextUrl = URL.createObjectURL(compressed.file);
      setPhotoPreviewUrl(nextUrl);
      setPhotoSizeBytes(compressed.compressedBytes);

      const presignRes = await fetch('/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          kind: 'photo',
          fileName: compressed.file.name,
          contentType: compressed.contentType,
          sizeBytes: compressed.compressedBytes,
        }),
      });

      if (!presignRes.ok) {
        throw new Error('PRESIGN_FAILED');
      }

      const presignData = (await presignRes.json()) as {
        uploadUrl?: unknown;
        storageKey?: unknown;
      };

      if (
        typeof presignData.uploadUrl !== 'string' ||
        !presignData.uploadUrl ||
        typeof presignData.storageKey !== 'string' ||
        !presignData.storageKey
      ) {
        throw new Error('PRESIGN_INVALID');
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': compressed.contentType },
        body: compressed.file,
      });

      if (!putRes.ok) {
        throw new Error('UPLOAD_FAILED');
      }

      const uploadedStorageKey = presignData.storageKey;
      setClosingPhotoKey(uploadedStorageKey);
      setPhotoUploadState('checking');

      // Immediately auto-trigger advisory closing-photo verification (D-10).
      try {
        const checkRes = await fetch(
          `/api/moderator/issues/${encodeURIComponent(issue.id)}/verify-closing-photo`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({
              photoKey: uploadedStorageKey,
              fileName: selectedFile.name,
            }),
          },
        );

        if (checkRes.status === 409) {
          onClose();
          onConflict();
          return;
        }

        if (!checkRes.ok) {
          setPhotoUploadState('check_error');
          setPhotoError(t.moderator.closingPhoto.checkError);
          return;
        }

        const rawCheck = (await checkRes.json()) as unknown;
        const parsedCheck = ClosingPhotoCheckResponseSchema.safeParse(rawCheck);
        if (!parsedCheck.success) {
          setPhotoUploadState('check_error');
          setPhotoError(t.moderator.closingPhoto.checkError);
          return;
        }

        setClosingPhotoCheck(parsedCheck.data);
        setPhotoUploadState('ready');
      } catch {
        setPhotoUploadState('check_error');
        setPhotoError(t.moderator.closingPhoto.checkError);
      }
    } catch {
      setPhotoPreviewUrl(null);
      setPhotoSizeBytes(null);
      setClosingPhotoKey(null);
      setPhotoUploadState('upload_error');
      setPhotoError(t.moderator.closingPhoto.uploadError);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleVerify = async () => {
    if (anyActionBusy || issue.workflowStatus === 'merged') return;
    setQuickError(null);
    setQuickBusy('verify');

    try {
      const response = await fetch(
        `/api/moderator/issues/${encodeURIComponent(issue.id)}/action`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            action: 'verify',
            expectedVersion: issue.version,
          }),
        },
      );

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        setQuickError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      const raw = (await response.json()) as unknown;
      if (!ModeratorActionResponseSchema.safeParse(raw).success) {
        setQuickError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      toast.success(t.moderator.triageSheet.verifySuccessToast);
      onClose();
      await onMutated();
    } catch {
      setQuickError(t.moderator.triageSheet.actionErrorFallback);
    } finally {
      setQuickBusy(null);
    }
  };

  const handleRejectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = rejectReason.trim();
    if (
      anyActionBusy ||
      issue.workflowStatus === 'merged' ||
      trimmed.length < MODERATION_REASON_MIN_LENGTH
    ) {
      return;
    }

    setQuickError(null);
    setQuickBusy('reject');

    try {
      const response = await fetch(
        `/api/moderator/issues/${encodeURIComponent(issue.id)}/action`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            action: 'reject',
            note: trimmed,
            expectedVersion: issue.version,
          }),
        },
      );

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        setQuickError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      const raw = (await response.json()) as unknown;
      if (!ModeratorActionResponseSchema.safeParse(raw).success) {
        setQuickError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      toast.success(t.moderator.triageSheet.rejectSuccessToast);
      onClose();
      await onMutated();
    } catch {
      setQuickError(t.moderator.triageSheet.actionErrorFallback);
    } finally {
      setQuickBusy(null);
    }
  };

  const handleOverrideSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = overrideNote.trim();
    const parsedSeverity = Number.parseInt(overrideSeverity, 10);
    if (
      anyActionBusy ||
      issue.workflowStatus === 'merged' ||
      trimmed.length < MODERATION_OVERRIDE_NOTE_MIN_LENGTH ||
      Number.isNaN(parsedSeverity) ||
      parsedSeverity < 1 ||
      parsedSeverity > 5
    ) {
      return;
    }

    setOverrideError(null);
    setOverrideBusy(true);

    try {
      const response = await fetch(
        `/api/moderator/issues/${encodeURIComponent(issue.id)}/override`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            expectedVersion: issue.version,
            category: overrideCategory,
            severity: parsedSeverity,
            overrideNote: trimmed,
          }),
        },
      );

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        setOverrideError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      const raw = (await response.json()) as unknown;
      if (!OverrideIssueAiResponseSchema.safeParse(raw).success) {
        setOverrideError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      toast.success(t.moderator.triageSheet.overrideSuccessToast);
      onClose();
      await onMutated();
    } catch {
      setOverrideError(t.moderator.triageSheet.actionErrorFallback);
    } finally {
      setOverrideBusy(false);
    }
  };

  const handleStageSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = statusNote.trim();
    const isPhotoBusy =
      photoUploadState === 'uploading' || photoUploadState === 'checking';
    if (
      anyActionBusy ||
      isPhotoBusy ||
      !nextStatus ||
      trimmed.length < MODERATION_NOTE_MIN_LENGTH
    ) {
      return;
    }

    setStageError(null);
    setStageBusy(true);

    try {
      const response = await fetch(
        `/api/moderator/issues/${encodeURIComponent(issue.id)}/action`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            action: 'transition',
            nextStatus,
            note: trimmed,
            expectedVersion: issue.version,
            closingPhotoKey:
              nextStatus === 'resolved' ? closingPhotoKey : null,
            closingPhotoInferenceId:
              nextStatus === 'resolved'
                ? (closingPhotoCheck?.inferenceId ?? null)
                : null,
          }),
        },
      );

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        setStageError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      const raw = (await response.json()) as unknown;
      if (!ModeratorActionResponseSchema.safeParse(raw).success) {
        setStageError(t.moderator.triageSheet.actionErrorFallback);
        return;
      }

      toast.success(t.moderator.triageSheet.stageSuccessToast);
      onClose();
      await onMutated();
    } catch {
      setStageError(t.moderator.triageSheet.actionErrorFallback);
    } finally {
      setStageBusy(false);
    }
  };

  const titleIsHi = issue.language === 'hi' || hasDevanagari(issue.title);
  const canSplit =
    issue.evidenceItems.length >= 2 && issue.workflowStatus !== 'merged';
  const isPhotoBusy =
    photoUploadState === 'uploading' || photoUploadState === 'checking';

  // D-11: NEVER disable stage/resolve submit because of a closing-photo warning flag or check error.
  const canSubmitStage =
    Boolean(nextStatus) &&
    statusNote.trim().length >= MODERATION_NOTE_MIN_LENGTH &&
    !anyActionBusy &&
    !isPhotoBusy;

  const canSubmitOverride =
    issue.workflowStatus !== 'merged' &&
    overrideNote.trim().length >= MODERATION_OVERRIDE_NOTE_MIN_LENGTH &&
    !anyActionBusy;

  const canSubmitReject =
    issue.workflowStatus !== 'merged' &&
    rejectReason.trim().length >= MODERATION_REASON_MIN_LENGTH &&
    !anyActionBusy;

  return (
    <div
      data-lenis-prevent
      className="flex-1 space-y-6 overflow-y-auto px-6 pb-8 pt-2"
    >
      {/* Issue Summary & Provenance */}
      <section className="space-y-4 rounded-2xl border border-border bg-background/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
              {issue.id}
            </span>
            <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
              {fillTemplate(t.moderator.counts.versionTemplate, {
                version: formatNumber(issue.version),
              })}
            </span>
          </div>
          <Link
            href={`/issues/${encodeURIComponent(issue.id)}`}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[14px] leading-[1.5] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span>{t.moderator.actions.openTimeline}</span>
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <h3
          lang={titleIsHi ? 'hi' : undefined}
          className={cn(
            'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
            titleIsHi || isHi ? 'leading-[1.5]' : 'leading-[1.3]',
          )}
        >
          {issue.title}
        </h3>

        <div className="flex flex-wrap gap-2">
          <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
            {t.categories[issue.category]}
          </span>
          <span
            className={cn(
              'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold tabular-nums',
              issue.severity >= 4
                ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                : 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
            )}
          >
            {fillTemplate(t.moderator.counts.severityTemplate, {
              severity: formatNumber(issue.severity),
            })}
          </span>
          <span
            className={cn(
              'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
              STATUS_BADGE_STYLES[issue.workflowStatus],
            )}
          >
            {t.moderator.statuses[issue.workflowStatus]}
          </span>
          <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
            {issue.open311Status === 'open'
              ? t.moderator.open311.open
              : t.moderator.open311.closed}
          </span>
          <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
            {issue.jurisdiction}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-card p-3 tabular-nums">
          <div className="min-w-0">
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.counts.evidenceLabel}
            </p>
            <p className="text-[16px] leading-[1.5] font-semibold text-foreground">
              {formatNumber(issue.evidenceCount)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.counts.confirmLabel}
            </p>
            <p className="text-[16px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              {formatNumber(issue.confirmCount)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.counts.uniqueReportersLabel}
            </p>
            <p className="text-[16px] leading-[1.5] font-semibold text-foreground">
              {formatNumber(issue.uniqueReporters)}
            </p>
          </div>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
            {t.moderator.triageSheet.provenanceHeading}
          </p>
          {issue.latestClassification ? (
            <AiProvenancePopover
              provenance={{
                modelId: issue.latestClassification.modelId,
                promptVersion: issue.latestClassification.promptVersion,
                mode: issue.latestClassification.mode,
                confidence: issue.latestClassification.confidence,
                factors: issue.latestClassification.factors,
              }}
              showHumanEdits={false}
              overrideInfo={{
                isHumanOverridden: issue.latestClassification.isHumanOverridden,
                overrideNote: issue.latestClassification.overrideNote,
              }}
            />
          ) : (
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.triageSheet.noProvenanceNote}
            </p>
          )}
        </div>
      </section>

      {/* Quick Verification Actions */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <p className="text-[16px] leading-[1.5] font-semibold text-foreground">
          {t.moderator.triageSheet.quickActionsHeading}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={anyActionBusy || issue.workflowStatus === 'merged'}
            onClick={() => void handleVerify()}
            className="min-h-12 flex-1 rounded-xl bg-primary px-4 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:flex-none"
          >
            {quickBusy === 'verify' ? (
              <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ShieldCheckIcon aria-hidden="true" className="size-4" />
            )}
            <span>
              {quickBusy === 'verify'
                ? t.moderator.actions.verifying
                : t.moderator.actions.verify}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={anyActionBusy || !canSplit}
            onClick={() => onOpenSplit(issue)}
            className="min-h-12 flex-1 rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:flex-none"
          >
            <SplitIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.actions.split}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={anyActionBusy || issue.workflowStatus === 'merged'}
            onClick={() => setRejectOpen((prev) => !prev)}
            className="min-h-12 flex-1 rounded-xl border-destructive/30 bg-[var(--status-error-bg)] px-4 text-[14px] leading-[1.5] font-semibold text-destructive hover:bg-destructive/10 sm:flex-none"
          >
            <XCircleIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.actions.reject}</span>
          </Button>
        </div>

        {!canSplit && issue.workflowStatus !== 'merged' ? (
          <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
            {t.moderator.triageSheet.splitHintDisabled}
          </p>
        ) : null}

        {rejectOpen ? (
          <form
            onSubmit={handleRejectSubmit}
            className="space-y-3 rounded-xl border border-destructive/25 bg-[var(--status-error-bg)]/60 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="triage-reject-reason"
                className="text-[14px] leading-[1.5] font-semibold text-destructive"
              >
                {t.moderator.triageSheet.rejectReasonLabel}
              </label>
              <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                {fillTemplate(t.moderator.mergeDialog.charCountTemplate, {
                  count: formatNumber(rejectReason.trim().length),
                  min: formatNumber(MODERATION_REASON_MIN_LENGTH),
                })}
              </span>
            </div>
            <Textarea
              id="triage-reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              maxLength={MODERATION_REASON_MAX_LENGTH}
              placeholder={t.moderator.triageSheet.rejectReasonPlaceholder}
              disabled={anyActionBusy}
              className="min-h-20 rounded-xl border-destructive/30 bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
            />
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.triageSheet.rejectReasonHint}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={anyActionBusy}
                onClick={() => setRejectOpen(false)}
                className="min-h-12 rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.moderator.actions.cancel}
              </Button>
              <Button
                type="submit"
                disabled={!canSubmitReject}
                className="min-h-12 rounded-xl bg-destructive px-4 text-[14px] leading-[1.5] font-semibold text-destructive-foreground hover:bg-destructive/90"
              >
                {quickBusy === 'reject' ? (
                  <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <XCircleIcon aria-hidden="true" className="size-4" />
                )}
                <span>
                  {quickBusy === 'reject'
                    ? t.moderator.actions.rejecting
                    : t.moderator.actions.reject}
                </span>
              </Button>
            </div>
          </form>
        ) : null}

        {quickError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive"
          >
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{quickError}</span>
          </div>
        ) : null}
      </section>

      {/* AI Category / Severity Override */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SlidersHorizontalIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-foreground"
            />
            <h4 className="text-[16px] leading-[1.5] font-semibold text-foreground">
              {t.moderator.triageSheet.overrideHeading}
            </h4>
          </div>
          <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
            {t.moderator.triageSheet.overrideAuditNote}
          </p>
        </div>

        <form onSubmit={handleOverrideSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="override-category-select"
                className="text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.moderator.triageSheet.overrideCategoryLabel}
              </label>
              <Select
                value={overrideCategory}
                onValueChange={(value) =>
                  setOverrideCategory(value as IssueCategory)
                }
                disabled={anyActionBusy || issue.workflowStatus === 'merged'}
              >
                <SelectTrigger
                  id="override-category-select"
                  className="h-auto min-h-12 w-full rounded-xl bg-background px-3 text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  {ALL_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t.categories[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="override-severity-select"
                className="text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.moderator.triageSheet.overrideSeverityLabel}
              </label>
              <Select
                value={overrideSeverity}
                onValueChange={setOverrideSeverity}
                disabled={anyActionBusy || issue.workflowStatus === 'merged'}
              >
                <SelectTrigger
                  id="override-severity-select"
                  className="h-auto min-h-12 w-full rounded-xl bg-background px-3 text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  {SEVERITY_OPTIONS.map((sev) => (
                    <SelectItem key={sev} value={String(sev)}>
                      {fillTemplate(t.moderator.counts.severityTemplate, {
                        severity: formatNumber(sev),
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="override-note-input"
                className="text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.moderator.triageSheet.overrideNoteLabel}
              </label>
              <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                {fillTemplate(t.moderator.mergeDialog.charCountTemplate, {
                  count: formatNumber(overrideNote.trim().length),
                  min: formatNumber(MODERATION_OVERRIDE_NOTE_MIN_LENGTH),
                })}
              </span>
            </div>
            <Textarea
              id="override-note-input"
              value={overrideNote}
              onChange={(event) => setOverrideNote(event.target.value)}
              maxLength={MODERATION_OVERRIDE_NOTE_MAX_LENGTH}
              disabled={anyActionBusy || issue.workflowStatus === 'merged'}
              placeholder={t.moderator.triageSheet.overrideNotePlaceholder}
              className="min-h-20 rounded-xl border-input bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
            />
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.triageSheet.overrideNoteHint}
            </p>
          </div>

          {overrideError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive"
            >
              <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{overrideError}</span>
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="outline"
              disabled={!canSubmitOverride}
              className="min-h-12 w-full rounded-xl border-border bg-card px-5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:w-auto"
            >
              {overrideBusy ? (
                <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              <span>
                {overrideBusy
                  ? t.moderator.actions.savingOverride
                  : t.moderator.actions.saveOverride}
              </span>
            </Button>
          </div>
        </form>
      </section>

      {/* Lifecycle Stage Advancement & Resolution (with auto closing-photo check) */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <h4 className="text-[16px] leading-[1.5] font-semibold text-foreground">
          {t.moderator.triageSheet.stageHeading}
        </h4>

        {allowedTransitions.length === 0 ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-[14px] leading-[1.5] font-normal text-muted-foreground">
            {t.moderator.triageSheet.noTransitionsAvailable}
          </p>
        ) : (
          <form onSubmit={handleStageSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="triage-next-status-select"
                className="text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.moderator.triageSheet.nextStatusLabel}
              </label>
              <Select
                value={nextStatus}
                onValueChange={(value) => {
                  const next = value as WorkflowStatus;
                  setNextStatus(next);
                  if (next !== 'resolved') {
                    clearClosingPhoto();
                  }
                }}
                disabled={anyActionBusy}
              >
                <SelectTrigger
                  id="triage-next-status-select"
                  className="h-auto min-h-12 w-full rounded-xl bg-background px-3 text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  {allowedTransitions.map((statusOption) => (
                    <SelectItem key={statusOption} value={statusOption}>
                      {t.moderator.statuses[statusOption]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="triage-status-note"
                  className="text-[14px] leading-[1.5] font-semibold text-foreground"
                >
                  {t.moderator.triageSheet.statusNoteLabel}
                </label>
                <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                  {fillTemplate(t.moderator.mergeDialog.charCountTemplate, {
                    count: formatNumber(statusNote.trim().length),
                    min: formatNumber(MODERATION_NOTE_MIN_LENGTH),
                  })}
                </span>
              </div>
              <Textarea
                id="triage-status-note"
                value={statusNote}
                onChange={(event) => setStatusNote(event.target.value)}
                maxLength={MODERATION_NOTE_MAX_LENGTH}
                disabled={anyActionBusy}
                placeholder={t.moderator.triageSheet.statusNotePlaceholder}
                className="min-h-24 rounded-xl border-input bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
              />
              <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                {t.moderator.triageSheet.statusNoteHint}
              </p>
            </div>

            {/* Optional Resolution Proof Photo (D-10, D-11) */}
            {nextStatus === 'resolved' ? (
              <div className="space-y-3 rounded-xl border border-border bg-background/70 p-4">
                <div className="space-y-1">
                  <label
                    htmlFor="closing-photo-input"
                    className="text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.moderator.closingPhoto.attachLabel}
                  </label>
                  <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                    {t.moderator.closingPhoto.attachHint}
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  id="closing-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleClosingPhotoChange}
                  disabled={anyActionBusy || isPhotoBusy}
                  className="sr-only"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={anyActionBusy || isPhotoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-12 rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
                  >
                    <CameraIcon aria-hidden="true" className="size-4" />
                    <span>{t.moderator.closingPhoto.attachLabel}</span>
                  </Button>

                  {photoPreviewUrl || closingPhotoKey ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={anyActionBusy || isPhotoBusy}
                      onClick={clearClosingPhoto}
                      className="min-h-12 rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
                    >
                      <Trash2Icon aria-hidden="true" className="size-4" />
                      <span>{t.moderator.closingPhoto.removePhoto}</span>
                    </Button>
                  ) : null}
                </div>

                {photoPreviewUrl ? (
                  <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
                    <Image
                      src={photoPreviewUrl}
                      alt={t.moderator.closingPhoto.attachLabel}
                      width={80}
                      height={80}
                      unoptimized
                      className="size-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      {photoSizeBytes !== null ? (
                        <p className="text-[14px] leading-[1.5] font-semibold tabular-nums text-foreground">
                          {fillTemplate(t.moderator.closingPhoto.readyTemplate, {
                            sizeKb: formatBytesKb(photoSizeBytes),
                          })}
                        </p>
                      ) : null}
                      {photoUploadState === 'uploading' ? (
                        <p className="flex items-center gap-2 text-[14px] leading-[1.5] font-normal text-muted-foreground">
                          <Loader2Icon
                            aria-hidden="true"
                            className="size-4 animate-spin"
                          />
                          <span>{t.moderator.closingPhoto.uploadingLabel}</span>
                        </p>
                      ) : null}
                      {photoUploadState === 'checking' ? (
                        <p className="flex items-center gap-2 text-[14px] leading-[1.5] font-normal text-muted-foreground">
                          <Loader2Icon
                            aria-hidden="true"
                            className="size-4 animate-spin"
                          />
                          <span>{t.moderator.closingPhoto.checkingLabel}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {photoError && photoUploadState === 'upload_error' ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive"
                  >
                    <AlertTriangleIcon
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span>{photoError}</span>
                  </div>
                ) : null}

                {photoError && photoUploadState === 'check_error' ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-[var(--civic-orange)]"
                  >
                    <AlertTriangleIcon
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span>{photoError}</span>
                  </div>
                ) : null}

                {closingPhotoCheck?.assessment === 'consistent' ? (
                  <div
                    data-testid="closing-photo-consistent-banner"
                    className="space-y-3 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] p-4"
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2Icon
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-[var(--mint-ink)]"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
                          {t.moderator.closingPhoto.consistentTitle}
                        </p>
                        <p className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                          {closingPhotoCheck.rationale ||
                            t.moderator.closingPhoto.consistentSubtitle}
                        </p>
                      </div>
                    </div>
                    <AiProvenancePopover
                      provenance={{
                        modelId: closingPhotoCheck.provenance.modelId,
                        promptVersion: closingPhotoCheck.provenance.promptVersion,
                        mode: closingPhotoCheck.provenance.mode,
                        confidence: closingPhotoCheck.provenance.confidence,
                        factors: closingPhotoCheck.provenance.factors,
                      }}
                      showHumanEdits={false}
                    />
                  </div>
                ) : null}

                {closingPhotoCheck?.assessment === 'warning' ? (
                  <div
                    role="status"
                    data-testid="closing-photo-warning-banner"
                    className="space-y-3 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] p-4"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangleIcon
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-[var(--civic-orange)]"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
                          {t.moderator.closingPhoto.warningTitle}
                        </p>
                        <p className="text-[14px] leading-[1.5] font-normal text-foreground">
                          {t.moderator.closingPhoto.warningSubtitle}
                        </p>
                      </div>
                    </div>

                    {closingPhotoCheck.flags.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {closingPhotoCheck.flags.map((flag) => (
                          <span
                            key={flag}
                            className="inline-flex min-h-6 items-center rounded-full border border-[var(--civic-orange-border)] bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]"
                          >
                            {t.moderator.closingPhoto.flags[flag]}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {closingPhotoCheck.rationale ? (
                      <p className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                        {closingPhotoCheck.rationale}
                      </p>
                    ) : null}

                    <AiProvenancePopover
                      provenance={{
                        modelId: closingPhotoCheck.provenance.modelId,
                        promptVersion: closingPhotoCheck.provenance.promptVersion,
                        mode: closingPhotoCheck.provenance.mode,
                        confidence: closingPhotoCheck.provenance.confidence,
                        factors: closingPhotoCheck.provenance.factors,
                      }}
                      showHumanEdits={false}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {stageError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive"
              >
                <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{stageError}</span>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={!canSubmitStage}
                data-testid="submit-stage-transition"
                className="min-h-12 w-full rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:w-auto"
              >
                {stageBusy ? (
                  <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
                ) : null}
                <span>
                  {stageBusy
                    ? t.moderator.actions.updatingStage
                    : t.moderator.actions.updateStage}
                </span>
              </Button>
            </div>
          </form>
        )}
      </section>

      {/* Linked Evidence Items Preview */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h4 className="text-[16px] leading-[1.5] font-semibold text-foreground">
          {t.moderator.triageSheet.evidencePreviewHeading} (
          <span className="tabular-nums">
            {formatNumber(issue.evidenceItems.length)}
          </span>
          )
        </h4>

        <div
          data-lenis-prevent
          className="max-h-56 space-y-2 overflow-y-auto pr-1"
        >
          {issue.evidenceItems.map((item) => {
            const textIsHi =
              item.language === 'hi' || hasDevanagari(item.originalText);
            const hasSafePublicPhoto = isSafePublicAssetPath(
              item.publicAssetPath,
            );

            return (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-border bg-background/60 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2 py-0.5 text-[14px] leading-[1.5] font-semibold uppercase text-[var(--status-neutral-ink)]">
                    {item.language}
                  </span>
                  <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2 py-0.5 text-[14px] leading-[1.5] font-semibold capitalize text-foreground">
                    {item.mediaType}
                  </span>
                  {item.hasPrivatePhoto && !hasSafePublicPhoto ? (
                    <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2 py-0.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {t.moderator.triageSheet.privatePhotoLabel}
                    </span>
                  ) : null}
                  <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                    {formatIstDateTime(item.createdAtIso)}
                  </span>
                </div>
                <p
                  lang={textIsHi ? 'hi' : undefined}
                  className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
                >
                  {item.originalText}
                </p>
                {hasSafePublicPhoto ? (
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    <Image
                      src={item.publicAssetPath!}
                      alt={item.originalText.slice(0, 80)}
                      width={480}
                      height={240}
                      unoptimized
                      className="h-28 w-full object-cover"
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function IssueTriageSheet({
  open,
  onOpenChange,
  issue,
  onMutated,
  onConflict,
  onOpenSplit,
}: IssueTriageSheetProps) {
  const { locale, t } = useI18n();
  useModalScrollLock(open);
  const [busy, setBusy] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    onOpenChange(nextOpen);
  };

  const isHi = locale === 'hi';

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        data-lenis-prevent
        className="flex h-full w-full flex-col gap-0 overflow-hidden border-l border-border bg-card p-0 text-foreground sm:max-w-xl"
      >
        <SheetHeader className="flex flex-row items-start justify-between gap-3 border-b border-border px-6 py-4 text-left">
          <div className="min-w-0 space-y-1">
            <SheetTitle
              lang={isHi ? 'hi' : undefined}
              className={cn(
                'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
                isHi ? 'leading-[1.5]' : 'leading-[1.3]',
              )}
            >
              {t.moderator.triageSheet.title}
            </SheetTitle>
            <SheetDescription className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {t.moderator.triageSheet.subtitle}
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label={t.moderator.actions.cancel}
              className="min-h-12 min-w-12 shrink-0 rounded-xl"
            >
              <XIcon aria-hidden="true" className="size-5" />
            </Button>
          </SheetClose>
        </SheetHeader>

        {open && issue ? (
          <IssueTriageForm
            key={`${issue.id}:${issue.version}`}
            issue={issue}
            onClose={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onMutated={onMutated}
            onConflict={onConflict}
            onOpenSplit={onOpenSplit}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
