import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResidentDashboardClient } from '@/components/dashboard/ResidentDashboardClient';
import {
  createEmptyResidentDashboardDTO,
  type ResidentDashboardDTO,
} from '@/core/domain/resident-dashboard';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: vi.fn(),
  }),
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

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
});

const FIXTURE_DTO: ResidentDashboardDTO = {
  userDisplayName: 'Aarav Mehta',
  kpis: {
    submitted: 5,
    linkedConfirmed: 2,
    inProgress: 1,
    resolved: 1,
  },
  impact: {
    canonicalIssuesLinked: 3,
    totalClusterEvidence: 12,
    duplicateReportsConsolidated: 9,
    clusterNoiseReductionPercent: 75,
    confirmationsAdded: 2,
  },
  myReports: [
    {
      id: 'iss_en_001',
      title: 'Broken streetlight outside Hauz Khas Metro exit',
      language: 'en',
      category: 'streetlight',
      status: 'reported',
      severity: 2,
      wardZone: 'South Zone',
      areaLabel: 'Hauz Khas',
      jurisdiction: 'MCD',
      evidenceCount: 3,
      confirmCount: 2,
      myReportCount: 1,
      relation: 'reported',
      updatedAtIso: '2026-12-23T18:45:00.000Z',
    },
    {
      id: 'iss_hi_002',
      title: 'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
      language: 'hi',
      category: 'pothole',
      status: 'in_progress',
      severity: 5,
      wardZone: 'Central Zone',
      areaLabel: 'Connaught Place',
      jurisdiction: 'NDMC',
      evidenceCount: 7,
      confirmCount: 14,
      myReportCount: 2,
      relation: 'reported',
      updatedAtIso: '2026-12-24T05:30:00.000Z',
    },
    {
      id: 'iss_res_003',
      title: 'Drainage overflow cleared near Lajpat Nagar Market',
      language: 'en',
      category: 'drainage',
      status: 'resolved',
      severity: 3,
      wardZone: 'South East',
      areaLabel: 'Lajpat Nagar',
      jurisdiction: 'PWD',
      evidenceCount: 2,
      confirmCount: 5,
      myReportCount: 1,
      relation: 'reported',
      updatedAtIso: '2026-12-22T09:15:00.000Z',
    },
  ],
  followedIssues: [
    {
      id: 'iss_fol_101',
      title: 'Water pipeline leakage flooding Saket Block J lane',
      language: 'en',
      category: 'water_leakage',
      status: 'reopened',
      severity: 4,
      wardZone: 'South Zone',
      areaLabel: 'Saket',
      jurisdiction: 'DJB',
      evidenceCount: 6,
      confirmCount: 11,
      myReportCount: 0,
      relation: 'confirmed',
      updatedAtIso: '2026-12-24T08:00:00.000Z',
    },
    {
      id: 'iss_fol_102',
      title: 'Garbage pile overflowing near Noida Sector 18 market',
      language: 'en',
      category: 'garbage',
      status: 'needs_review',
      severity: 3,
      wardZone: 'Sector 18',
      areaLabel: 'Noida',
      jurisdiction: 'Noida Authority',
      evidenceCount: 4,
      confirmCount: 8,
      myReportCount: 0,
      relation: 'confirmed',
      updatedAtIso: '2026-12-21T12:00:00.000Z',
    },
  ],
  recentActivity: [
    {
      id: 'evt_1',
      issueId: 'iss_hi_002',
      issueTitle: 'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
      issueLanguage: 'hi',
      eventType: 'status_changed',
      actorLabel: 'Verified Resident',
      summary: 'सड़क मरम्मत टीम को शिकायत सौंपी गई है।',
      statusTo: 'in_progress',
      createdAtIso: '2026-12-24T05:30:00.000Z',
    },
    {
      id: 'evt_2',
      issueId: 'iss_fol_101',
      issueTitle: 'Water pipeline leakage flooding Saket Block J lane',
      issueLanguage: 'en',
      eventType: 'confirmation_added',
      actorLabel: 'Priya S.',
      summary: 'Confirmed recurring water leakage after morning supply.',
      statusTo: 'reopened',
      createdAtIso: '2026-12-24T08:00:00.000Z',
    },
  ],
  generatedAtIso: '2026-12-24T10:00:00.000Z',
};

function renderDashboard(
  data: ResidentDashboardDTO = FIXTURE_DTO,
  locale: 'en' | 'hi' = 'en',
) {
  return render(
    <I18nProvider initialLocale={locale}>
      <ResidentDashboardClient
        data={data}
        userDisplayName={data.userDisplayName ?? 'Aarav Mehta'}
        role="residents"
      />
    </I18nProvider>,
  );
}

describe('ResidentDashboardClient', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockRefresh.mockReset();
  });

  it('renders welcome row, role badge, primary Report Issue CTA, KPIs, mint impact metrics, and IST timestamps', () => {
    renderDashboard();

    expect(screen.getByText('Welcome back, Aarav Mehta')).toBeInTheDocument();
    expect(screen.getByText('Resident')).toBeInTheDocument();

    const reportCta = screen.getByRole('link', { name: 'Report Issue' });
    expect(reportCta).toHaveAttribute('href', '/report');

    expect(screen.getByTestId('kpi-value-submitted')).toHaveTextContent('5');
    expect(screen.getByTestId('kpi-value-linkedConfirmed')).toHaveTextContent('2');
    expect(screen.getByTestId('kpi-value-inProgress')).toHaveTextContent('1');
    expect(screen.getByTestId('kpi-value-resolved')).toHaveTextContent('1');

    expect(screen.getByTestId('impact-value-canonical')).toHaveTextContent('3');
    expect(screen.getByTestId('impact-value-evidence')).toHaveTextContent('12');
    expect(screen.getByTestId('impact-value-duplicates')).toHaveTextContent('9');
    expect(screen.getByTestId('impact-value-reduction')).toHaveTextContent('75%');

    // Deterministic IST timestamps with Western digits (0-9), e.g., 2026-12-23T18:45:00Z -> 24 Dec 2026, 12:15 am IST
    expect(screen.getByText(/24 Dec 2026, 12:15 am IST/)).toBeInTheDocument();
    expect(screen.getAllByText(/24 Dec 2026, 11:00 am IST/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/[०-९]/)).not.toBeInTheDocument();
  });

  it('preserves data-lenis-prevent on scroll containers, switches tabs, searches, filters, sorts, and resets filters', () => {
    renderDashboard();

    const tableScroll = screen.getByTestId('table-scroll-my_reports');
    const activityScroll = screen.getByTestId('activity-scroll-feed');
    expect(tableScroll).toHaveAttribute('data-lenis-prevent');
    expect(activityScroll).toHaveAttribute('data-lenis-prevent');
    expect(tableScroll.className).toContain('max-h-[420px]');
    expect(tableScroll.className).toContain('overflow-y-auto');

    // Clickable Severity sort header meets mobile tap target and brings S5/5 Hindi pothole row first
    const severitySortButton = screen.getByRole('button', { name: 'Severity' });
    expect(severitySortButton.className).toContain('min-h-11');
    fireEvent.click(severitySortButton);
    const sortedRows = within(tableScroll).getAllByRole('row');
    expect(sortedRows[1]).toHaveTextContent('S5/5');
    expect(sortedRows[1]).toHaveTextContent('राजीव चौक');

    // Category filter narrows to streetlight
    fireEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    fireEvent.click(screen.getByRole('option', { name: 'Streetlight' }));
    expect(within(tableScroll).getByText('Broken streetlight outside Hauz Khas Metro exit')).toBeInTheDocument();
    expect(within(tableScroll).queryByText(/राजीव चौक/)).not.toBeInTheDocument();

    // Status filter to Resolved yields filtered empty state with Reset Filters
    fireEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    fireEvent.click(screen.getByRole('option', { name: 'Resolved' }));
    expect(screen.getByTestId('filtered-empty-my_reports')).toBeInTheDocument();

    fireEvent.click(
      within(screen.getByTestId('filtered-empty-my_reports')).getByRole('button', {
        name: 'Reset Filters',
      }),
    );
    expect(screen.getByTestId('table-scroll-my_reports')).toBeInTheDocument();

    // Instant search narrows and unmatched search triggers filtered empty state
    const searchInput = screen.getByRole('searchbox', { name: 'Search issues' });
    fireEvent.change(searchInput, { target: { value: 'Lajpat' } });
    const filteredTable = screen.getByTestId('table-scroll-my_reports');
    expect(within(filteredTable).getByText(/Lajpat Nagar Market/)).toBeInTheDocument();
    expect(within(filteredTable).queryByText(/Hauz Khas/)).not.toBeInTheDocument();

    // Reset via toolbar button
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(searchInput).toHaveValue('');

    // Jurisdiction filter check
    fireEvent.click(screen.getByRole('combobox', { name: 'Jurisdiction' }));
    fireEvent.click(screen.getByRole('option', { name: 'NDMC' }));
    expect(
      within(screen.getByTestId('table-scroll-my_reports')).getByText(/राजीव चौक/),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('table-scroll-my_reports')).queryByText(/Hauz Khas/),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));

    // Switch to Followed / Confirmed Issues tab (Radix Tabs activates on mouseDown/focus)
    const followedTab = screen.getByRole('tab', {
      name: /Followed \/ Confirmed Issues/,
    });
    fireEvent.mouseDown(followedTab, { button: 0, ctrlKey: false });
    fireEvent.click(followedTab);
    const followedScroll = screen.getByTestId('table-scroll-followed');
    expect(followedScroll).toHaveAttribute('data-lenis-prevent');
    expect(within(followedScroll).getByText(/Saket Block J lane/)).toBeInTheDocument();
    expect(within(followedScroll).getByText(/Noida Sector 18 market/)).toBeInTheDocument();
  });

  it('renders zero-reports empty state, Devanagari lang="hi" matra protection, encoded /issues/[id] links, and full Hindi mode', () => {
    const emptyDto = createEmptyResidentDashboardDTO('Fresh Resident');
    const { unmount } = renderDashboard(emptyDto, 'en');

    const emptyMyReports = screen.getByTestId('empty-state-my_reports');
    expect(emptyMyReports).toHaveTextContent('No reports submitted yet');
    expect(
      within(emptyMyReports).getByRole('link', { name: 'Report Your First Issue' }),
    ).toHaveAttribute('href', '/report');

    unmount();

    renderDashboard(FIXTURE_DTO, 'hi');

    // Bilingual Hindi UI copy & localized masked actor
    expect(screen.getByText('वापस स्वागत है, Aarav Mehta')).toBeInTheDocument();
    expect(screen.getByText('निवासी')).toBeInTheDocument();
    expect(screen.getByText('दर्ज रिपोर्ट')).toBeInTheDocument();
    expect(screen.getByText('जुड़ी / पुष्ट समस्याएं')).toBeInTheDocument();
    expect(screen.getByText('सत्यापित निवासी')).toBeInTheDocument();

    // Devanagari title & summary carry lang="hi"
    const hiTableLinks = screen.getAllByRole('link', {
      name: 'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
    });
    expect(hiTableLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of hiTableLinks) {
      expect(link).toHaveAttribute('lang', 'hi');
      expect(link).toHaveAttribute('href', '/issues/iss_hi_002');
    }

    const hiSummary = screen.getByText('सड़क मरम्मत टीम को शिकायत सौंपी गई है।');
    expect(hiSummary).toHaveAttribute('lang', 'hi');

    // Verify all issue links resolve to /issues/<id>
    const tableRows = within(screen.getByTestId('table-scroll-my_reports')).getAllByRole('row');
    expect(within(tableRows[1]).getAllByRole('link')[0]).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/issues\/[a-zA-Z0-9_%-]+$/),
    );
  });

  it('distinguishes metric scopes with explicit labels and accessible tooltips in EN and HI without altering values', () => {
    const aaravScopedDto: ResidentDashboardDTO = {
      ...FIXTURE_DTO,
      kpis: {
        submitted: 20,
        linkedConfirmed: 21,
        inProgress: 7,
        resolved: 3,
      },
      impact: {
        canonicalIssuesLinked: 17,
        totalClusterEvidence: 46,
        duplicateReportsConsolidated: 29,
        clusterNoiseReductionPercent: 63,
        confirmationsAdded: 21,
      },
    };

    const { unmount } = renderDashboard(aaravScopedDto, 'en');

    // Values remain strictly distinct across scopes (never forced to match)
    expect(screen.getByTestId('kpi-value-submitted')).toHaveTextContent('20');
    expect(screen.getByTestId('kpi-value-linkedConfirmed')).toHaveTextContent('21');
    expect(screen.getByTestId('kpi-value-inProgress')).toHaveTextContent('7');
    expect(screen.getByTestId('kpi-value-resolved')).toHaveTextContent('3');
    expect(screen.getByTestId('impact-value-canonical')).toHaveTextContent('17');
    expect(screen.getByTestId('impact-value-evidence')).toHaveTextContent('46');
    expect(screen.getByTestId('impact-value-duplicates')).toHaveTextContent('29');
    expect(screen.getByTestId('impact-value-reduction')).toHaveTextContent('63%');

    // Explicit English KPI scope hints and info buttons
    expect(screen.getByTestId('kpi-hint-submitted')).toHaveTextContent(
      'Your own submitted reports',
    );
    expect(screen.getByTestId('kpi-hint-linkedConfirmed')).toHaveTextContent(
      'Unique canonical issues you confirmed',
    );
    expect(screen.getByTestId('kpi-hint-inProgress')).toHaveTextContent(
      'Across your reported & confirmed issues',
    );
    expect(screen.getByTestId('kpi-hint-resolved')).toHaveTextContent(
      'Across your reported & confirmed issues',
    );
    expect(screen.getByTestId('kpi-info-submitted')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('multiple submissions inside the same canonical issue'),
    );
    expect(screen.getByTestId('kpi-info-linkedConfirmed')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('May differ from Canonical Issues Linked'),
    );

    // Explicit English chart scope note, hints, and info buttons
    expect(screen.getByTestId('impact-scope-badge')).toHaveTextContent('Your Activity');
    expect(screen.getByTestId('impact-scope-note')).toHaveTextContent(
      /other residents.*corroborating reports.*not citywide Delhi NCR totals/i,
    );
    expect(screen.getByTestId('impact-hint-canonical')).toHaveTextContent(
      'Clusters with your reports',
    );
    expect(screen.getByTestId('impact-hint-evidence')).toHaveTextContent(
      'Yours + others in those clusters',
    );
    expect(screen.getByTestId('impact-hint-duplicates')).toHaveTextContent(
      'Extra reports merged into clusters',
    );
    expect(screen.getByTestId('impact-hint-reduction')).toHaveTextContent(
      'Your clusters only (not citywide)',
    );
    expect(screen.getByTestId('impact-info-evidence')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('corroborating reports filed by other residents'),
    );
    expect(screen.getByTestId('impact-info-reduction')).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Delhi NCR-wide landing metric'),
    );

    unmount();

    // Hindi locale renders localized scope labels and notes
    renderDashboard(aaravScopedDto, 'hi');
    expect(screen.getByTestId('kpi-hint-submitted')).toHaveTextContent(
      'आपकी अपनी दर्ज रिपोर्ट',
    );
    expect(screen.getByTestId('kpi-hint-linkedConfirmed')).toHaveTextContent(
      'आपकी पुष्ट अनूठी मुख्य समस्याएं',
    );
    expect(screen.getByTestId('impact-scope-badge')).toHaveTextContent('आपकी गतिविधि');
    expect(screen.getByTestId('impact-scope-note')).toHaveTextContent(
      'पूरे दिल्ली एनसीआर के कुल आँकड़े नहीं',
    );
    expect(screen.getByTestId('impact-hint-evidence')).toHaveTextContent(
      'इन क्लस्टर में आपकी + अन्य रिपोर्ट',
    );
    expect(screen.getByTestId('impact-hint-reduction')).toHaveTextContent(
      'केवल आपके क्लस्टर (शहरव्यापी नहीं)',
    );
  });
});
