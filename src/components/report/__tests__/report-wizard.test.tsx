import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ReportLocationPicker } from '@/components/report/ReportLocationPicker';
import { ReportWizardClient } from '@/components/report/ReportWizardClient';
import type {
  CheckDuplicatesResponse,
  DuplicateCandidatePreview,
  UnlinkReportResult,
} from '@/core/domain/duplicate-detection';
import type {
  AiExtraction,
  AiProvenance,
  ReportJobRecord,
  SubmitReportResult,
} from '@/core/domain/report-intake';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockDynamicLocationPicker({
      lat,
      lng,
    }: {
      lat: number;
      lng: number;
      onChange: (coords: { lat: number; lng: number }) => void;
    }) {
      return (
        <div data-testid="mock-location-picker">
          <span>
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        </div>
      );
    },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const SAMPLE_EXTRACTION: AiExtraction = {
  normalizedTitleEn: 'Deep pothole near Rajiv Chowk Gate 4',
  normalizedSummaryEn:
    'A deep road pothole near Rajiv Chowk Metro Gate 4 is slowing traffic and posing a hazard.',
  category: 'pothole',
  severity: 4,
  suggestedAgency: 'NDMC',
  originalLanguage: 'hinglish',
  subcategory: 'arterial_road_damage',
  urgencyRationale: 'High pedestrian and metro commuter volume increases injury risk.',
  landmarkHints: ['Rajiv Chowk Gate 4', 'Inner Circle'],
  actionability: 'actionable',
  visionTextConsistency: 'mismatch',
  visionTextConsistencyHint:
    'Attached photo resembles garbage accumulation while text describes a pothole.',
  confidence: 0.87,
  factors: ['Matched Hindi/Hinglish pothole keywords', 'Located inside NDMC Central Zone'],
};

const SAMPLE_PROVENANCE: AiProvenance = {
  modelId: 'local-seeded-classifier-v1',
  promptVersion: 'v1.0.0',
  mode: 'demo_fallback',
  confidence: 0.87,
  factors: SAMPLE_EXTRACTION.factors,
  humanEditedFields: [],
};

const SAMPLE_SUBMIT_RESULT: SubmitReportResult = {
  reportId: 'rep-test-001',
  canonicalIssueId: 'iss-test-001',
  canonicalPublicKey: 'CL-2026-0042',
  evidenceItemId: 'ev-test-001',
  aiInferenceId: 'ai-test-001',
  normalizedTitleEn: 'Edited pothole title near Gate 4',
  normalizedSummaryEn: SAMPLE_EXTRACTION.normalizedSummaryEn,
  category: 'pothole',
  severity: 4,
  jurisdiction: 'NDMC',
  wardZone: 'NDMC Central Zone',
  lat: 28.6328,
  lng: 77.2195,
  status: 'reported',
  createdAtIso: '2026-12-25T07:00:00.000Z',
};

const EMPTY_DUPLICATES_RESPONSE: CheckDuplicatesResponse = {
  routingBand: 'new_issue',
  candidates: [],
  embeddingModel: 'local-seeded-v1',
  mode: 'demo_fallback',
  vectorCheckAvailable: true,
  borderlineCount: 0,
  scorerVersion: 'hybrid-v1.0.0',
};

const SAMPLE_DUPLICATE_CANDIDATE: DuplicateCandidatePreview = {
  canonicalIssueId: '11111111-1111-4111-8111-111111111111',
  publicKey: 'CL-2026-0001',
  title: 'राजीव चौक गेट 4 के पास गहरा गड्ढा',
  category: 'pothole',
  workflowStatus: 'reported',
  open311Status: 'open',
  severity: 4,
  wardZone: 'NDMC Central Zone',
  areaLabel: 'Connaught Place',
  jurisdiction: 'NDMC',
  evidenceCount: 3,
  confirmCount: 8,
  previewAssetPath: '/seed-evidence/pothole-rajiv-chowk.svg',
  geoDistanceMeters: 38,
  vectorSimilarity: 0.82,
  combinedScore: 0.82,
  categoryMatch: true,
  confidenceTier: 'confirm_prompt',
  embeddingModel: 'local-seeded-v1',
  vectorExcluded: false,
  downgradedFromAutoLink: false,
  factors: ['same_category', '38 m', '82% text match'],
  updatedAtIso: '2026-12-25T06:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ReportWizardClient and ReportLocationPicker', () => {
  beforeAll(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis.URL, 'createObjectURL').mockReturnValue('blob:mock-preview');
    vi.spyOn(globalThis.URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
  });

  it('defaults voice language selector to Auto with Hindi and English pills (>= 48px)', () => {
    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    const autoBtn = screen.getByRole('button', { name: 'Auto (hi-IN + en-IN)' });
    const hindiBtn = screen.getByRole('button', { name: 'Hindi (hi-IN)' });
    const englishBtn = screen.getByRole('button', { name: 'English (en-IN)' });

    expect(autoBtn).toHaveAttribute('aria-pressed', 'true');
    expect(hindiBtn).toHaveAttribute('aria-pressed', 'false');
    expect(englishBtn).toHaveAttribute('aria-pressed', 'false');
    expect(autoBtn.className).toContain('min-h-12');
    expect(hindiBtn.className).toContain('min-h-12');
    expect(englishBtn.className).toContain('min-h-12');

    fireEvent.click(hindiBtn);
    expect(hindiBtn).toHaveAttribute('aria-pressed', 'true');
    expect(autoBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('renders Hindi copy cleanly when locale is hi', () => {
    render(
      <I18nProvider initialLocale="hi">
        <ReportWizardClient
          initialHideNamePublicly={true}
          userDisplayName="आरव मेहता"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('AI रिपोर्टिंग सहायक')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ऑटो (hi-IN + en-IN)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'हिंदी (hi-IN)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'अंग्रेज़ी (en-IN)' })).toBeInTheDocument();
  });

  it('runs transcript gate, mismatch banner, read-only insights, Why? popover, and privacy-seeded submit flow', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/reports/uploads/presign') {
        return jsonResponse({
          uploadUrl: '/api/reports/uploads/local/audio/uploads/u1/v1.webm',
          storageKey: 'audio/uploads/u1/v1.webm',
          contentType: 'audio/webm',
          mode: 'local',
          expiresIn: 300,
        });
      }
      if (url.startsWith('/api/reports/uploads/local/')) {
        return new Response(null, { status: 204 });
      }
      if (url === '/api/reports/transcribe') {
        return jsonResponse(
          { jobId: 'job-transcribe-1', status: 'transcript_ready', mode: 'demo_fallback' },
          202,
        );
      }
      if (url === '/api/reports/jobs/job-transcribe-1') {
        const record: ReportJobRecord = {
          jobId: 'job-transcribe-1',
          ownerUserId: 'u1',
          stage: 'transcribe',
          status: 'transcript_ready',
          audioKey: 'audio/uploads/u1/v1.webm',
          transcribeResult: {
            transcript: 'Rajev Chawk Gate 4 ke paas bada gaddha hai',
            detectedLanguage: 'hi-IN / en-IN',
            confidence: 0.91,
            mode: 'demo_fallback',
            modelId: 'local-mock-transcribe-v1',
          },
          createdAtIso: '2026-12-25T07:00:00.000Z',
          updatedAtIso: '2026-12-25T07:00:01.000Z',
        };
        return jsonResponse(record);
      }
      if (url === '/api/reports/analyze') {
        return jsonResponse(
          { jobId: 'job-analyze-1', status: 'ready', mode: 'demo_fallback' },
          202,
        );
      }
      if (url === '/api/reports/jobs/job-analyze-1') {
        const record: ReportJobRecord = {
          jobId: 'job-analyze-1',
          ownerUserId: 'u1',
          stage: 'analyze',
          status: 'ready',
          extraction: SAMPLE_EXTRACTION,
          provenance: SAMPLE_PROVENANCE,
          createdAtIso: '2026-12-25T07:00:02.000Z',
          updatedAtIso: '2026-12-25T07:00:03.000Z',
        };
        return jsonResponse(record);
      }
      if (url === '/api/reports/duplicates/check') {
        return jsonResponse(EMPTY_DUPLICATES_RESPONSE, 200);
      }
      if (url === '/api/reports/submit') {
        return jsonResponse(SAMPLE_SUBMIT_RESULT, 201);
      }
      throw new Error(`Unexpected fetch: ${url} ${init?.method ?? 'GET'}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={true}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    // Attach audio file fallback on Step 1
    const audioInput = screen.getByLabelText('Upload Audio File');
    const audioFile = new File([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01])], 'note.webm', {
      type: 'audio/webm',
    });
    fireEvent.change(audioInput, { target: { files: [audioFile] } });

    // Primary button switches to Transcribe Voice First
    const transcribeBtn = screen.getByRole('button', {
      name: 'Transcribe Voice First',
    });
    fireEvent.click(transcribeBtn);

    // Wait for editable transcript gate on Step 2
    const transcriptBox = await screen.findByLabelText('Review Voice Transcript');
    expect(transcriptBox).toHaveValue('Rajev Chawk Gate 4 ke paas bada gaddha hai');

    // Resident fixes misheard Delhi NCR street name before calling Analyze with AI
    const correctedTranscript = 'Rajiv Chowk Gate 4 ke paas bada gaddha hai';
    fireEvent.change(transcriptBox, { target: { value: correctedTranscript } });

    fireEvent.click(screen.getByRole('button', { name: 'Analyze with AI' }));

    // Amber mismatch banner renders non-blockingly
    expect(
      await screen.findByText('Photo and text may describe different issues'),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(SAMPLE_EXTRACTION.visionTextConsistencyHint).length,
    ).toBeGreaterThanOrEqual(2);

    // Advisory insights render as plain read-only text (no input/textarea bound to urgencyRationale)
    expect(
      screen.getByText(SAMPLE_EXTRACTION.urgencyRationale),
    ).toBeInTheDocument();
    expect(
      screen.queryByDisplayValue(SAMPLE_EXTRACTION.urgencyRationale),
    ).not.toBeInTheDocument();

    // Confirm POST /api/reports/analyze received editedTranscript
    const analyzeCall = fetchMock.mock.calls.find(
      (call) => call[0] === '/api/reports/analyze',
    );
    expect(analyzeCall).toBeDefined();
    const analyzeBody = JSON.parse(String(analyzeCall?.[1]?.body)) as {
      editedTranscript?: string;
    };
    expect(analyzeBody.editedTranscript).toBe(correctedTranscript);

    // Edit normalizedTitleEn and inspect Why? provenance popover
    const titleInput = screen.getByLabelText('Normalized Title (English)');
    fireEvent.change(titleInput, {
      target: { value: 'Edited pothole title near Gate 4' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Why?' }));
    expect(await screen.findByText('local-seeded-classifier-v1')).toBeInTheDocument();
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
    expect(screen.getAllByText(/Demo Fallback/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/87% confidence/)).toBeInTheDocument();
    expect(
      screen.getByText('Normalized Title (English)', { selector: '[data-slot="badge"]' }),
    ).toBeInTheDocument();

    // Advance to Step 3 and verify privacy toggle seeded true + >= 48px wrapper
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const privacySwitch = await screen.findByRole('switch', {
      name: /Hide Name Publicly/i,
    });
    expect(privacySwitch).toHaveAttribute('data-state', 'checked');
    expect(privacySwitch.closest('label')?.className).toContain('min-h-12');
    expect(screen.getByText('Verified Resident')).toBeInTheDocument();

    // Toggle off per report
    fireEvent.click(privacySwitch);
    expect(privacySwitch).toHaveAttribute('data-state', 'unchecked');
    expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();

    // Submit report and confirm canonical links
    fireEvent.click(screen.getByRole('button', { name: 'Submit Civic Report' }));
    expect(
      await screen.findByText('Report submitted successfully'),
    ).toBeInTheDocument();

    const submitCall = fetchMock.mock.calls.find(
      (call) => call[0] === '/api/reports/submit',
    );
    const submitBody = JSON.parse(String(submitCall?.[1]?.body)) as {
      hideNamePublicly: boolean;
      humanEditedFields: string[];
    };
    expect(submitBody.hideNamePublicly).toBe(false);
    expect(submitBody.humanEditedFields).toContain('normalizedTitleEn');

    expect(
      screen.getByRole('link', { name: 'View Issue Timeline' }),
    ).toHaveAttribute('href', '/issues/CL-2026-0042');
    expect(
      screen.getByRole('link', { name: 'Go to Dashboard' }),
    ).toHaveAttribute('href', '/dashboard');
  });

  it('renders confirm_prompt candidate card with Hindi lang="hi", min-h-12 CTAs, and attaches evidence on confirm', async () => {
    const confirmResponse: CheckDuplicatesResponse = {
      routingBand: 'confirm_prompt',
      candidates: [SAMPLE_DUPLICATE_CANDIDATE],
      embeddingModel: 'local-seeded-v1',
      mode: 'demo_fallback',
      vectorCheckAvailable: true,
      borderlineCount: 0,
      scorerVersion: 'hybrid-v1.0.0',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      void _init;
      const url = String(input);
      if (url === '/api/reports/duplicates/check') {
        return jsonResponse(confirmResponse, 200);
      }
      if (url === '/api/reports/submit') {
        const attached: SubmitReportResult = {
          ...SAMPLE_SUBMIT_RESULT,
          canonicalIssueId: SAMPLE_DUPLICATE_CANDIDATE.canonicalIssueId,
          canonicalPublicKey: SAMPLE_DUPLICATE_CANDIDATE.publicKey,
          attachedToExisting: true,
          wasAutoLinked: false,
          linkedCanonicalIssueId: SAMPLE_DUPLICATE_CANDIDATE.canonicalIssueId,
          linkedCanonicalPublicKey: SAMPLE_DUPLICATE_CANDIDATE.publicKey,
          didAddConfirmation: true,
        };
        return jsonResponse(attached, 201);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    // Move to Step 2 manually and enter valid title/summary
    fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
    fireEvent.change(await screen.findByLabelText('Normalized Title (English)'), {
      target: { value: 'Deep pothole near Rajiv Chowk Gate 4' },
    });
    fireEvent.change(
      screen.getByLabelText('Normalized Summary (English)'),
      {
        target: {
          value: 'Deep pothole outside Rajiv Chowk Metro Gate 4 causing delays.',
        },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Confirm candidate details render safely with lang="hi" and Western numerals
    const candidateHeading = await screen.findByText(
      SAMPLE_DUPLICATE_CANDIDATE.title,
    );
    expect(candidateHeading).toHaveAttribute('lang', 'hi');
    expect(candidateHeading.className).toContain('leading-[1.5]');
    expect(screen.getAllByText(/38 m away/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/82% match/)).toBeInTheDocument();
    expect(screen.getByText('Same category')).toBeInTheDocument();
    expect(screen.getByText('82% text match')).toBeInTheDocument();

    const attachBtn = screen.getByRole('button', {
      name: '+1 Confirm & Attach My Evidence',
    });
    const separateBtn = screen.getByRole('button', {
      name: 'Submit as Separate Issue',
    });
    expect(attachBtn.className).toContain('min-h-12');
    expect(separateBtn.className).toContain('min-h-12');

    fireEvent.click(attachBtn);

    expect(
      await screen.findByText('Confirmed & evidence attached'),
    ).toBeInTheDocument();

    const submitCall = fetchMock.mock.calls.find(
      (call) => call[0] === '/api/reports/submit',
    );
    const submitBody = JSON.parse(String(submitCall?.[1]?.body)) as {
      duplicateDecision: string;
      targetCanonicalIssueId?: string;
    };
    expect(submitBody.duplicateDecision).toBe('attach_existing');
    expect(submitBody.targetCanonicalIssueId).toBe(
      SAMPLE_DUPLICATE_CANDIDATE.canonicalIssueId,
    );
    expect(
      screen.getByRole('link', { name: 'View Issue Timeline' }),
    ).toHaveAttribute('href', `/issues/${SAMPLE_DUPLICATE_CANDIDATE.publicKey}`);
  });

  it('sends separate_new with rejectedCandidateIds when resident chooses Submit as Separate Issue', async () => {
    const confirmResponse: CheckDuplicatesResponse = {
      routingBand: 'confirm_prompt',
      candidates: [SAMPLE_DUPLICATE_CANDIDATE],
      embeddingModel: 'local-seeded-v1',
      mode: 'demo_fallback',
      vectorCheckAvailable: true,
      borderlineCount: 0,
      scorerVersion: 'hybrid-v1.0.0',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      void _init;
      const url = String(input);
      if (url === '/api/reports/duplicates/check') {
        return jsonResponse(confirmResponse, 200);
      }
      if (url === '/api/reports/submit') {
        return jsonResponse(SAMPLE_SUBMIT_RESULT, 201);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
    fireEvent.change(await screen.findByLabelText('Normalized Title (English)'), {
      target: { value: 'Separate pothole across Inner Circle' },
    });
    fireEvent.change(screen.getByLabelText('Normalized Summary (English)'), {
      target: {
        value: 'A different pothole across the inner circle road near Gate 4.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    const separateBtn = await screen.findByRole('button', {
      name: 'Submit as Separate Issue',
    });
    fireEvent.click(separateBtn);
    expect(separateBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Submit Civic Report' }));
    expect(
      await screen.findByText('Report submitted successfully'),
    ).toBeInTheDocument();

    const submitCall = fetchMock.mock.calls.find(
      (call) => call[0] === '/api/reports/submit',
    );
    const submitBody = JSON.parse(String(submitCall?.[1]?.body)) as {
      duplicateDecision: string;
      rejectedCandidateIds?: string[];
    };
    expect(submitBody.duplicateDecision).toBe('separate_new');
    expect(submitBody.rejectedCandidateIds).toEqual([
      SAMPLE_DUPLICATE_CANDIDATE.canonicalIssueId,
    ]);
  });

  it('shows auto_link notice, auto-links on submit, and supports reversible undo via /unlink', async () => {
    const autoLinkCandidate: DuplicateCandidatePreview = {
      ...SAMPLE_DUPLICATE_CANDIDATE,
      geoDistanceMeters: 14,
      vectorSimilarity: 0.94,
      combinedScore: 0.93,
      confidenceTier: 'auto_link',
      factors: ['same_category', '14 m', '94% text match'],
    };
    const autoLinkResponse: CheckDuplicatesResponse = {
      routingBand: 'auto_link',
      candidates: [autoLinkCandidate],
      embeddingModel: 'local-seeded-v1',
      mode: 'demo_fallback',
      vectorCheckAvailable: true,
      borderlineCount: 0,
      scorerVersion: 'hybrid-v1.0.0',
    };

    const unlinkResult: UnlinkReportResult = {
      reportId: SAMPLE_SUBMIT_RESULT.reportId,
      previousCanonicalIssueId: autoLinkCandidate.canonicalIssueId,
      previousCanonicalPublicKey: autoLinkCandidate.publicKey,
      newCanonicalIssueId: '22222222-2222-4222-8222-222222222222',
      newCanonicalPublicKey: 'CL-2026-0099',
      evidenceItemId: SAMPLE_SUBMIT_RESULT.evidenceItemId,
      didReverseConfirmation: false,
      previousCanonicalVersion: 3,
      createdAtIso: '2026-12-25T07:05:00.000Z',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      void _init;
      const url = String(input);
      if (url === '/api/reports/duplicates/check') {
        return jsonResponse(autoLinkResponse, 200);
      }
      if (url === '/api/reports/submit') {
        const autoLinked: SubmitReportResult = {
          ...SAMPLE_SUBMIT_RESULT,
          canonicalIssueId: autoLinkCandidate.canonicalIssueId,
          canonicalPublicKey: autoLinkCandidate.publicKey,
          wasAutoLinked: true,
          attachedToExisting: false,
          linkedCanonicalIssueId: autoLinkCandidate.canonicalIssueId,
          linkedCanonicalPublicKey: autoLinkCandidate.publicKey,
          canonicalVersion: 2,
        };
        return jsonResponse(autoLinked, 201);
      }
      if (url === `/api/reports/${SAMPLE_SUBMIT_RESULT.reportId}/unlink`) {
        return jsonResponse(unlinkResult, 200);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
    fireEvent.change(await screen.findByLabelText('Normalized Title (English)'), {
      target: { value: 'Deep pothole near Rajiv Chowk Gate 4' },
    });
    fireEvent.change(screen.getByLabelText('Normalized Summary (English)'), {
      target: {
        value: 'Deep road pothole near Rajiv Chowk Metro Gate 4 entrance.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText('Likely exact match detected'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Submit Civic Report' }));
    expect(
      await screen.findByText('Evidence linked to an existing canonical issue'),
    ).toBeInTheDocument();

    const submitCall = fetchMock.mock.calls.find(
      (call) => call[0] === '/api/reports/submit',
    );
    const submitBody = JSON.parse(String(submitCall?.[1]?.body)) as {
      duplicateDecision: string;
    };
    expect(submitBody.duplicateDecision).toBe('auto_check');

    const undoBtn = screen.getByRole('button', {
      name: 'Not the same issue? Submit as Separate Issue',
    });
    expect(undoBtn.className).toContain('min-h-12');

    fireEvent.click(undoBtn);

    expect(
      await screen.findByText('Moved your evidence to a new separate issue.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View Issue Timeline' }),
    ).toHaveAttribute('href', '/issues/CL-2026-0099');

    const unlinkCall = fetchMock.mock.calls.find(
      (call) => call[0] === `/api/reports/${SAMPLE_SUBMIT_RESULT.reportId}/unlink`,
    );
    expect(unlinkCall).toBeDefined();
    const unlinkBody = JSON.parse(String(unlinkCall?.[1]?.body)) as {
      expectedVersion?: number;
    };
    expect(unlinkBody.expectedVersion).toBe(2);
  });

  it('fails open when duplicate check returns 500 and keeps Submit Civic Report enabled', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/reports/duplicates/check') {
        return jsonResponse({ error: 'UNAVAILABLE' }, 500);
      }
      if (url === '/api/reports/submit') {
        return jsonResponse(SAMPLE_SUBMIT_RESULT, 201);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
    fireEvent.change(await screen.findByLabelText('Normalized Title (English)'), {
      target: { value: 'Broken streetlight near Lajpat Nagar' },
    });
    fireEvent.change(screen.getByLabelText('Normalized Summary (English)'), {
      target: {
        value: 'Dark stretch near Lajpat Nagar Central Market causing safety risk.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText(
        'Nearby duplicate check is temporarily unavailable. You can still submit your report.',
      ),
    ).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', {
      name: 'Submit Civic Report',
    });
    expect(submitBtn).toBeEnabled();

    fireEvent.click(submitBtn);
    expect(
      await screen.findByText('Report submitted successfully'),
    ).toBeInTheDocument();
  });

  it('skips duplicate check fetch when title or summary is too short (W-04 guard)', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(EMPTY_DUPLICATES_RESPONSE, 200));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
    fireEvent.change(await screen.findByLabelText('Normalized Title (English)'), {
      target: { value: 'Hi' },
    });
    fireEvent.change(screen.getByLabelText('Normalized Summary (English)'), {
      target: { value: 'Too short' },
    });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renders accessible non-WebGL fallback locality selector and bounded coordinates in ReportLocationPicker', () => {
    const onChange = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(
      <I18nProvider initialLocale="en">
        <ReportLocationPicker lat={28.6328} lng={77.2195} onChange={onChange} />
      </I18nProvider>,
    );

    expect(
      screen.getByText(
        'Interactive map unavailable. Pick a locality or enter Delhi NCR coordinates below.',
      ),
    ).toBeInTheDocument();

    const latInput = screen.getByLabelText('Latitude (28.40–28.90)');
    const lngInput = screen.getByLabelText('Longitude (76.80–77.60)');
    expect(latInput).toHaveAttribute('min', '28.4');
    expect(latInput).toHaveAttribute('max', '28.9');
    expect(lngInput).toHaveAttribute('min', '76.8');
    expect(lngInput).toHaveAttribute('max', '77.6');

    fireEvent.change(latInput, { target: { value: '28.5677' } });
    expect(onChange).toHaveBeenCalledWith({ lat: 28.5677, lng: 77.2195 });
  });

  it('keeps src/components/report free of dangerouslySetInnerHTML, @aws-sdk/*, and src/lib/env.ts imports', () => {
    const reportDir = join(process.cwd(), 'src/components/report');
    const files = readdirSync(reportDir).filter(
      (name) => name.endsWith('.ts') || name.endsWith('.tsx'),
    );

    for (const file of files) {
      const content = readFileSync(join(reportDir, file), 'utf8');
      expect(content).not.toContain('dangerouslySetInnerHTML');
      expect(content).not.toContain('@aws-sdk/');
      expect(content).not.toContain("from '@/lib/env'");
      expect(content).not.toContain('public/vendor/maplibre-gl-worker.mjs');
    }
  });

  it('renders the Mint editorial guidance rail with synced checklist and connected horizontal stepper in EN and HI', () => {
    const { unmount } = render(
      <I18nProvider initialLocale="en">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );

    const rail = screen.getByTestId('report-guidance-rail');
    expect(rail).toHaveTextContent('Report an issue in 3 simple steps');
    expect(rail).toHaveTextContent('Capture evidence (photo, voice, or text)');
    expect(rail).toHaveTextContent('EXIF location metadata is stripped');

    const stepper = screen.getByRole('list', { name: 'Step 1 of 3' });
    const step1 = stepper.querySelector('li[aria-current="step"]');
    expect(step1).not.toBeNull();
    expect(step1).toHaveTextContent('Capture');

    unmount();

    render(
      <I18nProvider initialLocale="hi">
        <ReportWizardClient
          initialHideNamePublicly={false}
          userDisplayName="Aarav Mehta"
          isDemoMode={true}
        />
      </I18nProvider>,
    );
    expect(screen.getByTestId('report-guidance-rail')).toHaveTextContent(
      '3 आसान चरणों में समस्या दर्ज करें',
    );
  });
});
