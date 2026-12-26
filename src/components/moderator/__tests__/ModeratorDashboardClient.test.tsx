import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { IssueTriageSheet } from '@/components/moderator/IssueTriageSheet';
import { MergeIssueDialog } from '@/components/moderator/MergeIssueDialog';
import { ModeratorAccessDenied } from '@/components/moderator/ModeratorAccessDenied';
import { ModeratorDashboardClient } from '@/components/moderator/ModeratorDashboardClient';
import { SplitIssueDialog } from '@/components/moderator/SplitIssueDialog';
import { UnmergeDialog } from '@/components/moderator/UnmergeDialog';
import { ModalScrollLockProvider } from '@/components/providers/ModalScrollLockProvider';
import { compressAndStripExif } from '@/components/report/media-utils';
import { Toaster } from '@/components/ui/sonner';
import { createLocalModerationRepository } from '@/core/adapters/local';
import {
  CLOSING_PHOTO_PROMPT_VERSION,
  LOCAL_CLOSING_PHOTO_MODEL_ID,
  type ClosingPhotoCheckResponse,
  type ModeratorIssueItem,
  type ModeratorQueueDTO,
} from '@/core/domain/moderation';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock('@/components/report/media-utils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/report/media-utils')>();
  return {
    ...actual,
    compressAndStripExif: vi.fn(async () => ({
      file: new File([new Uint8Array(2048)], 'closing-proof.jpg', {
        type: 'image/jpeg',
      }),
      contentType: 'image/jpeg' as const,
      originalBytes: 4096,
      compressedBytes: 2048,
    })),
  };
});

const en = dictionaries.en;
const hi = dictionaries.hi;

function renderWithProviders(ui: ReactNode, locale: 'en' | 'hi' = 'en') {
  return render(
    <I18nProvider initialLocale={locale}>
      <ModalScrollLockProvider>
        {ui}
        <Toaster />
      </ModalScrollLockProvider>
    </I18nProvider>,
  );
}

function clickRadixTab(tab: HTMLElement) {
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
  fireEvent.click(tab);
}

describe('Phase 9 Moderator Dashboard Components', () => {
  let tempDir = '';
  let originalStorePath: string | undefined;
  let seededQueue: ModeratorQueueDTO;

  beforeAll(async () => {
    originalStorePath = process.env.CIVICLENS_LOCAL_STORE_PATH;
    tempDir = mkdtempSync(path.join(os.tmpdir(), 'civiclens-mod-ui-test-'));
    process.env.CIVICLENS_LOCAL_STORE_PATH = path.join(
      tempDir,
      'civiclens-db.json',
    );

    const queueRes = await createLocalModerationRepository().listTriageQueue();
    if (!queueRes.ok) {
      throw new Error(
        `Failed to load seeded triage queue: ${queueRes.error.message}`,
      );
    }
    seededQueue = queueRes.data;

    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.setPointerCapture) {
      Element.prototype.setPointerCapture = () => {};
    }
    if (!Element.prototype.releasePointerCapture) {
      Element.prototype.releasePointerCapture = () => {};
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-closing-photo');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue(
        'blob:mock-closing-photo',
      );
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  afterAll(() => {
    if (originalStorePath === undefined) {
      delete process.env.CIVICLENS_LOCAL_STORE_PATH;
    } else {
      process.env.CIVICLENS_LOCAL_STORE_PATH = originalStorePath;
    }
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    const mockFile = new File([new Uint8Array(2048)], 'closing-proof.jpg', {
      type: 'image/jpeg',
    });
    vi.mocked(compressAndStripExif).mockResolvedValue({
      blob: mockFile,
      file: mockFile,
      contentType: 'image/jpeg',
      width: 640,
      height: 480,
      originalBytes: 4096,
      compressedBytes: 2048,
      exifStripped: true,
    });
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-closing-photo');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue(
        'blob:mock-closing-photo',
      );
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  afterEach(() => {
    cleanup();
  });

  it('renders 4 KPI cards with Western tabular-nums digits and all 5 queue tabs', () => {
    renderWithProviders(
      <ModeratorDashboardClient
        initialData={seededQueue}
        moderatorDisplayName="Priya Sharma"
      />,
    );

    const kpiChecks: Array<[string, string, number]> = [
      [
        'needsVerification',
        en.moderator.kpis.needsVerification,
        seededQueue.kpis.needsVerification,
      ],
      [
        'duplicateReview',
        en.moderator.kpis.duplicateReview,
        seededQueue.kpis.duplicateReview,
      ],
      ['reopened', en.moderator.kpis.reopened, seededQueue.kpis.reopened],
      [
        'highSeverity',
        en.moderator.kpis.highSeverity,
        seededQueue.kpis.highSeverity,
      ],
    ];

    for (const [key, label, value] of kpiChecks) {
      const kpiValue = screen.getByTestId(`moderator-kpi-${key}`);
      expect(kpiValue).toHaveTextContent(String(value));
      expect(kpiValue).toHaveClass('tabular-nums');
      expect(kpiValue.closest('article')).toHaveTextContent(label);
    }

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.needsVerification),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.duplicateReview),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: new RegExp(en.moderator.tabs.reopened) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.highSeverity),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.mergedHistory),
      }),
    ).toBeInTheDocument();
  });

  it('shows seeded stories across Duplicate Review (dl-rh-004 <-> dl-wl-003), Reopened (hr-rd-006), and Merged History (dl-cp-004-merged -> dl-cp-002)', () => {
    renderWithProviders(
      <ModeratorDashboardClient
        initialData={seededQueue}
        moderatorDisplayName="Priya Sharma"
      />,
    );

    // Duplicate Review tab
    clickRadixTab(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.duplicateReview),
      }),
    );
    const dupScroll = screen.getByTestId('queue-scroll-duplicate_review');
    expect(within(dupScroll).getByText('dl-rh-004')).toBeInTheDocument();
    expect(within(dupScroll).getByText('dl-wl-003')).toBeInTheDocument();
    const pairCard = within(dupScroll)
      .getByText('dl-rh-004')
      .closest('article')!;
    expect(
      within(pairCard).getByRole('button', { name: en.moderator.actions.merge }),
    ).toBeInTheDocument();
    expect(
      within(pairCard).getByRole('button', {
        name: en.moderator.actions.dismiss,
      }),
    ).toBeInTheDocument();

    // Reopened tab
    clickRadixTab(
      screen.getByRole('tab', { name: new RegExp(en.moderator.tabs.reopened) }),
    );
    expect(screen.getByTestId('issue-row-reopened-hr-rd-006')).toBeInTheDocument();

    // Merged History tab
    clickRadixTab(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.mergedHistory),
      }),
    );
    const mergeRow = screen.getByTestId('merge-record-dl-cp-004-merged');
    expect(mergeRow).toHaveTextContent('dl-cp-004-merged → dl-cp-002');
    expect(
      within(mergeRow).getByRole('button', {
        name: en.moderator.actions.unmerge,
      }),
    ).toBeInTheDocument();
  });

  it('SplitIssueDialog enforces >= 1 selected and >= 1 remaining evidence items', () => {
    const baseIssue = seededQueue.needsVerification[0] ?? seededQueue.reopened[0];
    expect(baseIssue).toBeDefined();
    const twoEvidenceIssue: ModeratorIssueItem = {
      ...baseIssue!,
      evidenceCount: 2,
      evidenceItems: [
        {
          id: 'ev-split-1',
          mediaType: 'photo',
          language: 'en',
          originalText: 'First distinct pothole report near gate A',
          normalizedTextEn: 'First distinct pothole report near gate A',
          publicAssetPath: null,
          hasPrivatePhoto: false,
          authorLabel: 'Resident A',
          createdAtIso: '2026-12-20T06:00:00.000Z',
        },
        {
          id: 'ev-split-2',
          mediaType: 'text',
          language: 'en',
          originalText: 'Separate streetlight outage on adjacent lane B',
          normalizedTextEn: 'Separate streetlight outage on adjacent lane B',
          publicAssetPath: null,
          hasPrivatePhoto: false,
          authorLabel: 'Resident B',
          createdAtIso: '2026-12-20T07:00:00.000Z',
        },
      ],
    };

    renderWithProviders(
      <SplitIssueDialog
        open={true}
        onOpenChange={() => {}}
        issue={twoEvidenceIssue}
        onSplitComplete={() => {}}
        onConflict={() => {}}
      />,
    );

    fireEvent.change(screen.getByLabelText(en.moderator.splitDialog.newIssueTitleLabel), {
      target: { value: 'Streetlight outage on Lane B' },
    });
    fireEvent.change(screen.getByLabelText(en.moderator.splitDialog.reasonLabel), {
      target: { value: 'Different infrastructure asset 120m apart.' },
    });

    const submitBtn = screen.getByRole('button', {
      name: en.moderator.splitDialog.submitCta,
    });
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2);

    // 0 selected -> disabled
    expect(submitBtn).toBeDisabled();
    expect(
      screen.getByText(en.moderator.splitDialog.selectAtLeastOneWarning),
    ).toBeInTheDocument();

    // All 2 selected (0 remaining) -> disabled
    fireEvent.click(checkboxes[0]!);
    fireEvent.click(checkboxes[1]!);
    expect(submitBtn).toBeDisabled();
    expect(
      screen.getByText(en.moderator.splitDialog.keepAtLeastOneWarning),
    ).toBeInTheDocument();

    // 1 of 2 selected (1 remaining) -> enabled
    fireEvent.click(checkboxes[1]!);
    expect(submitBtn).toBeEnabled();
  });

  it('shows bilingual warning toast and automatically refetches /api/moderator/queue on HTTP 409 CONFLICT', async () => {
    const warningSpy = vi.spyOn(toast, 'warning');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/moderator/merges') {
        return new Response(
          JSON.stringify({
            error: 'CONFLICT',
            message: 'Issue version mismatch.',
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === '/api/moderator/queue') {
        return new Response(JSON.stringify(seededQueue), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <ModeratorDashboardClient
        initialData={seededQueue}
        moderatorDisplayName="Priya Sharma"
      />,
    );

    clickRadixTab(
      screen.getByRole('tab', {
        name: new RegExp(en.moderator.tabs.duplicateReview),
      }),
    );

    const dupScroll = screen.getByTestId('queue-scroll-duplicate_review');
    const pairCard = within(dupScroll)
      .getByText('dl-rh-004')
      .closest('article')!;
    fireEvent.click(
      within(pairCard).getByRole('button', { name: en.moderator.actions.merge }),
    );

    const reasonInput = await screen.findByLabelText(
      en.moderator.mergeDialog.reasonLabel,
    );
    fireEvent.change(reasonInput, {
      target: { value: 'Confirmed same site from field photo and GPS.' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: en.moderator.mergeDialog.submitCta }),
    );

    await waitFor(() => {
      expect(warningSpy).toHaveBeenCalledWith(en.moderator.conflictToast);
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/moderator/queue', {
        method: 'GET',
        cache: 'no-store',
      });
    });
  });

  it('renders ModeratorAccessDenied 403 panel in both EN and HI with /dashboard and /map links', () => {
    const { unmount } = renderWithProviders(<ModeratorAccessDenied />, 'en');

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(en.moderator.accessDeniedBadge)).toHaveTextContent(
      '403',
    );
    expect(
      screen.getByRole('heading', { name: en.moderator.accessDeniedTitle }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: en.moderator.backToDashboardCta }),
    ).toHaveAttribute('href', '/dashboard');
    expect(
      screen.getByRole('link', { name: en.moderator.openMapCta }),
    ).toHaveAttribute('href', '/map');

    unmount();

    renderWithProviders(<ModeratorAccessDenied />, 'hi');
    const hiHeading = screen.getByRole('heading', {
      name: hi.moderator.accessDeniedTitle,
    });
    expect(hiHeading).toHaveAttribute('lang', 'hi');
    expect(hiHeading).toHaveClass('leading-[1.5]');
    expect(screen.getByText(hi.moderator.accessDeniedBadge)).toHaveTextContent(
      '403',
    );
    expect(
      screen.getByRole('link', { name: hi.moderator.backToDashboardCta }),
    ).toHaveAttribute('href', '/dashboard');
    expect(
      screen.getByRole('link', { name: hi.moderator.openMapCta }),
    ).toHaveAttribute('href', '/map');
  });

  it('IssueTriageSheet auto-verifies closing photo on attach, displays non-blocking amber warning + Why? popover, and keeps Resolve enabled', async () => {
    const sampleIssue = seededQueue.reopened[0] ?? seededQueue.needsVerification[0];
    expect(sampleIssue).toBeDefined();

    const warningResponse: ClosingPhotoCheckResponse = {
      inferenceId: '11111111-1111-4111-8111-111111111111',
      issueId: sampleIssue!.id,
      assessment: 'warning',
      flags: ['recycled_or_duplicate'],
      rationale: 'SHA-256 matches an earlier evidence image on this issue.',
      confidence: 0.92,
      checkedAtIso: '2026-12-25T14:00:00.000Z',
      provenance: {
        modelId: LOCAL_CLOSING_PHOTO_MODEL_ID,
        promptVersion: CLOSING_PHOTO_PROMPT_VERSION,
        mode: 'demo_fallback',
        confidence: 0.92,
        factors: [
          'Exact SHA-256 digest match with existing issue evidence photo.',
        ],
        isHumanOverridden: false,
        overrideNote: null,
      },
    };

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === '/api/reports/uploads/presign') {
          return new Response(
            JSON.stringify({
              uploadUrl: 'https://upload.example.test/closing-proof.jpg',
              storageKey: 'evidence/raw/mod-1/closing-proof.jpg',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (
          url === 'https://upload.example.test/closing-proof.jpg' &&
          init?.method === 'PUT'
        ) {
          return new Response(null, { status: 200 });
        }
        if (
          url ===
          `/api/moderator/issues/${encodeURIComponent(sampleIssue!.id)}/verify-closing-photo`
        ) {
          return new Response(JSON.stringify(warningResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response('{}', { status: 404 });
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <IssueTriageSheet
        open={true}
        onOpenChange={() => {}}
        issue={sampleIssue!}
        onMutated={() => {}}
        onConflict={() => {}}
        onOpenSplit={() => {}}
      />,
    );

    // Select "Resolved" in the Lifecycle Stage dropdown
    const stageSelect = await screen.findByLabelText(
      en.moderator.triageSheet.nextStatusLabel,
    );
    fireEvent.pointerDown(stageSelect, { button: 0, ctrlKey: false });
    fireEvent.click(stageSelect);
    const resolvedOption = await screen.findByRole('option', {
      name: en.moderator.statuses.resolved,
    });
    fireEvent.click(resolvedOption);

    // Provide a valid >= 5 char resolution note
    fireEvent.change(
      screen.getByLabelText(en.moderator.triageSheet.statusNoteLabel),
      { target: { value: 'Road surface patched and inspected.' } },
    );

    // Attach closing proof photo -> auto-triggers verify-closing-photo
    const fileInput = document.querySelector(
      '#closing-photo-input',
    ) as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput, {
      target: {
        files: [
          new File([new Uint8Array(2048)], 'closing-proof.jpg', {
            type: 'image/jpeg',
          }),
        ],
      },
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/moderator/issues/${encodeURIComponent(sampleIssue!.id)}/verify-closing-photo`,
        expect.objectContaining({
          method: 'POST',
          cache: 'no-store',
        }),
      );
    });

    // Amber advisory warning banner & recycled_or_duplicate flag chip
    const warningBanner = await screen.findByTestId(
      'closing-photo-warning-banner',
    );
    expect(warningBanner).toHaveTextContent(
      en.moderator.closingPhoto.warningTitle,
    );
    expect(warningBanner).toHaveTextContent(
      en.moderator.closingPhoto.flags.recycled_or_duplicate,
    );
    expect(warningBanner).toHaveTextContent(warningResponse.rationale);

    // Expand "Why?" provenance popover inside the warning banner
    const whyBtn = within(warningBanner).getByRole('button', {
      name: /Why\?/i,
    });
    fireEvent.click(whyBtn);
    await waitFor(() => {
      expect(
        screen.getByText(LOCAL_CLOSING_PHOTO_MODEL_ID),
      ).toBeInTheDocument();
      expect(
        screen.getByText(CLOSING_PHOTO_PROMPT_VERSION),
      ).toBeInTheDocument();
    });

    // Resolve submit button MUST remain enabled (non-blocking advisory warning, D-11)
    expect(screen.getByTestId('submit-stage-transition')).toBeEnabled();
  });

  it('displays server payload.message (not error code) for non-409 errors in SplitIssueDialog and UnmergeDialog', async () => {
    const baseIssue =
      seededQueue.needsVerification[0] ?? seededQueue.highSeverity[0];
    expect(baseIssue).toBeDefined();
    const splittableIssue: ModeratorIssueItem = {
      ...baseIssue!,
      evidenceCount: 2,
      evidenceItems: [
        {
          id: 'ev-err-1',
          mediaType: 'photo',
          language: 'en',
          originalText: 'First pothole evidence near gate A',
          normalizedTextEn: 'First pothole evidence near gate A',
          publicAssetPath: null,
          hasPrivatePhoto: false,
          authorLabel: 'Resident A',
          createdAtIso: '2026-12-20T06:00:00.000Z',
        },
        {
          id: 'ev-err-2',
          mediaType: 'text',
          language: 'en',
          originalText: 'Second unrelated report near gate B',
          normalizedTextEn: 'Second unrelated report near gate B',
          publicAssetPath: null,
          hasPrivatePhoto: false,
          authorLabel: 'Resident B',
          createdAtIso: '2026-12-20T07:00:00.000Z',
        },
      ],
    };
    const activeMerge = seededQueue.mergedHistory.find((row) => !row.isReversed);
    expect(activeMerge).toBeDefined();

    const splitErrorMessage = 'At least one evidence item must remain on the original issue.';
    const unmergeErrorMessage = 'Unmerge operation is temporarily unavailable.';

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/split')) {
        return new Response(
          JSON.stringify({
            error: 'VALIDATION_ERROR',
            message: splitErrorMessage,
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/unmerge')) {
        return new Response(
          JSON.stringify({
            error: 'UNAVAILABLE',
            message: unmergeErrorMessage,
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const onConflict = vi.fn();
    const { unmount } = renderWithProviders(
      <SplitIssueDialog
        open={true}
        onOpenChange={() => {}}
        issue={splittableIssue}
        onSplitComplete={() => {}}
        onConflict={onConflict}
      />,
    );

    const checkboxes = await screen.findAllByRole('checkbox');
    fireEvent.click(checkboxes[0]!);
    fireEvent.change(
      screen.getByLabelText(en.moderator.splitDialog.newIssueTitleLabel),
      { target: { value: 'Separate pothole cluster near Gate 4' } },
    );
    fireEvent.change(
      screen.getByLabelText(en.moderator.splitDialog.reasonLabel),
      { target: { value: 'Evidence belongs to a separate stretch of road.' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: en.moderator.splitDialog.submitCta }),
    );

    const splitAlert = await screen.findByRole('alert');
    expect(splitAlert).toHaveTextContent(splitErrorMessage);
    expect(splitAlert).not.toHaveTextContent('VALIDATION_ERROR');
    expect(onConflict).not.toHaveBeenCalled();

    unmount();

    renderWithProviders(
      <UnmergeDialog
        open={true}
        onOpenChange={() => {}}
        mergeRecord={activeMerge!}
        onUnmerged={() => {}}
        onConflict={onConflict}
      />,
    );

    fireEvent.change(
      await screen.findByLabelText(en.moderator.unmergeDialog.reasonLabel),
      { target: { value: 'Reversing merge after verifying field photos.' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: en.moderator.unmergeDialog.submitCta }),
    );

    const unmergeAlert = await screen.findByRole('alert');
    expect(unmergeAlert).toHaveTextContent(unmergeErrorMessage);
    expect(unmergeAlert).not.toHaveTextContent('UNAVAILABLE');
    expect(onConflict).not.toHaveBeenCalled();
  });

  it('displays server payload.message (not error code) for non-409 errors in MergeIssueDialog', async () => {
    const queueCandidates = [
      ...seededQueue.needsVerification,
      ...seededQueue.reopened,
      ...seededQueue.highSeverity,
    ].filter(
      (item, index, arr) =>
        item.workflowStatus !== 'merged' &&
        item.workflowStatus !== 'rejected' &&
        arr.findIndex((other) => other.id === item.id) === index,
    );
    const sourceIssue = queueCandidates[0];
    const targetIssue = queueCandidates[1];
    expect(sourceIssue).toBeDefined();
    expect(targetIssue).toBeDefined();

    const mergeErrorMessage = 'Human readable merge error detail.';
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: 'CONFLICT_OR_ERROR_CODE',
            message: mergeErrorMessage,
          }),
          { status: 422, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const onConflict = vi.fn();
    renderWithProviders(
      <MergeIssueDialog
        open={true}
        onOpenChange={() => {}}
        sourceIssue={sourceIssue!}
        targetIssue={targetIssue!}
        onMerged={() => {}}
        onConflict={onConflict}
      />,
    );

    fireEvent.change(
      await screen.findByLabelText(en.moderator.mergeDialog.reasonLabel),
      { target: { value: 'Consolidating duplicate reports at the same junction.' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: en.moderator.mergeDialog.submitCta }),
    );

    const mergeAlert = await screen.findByRole('alert');
    expect(mergeAlert).toHaveTextContent(mergeErrorMessage);
    expect(mergeAlert).not.toHaveTextContent('CONFLICT_OR_ERROR_CODE');
    expect(onConflict).not.toHaveBeenCalled();
  });

  it('pins the top duplicate candidate in the Duplicate Comparison spotlight with real metrics, KPI tooltips, and Merge as Canonical action', async () => {
    const dto = seededQueue;
    const pair = dto.duplicateReview[0]!;
    const expectedCombined = Math.round(pair.combinedScore * 100);
    const expectedDistance = Math.round(pair.geoDistanceMeters);

    const { unmount } = renderWithProviders(
      <ModeratorDashboardClient
        initialData={dto}
        moderatorDisplayName="Priya Sharma"
      />,
      'en',
    );

    // Accessible KPI info triggers exist on all four KPIs
    expect(screen.getByTestId('moderator-kpi-info-needsVerification')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Needs Verification'),
    );
    expect(screen.getByTestId('moderator-kpi-info-duplicateReview')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Duplicate Review'),
    );
    expect(screen.getByTestId('moderator-kpi-info-reopened')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Reopened'),
    );
    expect(screen.getByTestId('moderator-kpi-info-highSeverity')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('High Severity'),
    );

    // Spotlight renders real match verdict on initial load before switching tabs
    const spotlight = screen.getByTestId('duplicate-spotlight-card');
    expect(within(spotlight).getByTestId('duplicate-spotlight-match')).toHaveTextContent(
      `${expectedCombined}% Match · ${expectedDistance} m away`,
    );

    // Clicking "Merge as Canonical" opens the Merge dialog directly
    fireEvent.click(within(spotlight).getByTestId('duplicate-spotlight-merge'));
    expect(
      await screen.findByRole('heading', { name: en.moderator.mergeDialog.title }),
    ).toBeInTheDocument();

    unmount();

    // Empty duplicate list shows calm empty spotlight state in Hindi
    const emptyDupDto: ModeratorQueueDTO = {
      ...dto,
      kpis: { ...dto.kpis, duplicateReview: 0 },
      duplicateReview: [],
    };
    renderWithProviders(
      <ModeratorDashboardClient
        initialData={emptyDupDto}
        moderatorDisplayName="Priya Sharma"
      />,
      'hi',
    );
    expect(screen.getByTestId('duplicate-spotlight-card')).toHaveTextContent(
      hi.moderator.duplicate.spotlightEmptyHeading,
    );
  });
});
