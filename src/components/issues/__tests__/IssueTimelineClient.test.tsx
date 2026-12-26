import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import { IssueTimelineClient } from '@/components/issues/IssueTimelineClient';
import { createLocalIssueRepository } from '@/core/adapters/local';
import {
  computeTimelineBucketCounts,
  createAnonymousViewerState,
  type ConfirmIssueResponse,
  type ReopenIssueResponse,
} from '@/core/domain/issue-timeline';
import type { PublicIssueDTO } from '@/core/domain/public-dto';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

const en = dictionaries.en;

const mockRefresh = vi.fn();
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function renderTimeline(
  issue: PublicIssueDTO,
  options?: {
    locale?: 'en' | 'hi';
    viewerState?: ReturnType<typeof createAnonymousViewerState>;
  },
) {
  return render(
    <I18nProvider initialLocale={options?.locale ?? 'en'}>
      <IssueTimelineClient
        initialIssue={issue}
        initialViewerState={options?.viewerState ?? createAnonymousViewerState()}
      />
    </I18nProvider>,
  );
}

describe('IssueTimelineClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    cleanup();
  });

  it('dl-rd-001 (TIME-01 & TIME-02): renders distinct KPI tiles, NDMC advisory routing, live filter buckets, and oldest/newest sort', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    const dlRd001 = issue!;

    renderTimeline(dlRd001);

    // Distinct Evidence (3) vs Confirmations (8) KPI tiles
    expect(screen.getByText(en.issueTimeline.evidenceCountLabel)).toBeInTheDocument();
    expect(screen.getByText(en.issueTimeline.confirmCountLabel)).toBeInTheDocument();
    const evidenceCard = screen.getByText(en.issueTimeline.evidenceCountLabel).closest('div')!;
    const confirmCard = screen.getByText(en.issueTimeline.confirmCountLabel).closest('div')!;
    expect(within(evidenceCard).getByText('3')).toBeInTheDocument();
    expect(within(confirmCard).getByText('8')).toBeInTheDocument();

    // Advisory jurisdiction routing hint
    expect(screen.getByText(en.issueTimeline.advisoryRoutingLabel)).toBeInTheDocument();
    expect(screen.getByText(/NDMC —/)).toBeInTheDocument();

    // Filter pills with live counts matching computeTimelineBucketCounts()
    const counts = computeTimelineBucketCounts(dlRd001.timelineEvents);
    const filterGroup = screen.getByRole('group', { name: 'Filter timeline events' });
    const allBtn = within(filterGroup).getByRole('button', { name: /^All/ });
    const evidenceBtn = within(filterGroup).getByRole('button', { name: /^Evidence/ });
    const aiBtn = within(filterGroup).getByRole('button', { name: /^AI Decisions/ });
    const accountabilityBtn = within(filterGroup).getByRole('button', {
      name: /^Accountability Actions/,
    });

    expect(within(allBtn).getByText(String(counts.all))).toBeInTheDocument();
    expect(within(evidenceBtn).getByText(String(counts.evidence))).toBeInTheDocument();
    expect(within(aiBtn).getByText(String(counts.ai))).toBeInTheDocument();
    expect(
      within(accountabilityBtn).getByText(String(counts.accountability)),
    ).toBeInTheDocument();

    // Verify oldest -> newest sort reverses rendered article list
    const initialArticles = screen.getAllByRole('article');
    expect(initialArticles).toHaveLength(counts.all);
    const firstOldestTime = within(initialArticles[0]!)
      .getByText(/IST/)
      .getAttribute('datetime');
    const lastOldestTime = within(initialArticles[initialArticles.length - 1]!)
      .getByText(/IST/)
      .getAttribute('datetime');

    const sortBtn = screen.getByRole('button', { name: /Oldest first/i });
    fireEvent.click(sortBtn);
    expect(screen.getByRole('button', { name: /Newest first/i })).toBeInTheDocument();

    const reversedArticles = screen.getAllByRole('article');
    expect(
      within(reversedArticles[0]!).getByText(/IST/).getAttribute('datetime'),
    ).toBe(lastOldestTime);
    expect(
      within(reversedArticles[reversedArticles.length - 1]!)
        .getByText(/IST/)
        .getAttribute('datetime'),
    ).toBe(firstOldestTime);

    // Filter buckets isolate matching cards
    fireEvent.click(evidenceBtn);
    expect(screen.getAllByRole('article')).toHaveLength(counts.evidence);

    fireEvent.click(aiBtn);
    expect(screen.getAllByRole('article')).toHaveLength(counts.ai);

    fireEvent.click(accountabilityBtn);
    if (counts.accountability > 0) {
      expect(screen.getAllByRole('article')).toHaveLength(counts.accountability);
    } else {
      expect(screen.getByText('No events in this category')).toBeInTheDocument();
    }

    fireEvent.click(allBtn);
    expect(screen.getAllByRole('article')).toHaveLength(counts.all);
  });

  it('dl-rd-001 (TIME-02): shows HI/EN toggle, md:grid-cols-2 comparison, Devanagari lang="hi" leading-[1.5], and PII-free "Why?" provenance popover', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    const dlRd001 = issue!;

    const { container } = renderTimeline(dlRd001);

    // Mobile toggle + desktop md:grid-cols-2 side-by-side comparison exist for HI/Hinglish diffs
    const originalToggleButtons = screen.getAllByRole('button', {
      name: 'Original HI/Hinglish',
    });
    const normalizedToggleButtons = screen.getAllByRole('button', {
      name: 'Normalized EN',
    });
    expect(originalToggleButtons.length).toBeGreaterThan(0);
    expect(normalizedToggleButtons.length).toBeGreaterThan(0);

    fireEvent.click(originalToggleButtons[0]!);
    expect(originalToggleButtons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('.md\\:grid-cols-2')).not.toBeNull();

    // Devanagari text carries lang="hi" and leading-[1.5]
    const hiElements = Array.from(container.querySelectorAll('[lang="hi"]')).filter((el) =>
      /[\u0900-\u097F]/.test(el.textContent ?? ''),
    );
    expect(hiElements.length).toBeGreaterThan(0);
    expect(hiElements.some((el) => el.className.includes('leading-[1.5]'))).toBe(true);

    // Click "Why?" popover and assert non-PII provenance fields without overrideByUserId
    const aiEventWithProvenance = dlRd001.timelineEvents.find((ev) => ev.aiProvenance);
    expect(aiEventWithProvenance?.aiProvenance).toBeTruthy();
    const expectedProv = aiEventWithProvenance!.aiProvenance!;

    const whyButtons = screen.getAllByRole('button', { name: 'Why?' });
    expect(whyButtons.length).toBeGreaterThan(0);
    fireEvent.click(whyButtons[0]!);

    const dialogContent = await screen.findByText(en.reportWizard.provenanceTitle);
    const popoverRoot = dialogContent.closest<HTMLElement>('[data-slot="popover-content"]')!;
    expect(within(popoverRoot).getByText(expectedProv.modelId)).toBeInTheDocument();
    expect(within(popoverRoot).getByText(expectedProv.promptVersion)).toBeInTheDocument();
    expect(
      popoverRoot.textContent?.includes(
        `${Math.round(Math.min(1, Math.max(0, expectedProv.confidence)) * 100)}%`,
      ) ||
        screen.getAllByText(
          new RegExp(`${Math.round(Math.min(1, Math.max(0, expectedProv.confidence)) * 100)}%`),
        ).length > 0,
    ).toBe(true);
    for (const factor of expectedProv.factors) {
      expect(within(popoverRoot).getByText(factor)).toBeInTheDocument();
    }
    expect(popoverRoot.textContent).not.toContain('overrideByUserId');
  });

  it('dl-cp-004-merged (D-02): renders calm mint redirect banner to /issues/dl-cp-002 and disables confirm button', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById(
      'dl-cp-004-merged',
      { locale: 'en' },
    );
    expect(issue).not.toBeNull();
    const mergedIssue = issue!;

    renderTimeline(mergedIssue, {
      viewerState: {
        isAuthenticated: true,
        isConfirmed: false,
        canReopen: false,
        hasAuthoredReport: false,
      },
    });

    const banner = screen.getByRole('status', {
      name: en.issueTimeline.mergedBannerTitle,
    });
    expect(banner.className).toContain('bg-[var(--mint)]');
    const targetLink = within(banner).getByRole('link', {
      name: en.issueTimeline.mergedBannerCta,
    });
    expect(targetLink).toHaveAttribute('href', '/issues/dl-cp-002');

    // Confirm button is disabled / replaced with merged notice
    expect(
      screen.getByText('Confirmations are tracked on the canonical target issue.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /\+1 Confirm \/ Follow/i }),
    ).not.toBeInTheDocument();
  });

  it('hr-rd-006 (D-03): highlights the reopened accountability event with orange border tokens', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('hr-rd-006', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();

    renderTimeline(issue!);

    const reopenedCards = screen
      .getAllByRole('article')
      .filter((article) => within(article).queryByText('Reopened') !== null);
    expect(reopenedCards).toHaveLength(1);
    expect(reopenedCards[0]!.className).toContain('border-[var(--civic-orange-border)]');
  });

  it('dl-rd-001 (TIME-03): handles signed-out sign-in link and authenticated confirm/unfollow toggling confirmCount independently from evidenceCount', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    const dlRd001 = issue!;

    // Signed-out visitor sees sign-in redirect link
    const { unmount } = renderTimeline(dlRd001);
    const signInLink = screen.getByRole('link', { name: /\+1 Confirm \/ Follow/i });
    expect(signInLink).toHaveAttribute('href', '/sign-in?next=%2Fissues%2Fdl-rd-001');
    unmount();

    // Authenticated visitor toggles confirm (8 -> 9) then unconfirm (9 -> 8)
    const confirmResponse: ConfirmIssueResponse = {
      issueId: dlRd001.id,
      isConfirmed: true,
      confirmCount: 9,
      evidenceCount: 3,
      uniqueReporters: dlRd001.uniqueReporters,
      corroborationScore: dlRd001.corroborationScore + 1,
      priorityIndex: dlRd001.priorityIndex + 0.5,
      version: dlRd001.version + 1,
      updatedAtIso: '2026-12-25T10:00:00.000Z',
    };
    const unconfirmResponse: ConfirmIssueResponse = {
      ...confirmResponse,
      isConfirmed: false,
      confirmCount: 8,
      version: dlRd001.version + 2,
      updatedAtIso: '2026-12-25T10:01:00.000Z',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(confirmResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(unconfirmResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderTimeline(dlRd001, {
      viewerState: {
        isAuthenticated: true,
        isConfirmed: false,
        canReopen: false,
        hasAuthoredReport: false,
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /\+1 Confirm \/ Follow/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        '/api/issues/dl-rd-001/confirm',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ action: 'confirm' }),
        }),
      );
    });

    const evidenceCard = screen.getByText(en.issueTimeline.evidenceCountLabel).closest('div')!;
    const confirmCard = screen.getByText(en.issueTimeline.confirmCountLabel).closest('div')!;
    expect(await within(confirmCard).findByText('9')).toBeInTheDocument();
    expect(within(evidenceCard).getByText('3')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Following — Unfollow/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        '/api/issues/dl-rd-001/confirm',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ action: 'unconfirm' }),
        }),
      );
    });

    expect(await within(confirmCard).findByText('8')).toBeInTheDocument();
    expect(within(evidenceCard).getByText('3')).toBeInTheDocument();
  });

  it('dl-sl-004 (TIME-04): renders ResolutionProofCard with resolutionNote and proof photo, validates reopen note, posts expectedVersion: 1, and transitions to reopened', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-sl-004', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    const baseIssue = issue!;

    // Attach public resolution proof asset to the resolved status event to verify proof photo display
    const resolvedWithProof: PublicIssueDTO = {
      ...baseIssue,
      timelineEvents: baseIssue.timelineEvents.map((ev) =>
        ev.statusTo === 'resolved'
          ? {
              ...ev,
              publicAssetPath: '/seed-evidence/streetlight-preview.svg',
              mediaType: 'photo',
            }
          : ev,
      ),
    };

    const reopenResponse: ReopenIssueResponse = {
      issueId: baseIssue.id,
      workflowStatus: 'reopened',
      open311Status: 'open',
      version: 2,
      evidenceCount: baseIssue.evidenceCount,
      confirmCount: baseIssue.confirmCount,
      uniqueReporters: baseIssue.uniqueReporters,
      corroborationScore: baseIssue.corroborationScore,
      priorityIndex: baseIssue.priorityIndex,
      attachedEvidenceId: null,
      timelineEventId: 'ev-reopen-001',
      updatedAtIso: '2026-12-25T10:15:00.000Z',
    };

    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/reopen')) {
        return new Response(JSON.stringify(reopenResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          ...resolvedWithProof,
          workflowStatus: 'reopened',
          open311Status: 'open',
          version: 2,
          updatedAtIso: '2026-12-25T10:15:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    renderTimeline(resolvedWithProof, {
      viewerState: {
        isAuthenticated: true,
        isConfirmed: true,
        canReopen: true,
        hasAuthoredReport: true,
      },
    });

    const proofRegion = screen.getByRole('region', {
      name: en.issueTimeline.resolutionProofHeading,
    });
    expect(proofRegion).toBeInTheDocument();
    expect(within(proofRegion).getByText(baseIssue.resolutionNote!)).toBeInTheDocument();
    const proofImg = within(proofRegion).getByRole('img', {
      name: en.issueTimeline.resolutionProofHeading,
    });
    expect(proofImg).toHaveAttribute('src', '/seed-evidence/streetlight-preview.svg');

    // Open ReopenIssueDialog
    fireEvent.click(
      within(proofRegion).getByRole('button', { name: en.issueTimeline.reopenButtonCta }),
    );
    const dialog = await screen.findByRole('dialog');

    // Inline validation error for < 10 chars
    const noteInput = within(dialog).getByLabelText(en.issueTimeline.reopenNoteLabel);
    fireEvent.change(noteInput, { target: { value: 'Too short' } });
    fireEvent.click(
      within(dialog).getByRole('button', { name: en.issueTimeline.reopenSubmitCta }),
    );
    expect(
      within(dialog).getByText(en.issueTimeline.reopenNoteError),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    // Submit valid note
    fireEvent.change(noteInput, {
      target: {
        value: 'Streetlight poles 4 and 5 turned off again after rain last night.',
      },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: en.issueTimeline.reopenSubmitCta }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/issues/dl-sl-004/reopen',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            note: 'Streetlight poles 4 and 5 turned off again after rain last night.',
            expectedVersion: 1,
            photoKey: null,
          }),
        }),
      );
    });

    // Transitions UI to reopened and closes ResolutionProofCard
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: en.issueTimeline.resolutionProofHeading }),
      ).not.toBeInTheDocument();
      expect(screen.getByText('Reopened')).toBeInTheDocument();
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('privacy & security: renders "Photo evidence attached" badge without <img> or s3Key when publicAssetPath is null', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    const baseIssue = issue!;

    const privatePhotoIssue: PublicIssueDTO = {
      ...baseIssue,
      evidenceItems: baseIssue.evidenceItems.map((item) => ({
        ...item,
        mediaType: 'photo',
        publicAssetPath: null,
      })),
      timelineEvents: baseIssue.timelineEvents.map((ev, idx) =>
        idx === 0
          ? {
              ...ev,
              eventType: 'evidence_added',
              mediaType: 'photo',
              publicAssetPath: null,
              evidenceKey: null,
            }
          : {
              ...ev,
              publicAssetPath: null,
              evidenceKey: null,
            },
      ),
    };

    const { container } = renderTimeline(privatePhotoIssue);
    expect(screen.getByText('Photo evidence attached')).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.textContent).not.toContain('s3Key');
  });

  it('renders Hindi locale headings/filters cleanly with Western numerals 0-9', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'hi',
    });
    expect(issue).not.toBeNull();

    const { container } = renderTimeline(issue!, { locale: 'hi' });

    expect(screen.getByText('साक्ष्य संख्या')).toBeInTheDocument();
    expect(screen.getByText('पुष्टियाँ')).toBeInTheDocument();
    const hiFilterGroup = screen.getByRole('group', {
      name: 'टाइमलाइन घटनाएं फ़िल्टर करें',
    });
    expect(within(hiFilterGroup).getByRole('button', { name: /सभी/ })).toBeInTheDocument();
    expect(within(hiFilterGroup).getByRole('button', { name: /साक्ष्य/ })).toBeInTheDocument();
    expect(within(hiFilterGroup).getByRole('button', { name: /AI निर्णय/ })).toBeInTheDocument();
    expect(
      within(hiFilterGroup).getByRole('button', { name: /जवाबदेही कार्रवाई/ }),
    ).toBeInTheDocument();

    // Ensure Western digits 0-9 are rendered and zero Devanagari digits ०-९ appear
    expect(container.textContent).toMatch(/[0-9]/);
    expect(container.textContent).not.toMatch(/[\u0966-\u096F]/);
    expect(screen.getByText('जवाबदेही टाइमलाइन')).toBeInTheDocument();
    expect(screen.getByText('समस्या विवरण')).toBeInTheDocument();
  });

  it('renders the cohesive Accountability Timeline card, Evidence (N) thumbnail gallery modal, and Issue Details card', async () => {
    const issue = await createLocalIssueRepository().getPublicIssueById('dl-rd-001', {
      locale: 'en',
    });
    expect(issue).not.toBeNull();
    renderTimeline(issue!);

    const timelineCard = screen.getByTestId('accountability-timeline-card');
    expect(within(timelineCard).getByText('Accountability Timeline')).toBeInTheDocument();

    const detailsCard = screen.getByTestId('issue-details-card');
    expect(within(detailsCard).getByText('Issue Details')).toBeInTheDocument();

    const gallery = screen.getByTestId('issue-evidence-gallery');
    expect(gallery).toHaveTextContent(`Evidence (${issue!.evidenceCount})`);

    const thumbButtons = within(gallery).queryAllByRole('button');
    if (thumbButtons.length > 0) {
      fireEvent.click(thumbButtons[0]!);
      expect(
        await screen.findByRole('dialog'),
      ).toHaveTextContent('Evidence Preview');
    }
  });
});
