'use client';

import { CameraIcon, CheckIcon, ShieldCheckIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';
import {
  StepAiReview,
  type EditableReportFields,
} from '@/components/report/StepAiReview';
import { StepCapture } from '@/components/report/StepCapture';
import { StepConfirmSubmit } from '@/components/report/StepConfirmSubmit';
import type { CompressedPhotoResult } from '@/components/report/media-utils';
import { useVoiceRecorder } from '@/components/report/useVoiceRecorder';
import type {
  CheckDuplicatesResponse,
  UnlinkReportResult,
} from '@/core/domain/duplicate-detection';
import {
  extensionForMime,
  inferWardAndJurisdiction,
  type AiExtraction,
  type AiProvenance,
  type EditableExtractionField,
  type JobStatus,
  type PresignUploadResponse,
  type ReportJobRecord,
  type SubmitReportResult,
  type TranscribeResult,
  type VoiceLanguageHint,
} from '@/core/domain/report-intake';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface ReportWizardClientProps {
  initialHideNamePublicly: boolean;
  userDisplayName: string;
  isDemoMode: boolean;
}

const DEFAULT_COORDS = {
  lat: 28.6328,
  lng: 77.2195,
} as const;

const POLL_INTERVAL_MS = 800;
const POLL_MAX_ATTEMPTS = 90;

function defaultFields(lat: number, lng: number): EditableReportFields {
  const hint = inferWardAndJurisdiction(lat, lng);
  return {
    normalizedTitleEn: '',
    normalizedSummaryEn: '',
    category: 'pothole',
    severity: 3,
    suggestedAgency: hint.jurisdiction,
    originalLanguage: 'en',
  };
}

function progressForState(
  step: 1 | 2 | 3,
  jobStatus: JobStatus,
  submitted: boolean,
): number {
  if (submitted) return 100;
  if (step === 3) return 90;
  switch (jobStatus) {
    case 'uploading':
      return 25;
    case 'transcribing':
      return 40;
    case 'transcript_ready':
      return 55;
    case 'analyzing':
      return 70;
    case 'ready':
      return step === 2 ? 78 : 55;
    default:
      return step === 1 ? 15 : step === 2 ? 60 : 90;
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function ReportWizardClient({
  initialHideNamePublicly,
  userDisplayName,
  isDemoMode,
}: ReportWizardClientProps) {
  const { locale, t } = useI18n();
  const voiceRecorder = useVoiceRecorder();
  const abortRef = useRef<AbortController | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [photo, setPhoto] = useState<CompressedPhotoResult | null>(null);
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [audioKey, setAudioKey] = useState<string | null>(null);
  const [descriptionText, setDescriptionText] = useState('');
  const [languageHint, setLanguageHint] = useState<VoiceLanguageHint>('auto');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_COORDS.lat,
    lng: DEFAULT_COORDS.lng,
  });

  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [transcribeResult, setTranscribeResult] =
    useState<TranscribeResult | null>(null);
  const [editedTranscript, setEditedTranscript] = useState('');
  const [extraction, setExtraction] = useState<AiExtraction | null>(null);
  const [provenance, setProvenance] = useState<AiProvenance | null>(null);
  const [fields, setFields] = useState<EditableReportFields>(() =>
    defaultFields(DEFAULT_COORDS.lat, DEFAULT_COORDS.lng),
  );
  const [humanEditedFields, setHumanEditedFields] = useState<
    EditableExtractionField[]
  >([]);

  const [hideNamePublicly, setHideNamePublicly] = useState(
    initialHideNamePublicly,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitReportResult | null>(
    null,
  );
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [duplicateCheckError, setDuplicateCheckError] = useState(false);
  const [duplicateResponse, setDuplicateResponse] =
    useState<CheckDuplicatesResponse | null>(null);
  const [selectedSeparate, setSelectedSeparate] = useState(false);
  const [isUndoingAutoLink, setIsUndoingAutoLink] = useState(false);
  const [undoSuccessMessage, setUndoSuccessMessage] = useState<string | null>(
    null,
  );

  // Invalidate cached audioKey/transcript whenever the recorded/uploaded blob changes.
  const prevAudioBlobRef = useRef<Blob | null>(null);
  useEffect(() => {
    if (prevAudioBlobRef.current !== voiceRecorder.audioBlob) {
      prevAudioBlobRef.current = voiceRecorder.audioBlob;
      setAudioKey(null);
      setTranscribeResult(null);
      setEditedTranscript('');
    }
  }, [voiceRecorder.audioBlob]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Fail-open inline duplicate check on Step 3 entry (D-07, W-04 short-input guard).
  useEffect(() => {
    const trimmedTitle = fields.normalizedTitleEn.trim();
    const trimmedSummary = fields.normalizedSummaryEn.trim();

    if (
      step !== 3 ||
      submitResult !== null ||
      trimmedTitle.length < 4 ||
      trimmedSummary.length < 10
    ) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    void (async () => {
      setIsCheckingDuplicates(true);
      setDuplicateCheckError(false);
      setDuplicateResponse(null);
      setSelectedSeparate(false);

      try {
        const res = await fetch('/api/reports/duplicates/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            normalizedTitleEn: trimmedTitle,
            normalizedSummaryEn: trimmedSummary,
            category: fields.category,
            lat: coords.lat,
            lng: coords.lng,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          if (active) {
            setDuplicateCheckError(true);
          }
          return;
        }

        const data = (await res.json()) as CheckDuplicatesResponse;
        if (active) {
          setDuplicateResponse(data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (active) {
          setDuplicateCheckError(true);
        }
      } finally {
        if (active) {
          setIsCheckingDuplicates(false);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    step,
    submitResult,
    fields.normalizedTitleEn,
    fields.normalizedSummaryEn,
    fields.category,
    coords.lat,
    coords.lng,
  ]);

  const handlePhotoChange = useCallback((nextPhoto: CompressedPhotoResult | null) => {
    setPhoto(nextPhoto);
    setPhotoKey(null);
    setErrorMessage(null);
  }, []);

  const handleFieldChange = useCallback(
    <K extends EditableExtractionField>(
      field: K,
      value: EditableReportFields[K],
    ) => {
      setFields((prev) => ({ ...prev, [field]: value }));
      setHumanEditedFields((prev) =>
        prev.includes(field) ? prev : [...prev, field],
      );
    },
    [],
  );

  const uploadMedia = useCallback(
    async (
      kind: 'photo' | 'audio',
      blob: Blob,
      fileName: string,
      contentType: string,
      signal: AbortSignal,
    ): Promise<string> => {
      const presignRes = await fetch('/api/reports/uploads/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          fileName,
          contentType,
          sizeBytes: blob.size,
        }),
        signal,
      });

      if (!presignRes.ok) {
        throw new Error('UPLOAD_PRESIGN_FAILED');
      }

      const presignData = (await presignRes.json()) as PresignUploadResponse;
      const putRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
        signal,
      });

      if (!putRes.ok) {
        throw new Error('UPLOAD_PUT_FAILED');
      }

      return presignData.storageKey;
    },
    [],
  );

  const pollJob = useCallback(
    async (
      targetJobId: string,
      stage: 'transcribe' | 'analyze',
      signal: AbortSignal,
    ): Promise<ReportJobRecord> => {
      for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt += 1) {
        const res = await fetch(`/api/reports/jobs/${encodeURIComponent(targetJobId)}`, {
          method: 'GET',
          cache: 'no-store',
          signal,
        });

        if (!res.ok) {
          throw new Error('JOB_POLL_FAILED');
        }

        const record = (await res.json()) as ReportJobRecord;
        setJobStatus(record.status);

        if (record.status === 'failed') {
          throw new Error(record.errorMessage || 'JOB_FAILED');
        }

        if (stage === 'transcribe' && record.status === 'transcript_ready') {
          return record;
        }

        if (stage === 'analyze' && record.status === 'ready') {
          return record;
        }

        await sleep(POLL_INTERVAL_MS, signal);
      }

      throw new Error('JOB_TIMEOUT');
    },
    [],
  );

  const runTranscribeFlow = useCallback(async () => {
    const audioBlob = voiceRecorder.audioBlob;
    if (!audioBlob) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMessage(null);
    setJobStatus('uploading');
    setStatusMessage(t.reportWizard.statusUploading);

    try {
      let currentAudioKey = audioKey;
      if (!currentAudioKey) {
        const mime = voiceRecorder.audioMimeType || audioBlob.type || 'audio/webm';
        const ext = extensionForMime(mime) ?? 'webm';
        const fileName =
          audioBlob instanceof File && audioBlob.name
            ? audioBlob.name
            : `voice-note.${ext}`;
        currentAudioKey = await uploadMedia(
          'audio',
          audioBlob,
          fileName,
          mime,
          controller.signal,
        );
        setAudioKey(currentAudioKey);
      }

      setJobStatus('transcribing');
      setStatusMessage(t.reportWizard.statusTranscribing);

      const startRes = await fetch('/api/reports/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioKey: currentAudioKey,
          languageHint,
        }),
        signal: controller.signal,
      });

      if (!startRes.ok) {
        throw new Error('TRANSCRIBE_START_FAILED');
      }

      const startJson = (await startRes.json()) as {
        jobId: string;
        status: JobStatus;
      };
      setJobId(startJson.jobId);

      const finishedJob = await pollJob(
        startJson.jobId,
        'transcribe',
        controller.signal,
      );

      if (finishedJob.transcribeResult) {
        setTranscribeResult(finishedJob.transcribeResult);
        setEditedTranscript(finishedJob.transcribeResult.transcript);
      }
      setStatusMessage(t.reportWizard.statusTranscriptReady);
      setStep(2);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setJobStatus('failed');
      setStatusMessage(null);
      setErrorMessage(t.reportWizard.statusFailed);
      toast.error(t.reportWizard.statusFailed);
    }
  }, [
    audioKey,
    languageHint,
    pollJob,
    t.reportWizard.statusFailed,
    t.reportWizard.statusTranscribing,
    t.reportWizard.statusTranscriptReady,
    t.reportWizard.statusUploading,
    uploadMedia,
    voiceRecorder.audioBlob,
    voiceRecorder.audioMimeType,
  ]);

  const runAnalyzeFlow = useCallback(
    async (overrideTranscript?: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setErrorMessage(null);
      setJobStatus('uploading');
      setStatusMessage(t.reportWizard.statusUploading);

      try {
        let currentPhotoKey = photoKey;
        if (photo && !currentPhotoKey) {
          currentPhotoKey = await uploadMedia(
            'photo',
            photo.file,
            photo.file.name,
            photo.contentType,
            controller.signal,
          );
          setPhotoKey(currentPhotoKey);
        }

        let currentAudioKey = audioKey;
        if (voiceRecorder.audioBlob && !currentAudioKey) {
          const mime =
            voiceRecorder.audioMimeType ||
            voiceRecorder.audioBlob.type ||
            'audio/webm';
          const ext = extensionForMime(mime) ?? 'webm';
          const fileName =
            voiceRecorder.audioBlob instanceof File && voiceRecorder.audioBlob.name
              ? voiceRecorder.audioBlob.name
              : `voice-note.${ext}`;
          currentAudioKey = await uploadMedia(
            'audio',
            voiceRecorder.audioBlob,
            fileName,
            mime,
            controller.signal,
          );
          setAudioKey(currentAudioKey);
        }

        const transcriptToSend = (
          overrideTranscript ?? editedTranscript
        ).trim();

        setJobStatus('analyzing');
        setStatusMessage(t.reportWizard.statusAnalyzing);

        const analyzeRes = await fetch('/api/reports/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(currentPhotoKey ? { photoKey: currentPhotoKey } : {}),
            ...(currentAudioKey ? { audioKey: currentAudioKey } : {}),
            ...(photo ? { photoFileName: photo.file.name } : {}),
            descriptionText,
            ...(transcriptToSend.length > 0
              ? { editedTranscript: transcriptToSend }
              : {}),
            languageHint,
            lat: coords.lat,
            lng: coords.lng,
          }),
          signal: controller.signal,
        });

        if (!analyzeRes.ok) {
          throw new Error('ANALYZE_START_FAILED');
        }

        const startJson = (await analyzeRes.json()) as {
          jobId: string;
          status: JobStatus;
        };
        setJobId(startJson.jobId);

        const finishedJob = await pollJob(
          startJson.jobId,
          'analyze',
          controller.signal,
        );

        if (finishedJob.extraction) {
          setExtraction(finishedJob.extraction);
          setFields({
            normalizedTitleEn: finishedJob.extraction.normalizedTitleEn,
            normalizedSummaryEn: finishedJob.extraction.normalizedSummaryEn,
            category: finishedJob.extraction.category,
            severity: finishedJob.extraction.severity,
            suggestedAgency: finishedJob.extraction.suggestedAgency,
            originalLanguage: finishedJob.extraction.originalLanguage,
          });
          setHumanEditedFields([]);
        }
        if (finishedJob.provenance) {
          setProvenance(finishedJob.provenance);
        }

        setStatusMessage(t.reportWizard.statusReady);
        setStep(2);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setJobStatus('failed');
        setStatusMessage(null);
        setErrorMessage(t.reportWizard.statusFailed);
        toast.error(t.reportWizard.statusFailed);
      }
    },
    [
      audioKey,
      coords.lat,
      coords.lng,
      descriptionText,
      editedTranscript,
      languageHint,
      photo,
      photoKey,
      pollJob,
      t.reportWizard.statusAnalyzing,
      t.reportWizard.statusFailed,
      t.reportWizard.statusReady,
      t.reportWizard.statusUploading,
      uploadMedia,
      voiceRecorder.audioBlob,
      voiceRecorder.audioMimeType,
    ],
  );

  const handleStep1PrimaryAction = useCallback(() => {
    const hasAudio = Boolean(voiceRecorder.audioBlob);
    const hasTranscript = transcribeResult !== null;
    if (hasAudio && !hasTranscript) {
      void runTranscribeFlow();
    } else {
      void runAnalyzeFlow();
    }
  }, [runAnalyzeFlow, runTranscribeFlow, transcribeResult, voiceRecorder.audioBlob]);

  const handleSubmitReport = useCallback(
    async (overrides?: {
      duplicateDecision?: 'auto_check' | 'attach_existing' | 'separate_new';
      targetCanonicalIssueId?: string;
    }) => {
      setErrorMessage(null);
      setIsSubmitting(true);

      try {
        const controller = new AbortController();
        abortRef.current = controller;

        let currentPhotoKey = photoKey;
        if (photo && !currentPhotoKey) {
          currentPhotoKey = await uploadMedia(
            'photo',
            photo.file,
            photo.file.name,
            photo.contentType,
            controller.signal,
          );
          setPhotoKey(currentPhotoKey);
        }

        let currentAudioKey = audioKey;
        if (voiceRecorder.audioBlob && !currentAudioKey) {
          const mime =
            voiceRecorder.audioMimeType ||
            voiceRecorder.audioBlob.type ||
            'audio/webm';
          const ext = extensionForMime(mime) ?? 'webm';
          const fileName =
            voiceRecorder.audioBlob instanceof File && voiceRecorder.audioBlob.name
              ? voiceRecorder.audioBlob.name
              : `voice-note.${ext}`;
          currentAudioKey = await uploadMedia(
            'audio',
            voiceRecorder.audioBlob,
            fileName,
            mime,
            controller.signal,
          );
          setAudioKey(currentAudioKey);
        }

        const duplicateDecision =
          overrides?.duplicateDecision ??
          (selectedSeparate ? 'separate_new' : 'auto_check');
        const targetCanonicalIssueId =
          duplicateDecision === 'attach_existing'
            ? overrides?.targetCanonicalIssueId
            : undefined;
        const rejectedCandidateIds =
          duplicateDecision === 'separate_new'
            ? (duplicateResponse?.candidates.map((c) => c.canonicalIssueId) ??
              [])
            : [];

        const trimmedTranscript = editedTranscript.trim();
        const res = await fetch('/api/reports/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            normalizedTitleEn: fields.normalizedTitleEn.trim(),
            normalizedSummaryEn: fields.normalizedSummaryEn.trim(),
            category: fields.category,
            severity: fields.severity,
            suggestedAgency: fields.suggestedAgency,
            originalLanguage: fields.originalLanguage,
            originalText: descriptionText.trim(),
            ...(trimmedTranscript.length > 0
              ? { editedTranscript: trimmedTranscript }
              : {}),
            lat: coords.lat,
            lng: coords.lng,
            ...(currentPhotoKey ? { photoKey: currentPhotoKey } : {}),
            ...(currentAudioKey ? { audioKey: currentAudioKey } : {}),
            ...(jobId ? { jobId } : {}),
            hideNamePublicly,
            ...(extraction ? { extraction } : {}),
            ...(provenance
              ? {
                  provenance: {
                    ...provenance,
                    humanEditedFields,
                  },
                }
              : {}),
            humanEditedFields,
            duplicateDecision,
            ...(targetCanonicalIssueId ? { targetCanonicalIssueId } : {}),
            ...(rejectedCandidateIds.length > 0
              ? { rejectedCandidateIds }
              : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error('SUBMIT_FAILED');
        }

        const result = (await res.json()) as SubmitReportResult;
        setSubmitResult(result);
        setUndoSuccessMessage(null);
        setJobStatus('ready');
        toast.success(
          result.wasAutoLinked
            ? t.reportWizard.dupAutoLinkedSuccessHeading
            : result.attachedToExisting
              ? t.reportWizard.dupAttachedSuccessHeading
              : t.reportWizard.successHeading,
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMessage(t.reportWizard.statusFailed);
        toast.error(t.reportWizard.statusFailed);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      audioKey,
      coords.lat,
      coords.lng,
      descriptionText,
      duplicateResponse,
      editedTranscript,
      extraction,
      fields,
      hideNamePublicly,
      humanEditedFields,
      jobId,
      photo,
      photoKey,
      provenance,
      selectedSeparate,
      t.reportWizard.dupAttachedSuccessHeading,
      t.reportWizard.dupAutoLinkedSuccessHeading,
      t.reportWizard.statusFailed,
      t.reportWizard.successHeading,
      uploadMedia,
      voiceRecorder.audioBlob,
      voiceRecorder.audioMimeType,
    ],
  );

  const handleUndoAutoLink = useCallback(async () => {
    if (!submitResult) return;

    setErrorMessage(null);
    setIsUndoingAutoLink(true);
    try {
      const res = await fetch(
        `/api/reports/${encodeURIComponent(submitResult.reportId)}/unlink`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(submitResult.canonicalVersion
              ? { expectedVersion: submitResult.canonicalVersion }
              : {}),
          }),
        },
      );

      if (!res.ok) {
        throw new Error('UNLINK_FAILED');
      }

      const result = (await res.json()) as UnlinkReportResult;
      setSubmitResult((prev) =>
        prev
          ? {
              ...prev,
              canonicalIssueId: result.newCanonicalIssueId,
              canonicalPublicKey: result.newCanonicalPublicKey,
              wasAutoLinked: false,
              attachedToExisting: false,
              linkedCanonicalIssueId: null,
              linkedCanonicalPublicKey: null,
              canonicalVersion: 1,
            }
          : prev,
      );
      setUndoSuccessMessage(t.reportWizard.dupUndoSuccess);
      toast.success(t.reportWizard.dupUndoSuccess);
    } catch {
      setErrorMessage(t.reportWizard.statusFailed);
      toast.error(t.reportWizard.statusFailed);
    } finally {
      setIsUndoingAutoLink(false);
    }
  }, [submitResult, t.reportWizard.dupUndoSuccess, t.reportWizard.statusFailed]);

  const handleResetWizard = useCallback(() => {
    abortRef.current?.abort();
    voiceRecorder.clearRecording();
    setStep(1);
    setPhoto(null);
    setPhotoKey(null);
    setAudioKey(null);
    setDescriptionText('');
    setLanguageHint('auto');
    setCoords({ lat: DEFAULT_COORDS.lat, lng: DEFAULT_COORDS.lng });
    setJobId(null);
    setJobStatus('idle');
    setStatusMessage(null);
    setErrorMessage(null);
    setTranscribeResult(null);
    setEditedTranscript('');
    setExtraction(null);
    setProvenance(null);
    setFields(defaultFields(DEFAULT_COORDS.lat, DEFAULT_COORDS.lng));
    setHumanEditedFields([]);
    setHideNamePublicly(initialHideNamePublicly);
    setSubmitResult(null);
    setIsCheckingDuplicates(false);
    setDuplicateCheckError(false);
    setDuplicateResponse(null);
    setSelectedSeparate(false);
    setIsUndoingAutoLink(false);
    setUndoSuccessMessage(null);
  }, [initialHideNamePublicly, voiceRecorder]);

  const isBusy =
    jobStatus === 'uploading' ||
    jobStatus === 'transcribing' ||
    jobStatus === 'analyzing';

  const progressValue = progressForState(step, jobStatus, Boolean(submitResult));

  const stepItems: ReadonlyArray<{ num: 1 | 2 | 3; label: string }> = [
    { num: 1, label: t.reportWizard.step1Title },
    { num: 2, label: t.reportWizard.step2Title },
    { num: 3, label: t.reportWizard.step3Title },
  ];

  const hasCapturedEvidence =
    Boolean(photo) ||
    descriptionText.trim().length > 0 ||
    Boolean(voiceRecorder.audioBlob);

  const railChecklist: ReadonlyArray<{
    key: string;
    label: string;
    done: boolean;
    active: boolean;
  }> = [
    {
      key: 'capture',
      label: t.reportWizard.railChecklist1,
      done: hasCapturedEvidence || step > 1 || Boolean(submitResult),
      active: step === 1 && !submitResult,
    },
    {
      key: 'review',
      label: t.reportWizard.railChecklist2,
      done: extraction !== null || step > 2 || Boolean(submitResult),
      active: step === 2 && !submitResult,
    },
    {
      key: 'submit',
      label: t.reportWizard.railChecklist3,
      done: Boolean(submitResult),
      active: step === 3 && !submitResult,
    },
  ];

  const isHi = locale === 'hi';

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] lg:flex">
      {/* Left: Mint Editorial Guidance Rail */}
      <aside
        data-testid="report-guidance-rail"
        className="relative flex flex-col justify-between gap-6 border-b border-[var(--mint-border)] bg-gradient-to-b from-[var(--mint)] via-[var(--mint)]/75 to-card p-6 lg:w-[320px] lg:shrink-0 lg:border-r lg:border-b-0 lg:p-7 xl:w-[348px]"
      >
        <div className="space-y-5">
          {/* Calm editorial emblem card */}
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl border border-[var(--mint-border)] bg-card/90 text-foreground shadow-[var(--shadow-card)]">
              <CameraIcon aria-hidden="true" className="size-6 text-primary" />
            </span>
            {isDemoMode && (
              <span className="inline-flex min-h-7 shrink-0 items-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-0.5 text-[14px] leading-[1.4] font-semibold text-[var(--civic-orange)]">
                {t.footer.localDemoMode}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <p
              lang={isHi ? 'hi' : undefined}
              className="text-[14px] leading-[1.4] font-semibold text-[var(--mint-ink)]"
            >
              {t.reportWizard.pageTitle}
            </p>
            <h2
              lang={isHi ? 'hi' : undefined}
              className={cn(
                'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
                isHi ? 'leading-[1.5]' : 'leading-[1.25]',
              )}
            >
              {t.reportWizard.railHeading}
            </h2>
            <p className="text-[14px] leading-[1.55] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.pageSubtitle}
            </p>
          </div>

          {/* Live synced 3-step checklist */}
          <ul className="space-y-3" aria-label={t.reportWizard.railHeading}>
            {railChecklist.map((item) => (
              <li key={item.key} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                    item.done
                      ? 'border-[var(--mint-ink)] bg-[var(--mint-ink)] text-card'
                      : item.active
                        ? 'border-foreground bg-foreground text-card'
                        : 'border-border bg-card text-muted-foreground',
                  )}
                >
                  {item.done ? (
                    <CheckIcon className="size-3" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-current" />
                  )}
                </span>
                <span
                  lang={isHi ? 'hi' : undefined}
                  className={cn(
                    'text-[14px] leading-[1.45] break-words [overflow-wrap:anywhere]',
                    item.done || item.active
                      ? 'font-semibold text-foreground'
                      : 'font-normal text-muted-foreground',
                  )}
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-[var(--mint-border)]/80 bg-card/80 px-3.5 py-2.5 text-[14px] leading-[1.45] text-muted-foreground">
          <ShieldCheckIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-[var(--mint-ink)]"
          />
          <p lang={isHi ? 'hi' : undefined}>{t.reportWizard.railPrivacyNote}</p>
        </div>
      </aside>

      {/* Right: Spacious Assistant Workspace + Connected Horizontal Stepper */}
      <div className="min-w-0 flex-1 space-y-6 p-5 sm:p-6 md:p-7">
        <div className="space-y-4">
          <ol
            aria-label={t.reportWizard.stepOfTemplate
              .replace('{current}', String(step))
              .replace('{total}', '3')}
            className="flex items-center justify-between gap-2"
          >
            {stepItems.map((item, idx) => {
              const isCurrent = step === item.num && !submitResult;
              const isDone = step > item.num || Boolean(submitResult);
              const isLast = idx === stepItems.length - 1;
              return (
                <li
                  key={item.num}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(
                    'flex min-w-0 items-center gap-2',
                    !isLast && 'flex-1',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full border text-[14px] leading-[1] font-semibold tabular-nums transition-colors',
                        isDone
                          ? 'border-[var(--mint-ink)] bg-[var(--mint-ink)] text-card'
                          : isCurrent
                            ? 'border-foreground bg-foreground text-card shadow-[var(--shadow-card)]'
                            : 'border-border bg-muted/40 text-muted-foreground',
                      )}
                    >
                      {isDone ? (
                        <CheckIcon aria-hidden="true" className="size-4" />
                      ) : (
                        item.num
                      )}
                    </span>
                    <span
                      className={cn(
                        'hidden min-w-0 truncate text-[14px] leading-[1.4] sm:inline',
                        isCurrent || isDone
                          ? 'font-semibold text-foreground'
                          : 'font-normal text-muted-foreground',
                      )}
                      lang={isHi ? 'hi' : undefined}
                    >
                      {item.label}
                    </span>
                  </div>
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mx-1 h-0.5 flex-1 rounded-full transition-colors',
                        step > item.num || Boolean(submitResult)
                          ? 'bg-[var(--mint-ink)]'
                          : 'bg-border',
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>

          <Progress
            value={progressValue}
            aria-label={t.reportWizard.stepOfTemplate
              .replace('{current}', String(step))
              .replace('{total}', '3')}
            className="h-1.5 w-full"
          />
        </div>

      {step === 1 && (
        <StepCapture
          photo={photo}
          onPhotoChange={handlePhotoChange}
          descriptionText={descriptionText}
          onDescriptionChange={setDescriptionText}
          languageHint={languageHint}
          onLanguageHintChange={setLanguageHint}
          voiceRecorder={voiceRecorder}
          hasTranscript={transcribeResult !== null}
          lat={coords.lat}
          lng={coords.lng}
          onLocationChange={setCoords}
          isBusy={isBusy}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          onRunPrimaryAction={handleStep1PrimaryAction}
          onSkipToManualReview={() => {
            setErrorMessage(null);
            setStep(2);
          }}
        />
      )}

      {step === 2 && (
        <StepAiReview
          hasVoiceAudio={Boolean(voiceRecorder.audioBlob)}
          transcribeResult={transcribeResult}
          editedTranscript={editedTranscript}
          onEditedTranscriptChange={setEditedTranscript}
          extraction={extraction}
          provenance={provenance}
          fields={fields}
          onFieldChange={handleFieldChange}
          humanEditedFields={humanEditedFields}
          isBusy={isBusy}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          onAnalyzeWithTranscript={() => void runAnalyzeFlow(editedTranscript)}
          onBack={() => {
            setErrorMessage(null);
            setStep(1);
          }}
          onNext={() => {
            setErrorMessage(null);
            setStep(3);
          }}
        />
      )}

      {step === 3 && (
        <StepConfirmSubmit
          fields={fields}
          photo={photo}
          hasAudio={Boolean(voiceRecorder.audioBlob)}
          audioDurationMs={voiceRecorder.durationMs}
          lat={coords.lat}
          lng={coords.lng}
          hideNamePublicly={hideNamePublicly}
          onHideNamePubliclyChange={setHideNamePublicly}
          userDisplayName={userDisplayName}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          submitResult={submitResult}
          isCheckingDuplicates={isCheckingDuplicates}
          duplicateCheckError={duplicateCheckError}
          duplicateResponse={duplicateResponse}
          selectedSeparate={selectedSeparate}
          isUndoingAutoLink={isUndoingAutoLink}
          undoSuccessMessage={undoSuccessMessage}
          onConfirmAttach={(canonicalIssueId) => {
            void handleSubmitReport({
              duplicateDecision: 'attach_existing',
              targetCanonicalIssueId: canonicalIssueId,
            });
          }}
          onSelectSeparate={() => setSelectedSeparate(true)}
          onUndoAutoLink={() => void handleUndoAutoLink()}
          onBack={() => {
            setErrorMessage(null);
            setIsCheckingDuplicates(false);
            setDuplicateCheckError(false);
            setDuplicateResponse(null);
            setSelectedSeparate(false);
            setStep(2);
          }}
          onSubmit={() => void handleSubmitReport()}
          onReset={handleResetWizard}
        />
      )}
      </div>
    </div>
  );
}
