import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { CivicMapCanvasProps } from '@/components/map/CivicMapCanvas';
import { MapWorkspaceClient } from '@/components/map/MapWorkspaceClient';
import { ModalScrollLockProvider } from '@/components/providers/ModalScrollLockProvider';
import { createLocalIssueRepository } from '@/core/adapters/local';
import type { PublicMapPayload } from '@/core/domain/map-analytics';
import { I18nProvider, useI18n } from '@/lib/i18n/I18nProvider';

function MockCivicMapCanvas({
  featureCollection,
  selectedIssueId,
  showHeatmap,
  flyToTarget,
  onSelectIssue,
}: CivicMapCanvasProps) {
  const rd001 = featureCollection.features.find(
    (feature) => feature.properties.id === 'dl-rd-001',
  );

  return (
    <div
      data-testid="mock-civic-map"
      data-feature-count={String(featureCollection.features.length)}
      data-selected-id={selectedIssueId ?? ''}
      data-heatmap={String(showHeatmap)}
      data-flyto={
        flyToTarget
          ? `${flyToTarget.lng},${flyToTarget.lat},${flyToTarget.zoom}`
          : ''
      }
    >
      <button
        type="button"
        onClick={() => onSelectIssue(rd001 ?? null)}
      >
        Select dl-rd-001
      </button>
      <button
        type="button"
        onClick={() => onSelectIssue(null)}
      >
        Clear selection
      </button>
    </div>
  );
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock('next/dynamic', () => ({
  default: () => MockCivicMapCanvas,
}));

vi.mock('recharts', () => {
  const Passthrough = ({ children }: { children?: ReactNode }) => (
    <div data-testid="recharts-mock">{children}</div>
  );
  return {
    ResponsiveContainer: Passthrough,
    BarChart: Passthrough,
    Bar: () => null,
    Cell: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
  };
});

function LocaleSwitcher() {
  const { setLocale } = useI18n();
  return (
    <div>
      <button type="button" onClick={() => setLocale('hi')}>
        Switch to HI
      </button>
      <button type="button" onClick={() => setLocale('en')}>
        Switch to EN
      </button>
    </div>
  );
}

function renderWorkspace(
  payload: PublicMapPayload,
  options?: { isDemoMode?: boolean; forceFallbackList?: boolean },
) {
  return render(
    <I18nProvider initialLocale="en">
      <ModalScrollLockProvider>
        <LocaleSwitcher />
        <MapWorkspaceClient
          initialPayload={payload}
          isDemoMode={options?.isDemoMode ?? true}
          forceFallbackList={options?.forceFallbackList ?? false}
        />
      </ModalScrollLockProvider>
    </I18nProvider>,
  );
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query.includes('prefers-reduced-motion') ||
        (query.includes('min-width: 1024px') && window.innerWidth >= 1024),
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

let seedPayload: PublicMapPayload;

beforeEach(async () => {
  seedPayload = await createLocalIssueRepository().listPublicMapIssues();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('MapWorkspaceClient', () => {
  it('renders 21 active features with LocalDemoPill when isDemoMode is true and hides it when false', () => {
    const first = renderWorkspace(seedPayload, { isDemoMode: true });

    expect(screen.getAllByText('21 of 21 issues').length).toBeGreaterThan(0);
    expect(screen.getByTestId('local-demo-pill')).toBeInTheDocument();
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-feature-count',
      '21',
    );
    expect(
      seedPayload.features.some((f) => f.properties.id === 'dl-cp-004-merged'),
    ).toBe(false);

    first.unmount();

    renderWorkspace(seedPayload, { isDemoMode: false });
    expect(screen.queryByTestId('local-demo-pill')).not.toBeInTheDocument();
  });

  it('opens IssuePreviewCard for dl-rd-001 with distinct counts, NDMC advisory routing hint, SLA 24h, local SVG preview, and timeline link', () => {
    renderWorkspace(seedPayload);

    fireEvent.click(screen.getByRole('button', { name: 'Select dl-rd-001' }));

    const preview = screen.getByRole('region', {
      name: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
    });

    expect(preview).toBeInTheDocument();
    expect(within(preview).getByText('3')).toBeInTheDocument();
    expect(within(preview).getByText('8')).toBeInTheDocument();
    expect(within(preview).getByText('Advisory Routing Hint')).toBeInTheDocument();
    expect(within(preview).getByText('NDMC')).toBeInTheDocument();
    expect(within(preview).getByText(/24h/i)).toBeInTheDocument();

    const img = within(preview).getByRole('img', {
      name: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
    });
    expect(img).toHaveAttribute('src', '/seed-evidence/pothole-preview.svg');

    const timelineLink = within(preview).getByRole('link', {
      name: /View Evidence Timeline/i,
    });
    expect(timelineLink).toHaveAttribute('href', '/issues/dl-rd-001');
  });

  it('filters features accurately and Reset Filters restores all 21 issues', async () => {
    renderWorkspace(seedPayload);

    const categoryTrigger = screen.getByRole('combobox', { name: 'Category' });
    fireEvent.keyDown(categoryTrigger, { key: 'ArrowDown' });

    const waterOption = await screen.findByRole('option', {
      name: 'Water Leakage',
    });
    fireEvent.click(waterOption);

    await waitFor(() => {
      expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
        'data-feature-count',
        '3',
      );
    });
    expect(screen.getAllByText('3 of 21 issues').length).toBeGreaterThan(0);

    const resetButton = screen.getAllByRole('button', {
      name: 'Reset Filters',
    })[0];
    fireEvent.click(resetButton);

    await waitFor(() => {
      expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
        'data-feature-count',
        '21',
      );
    });
    expect(screen.getAllByText('21 of 21 issues').length).toBeGreaterThan(0);
  });

  it('renders MapFallbackList with working /issues/[id] links when forceFallbackList is true', () => {
    renderWorkspace(seedPayload, { forceFallbackList: true });

    expect(screen.queryByTestId('mock-civic-map')).not.toBeInTheDocument();
    expect(
      screen.getByText(/WebGL2 is unavailable in this browser/i),
    ).toBeInTheDocument();

    const links = screen.getAllByRole('link', {
      name: /View Evidence Timeline/i,
    });
    expect(links).toHaveLength(21);
    expect(links[0]).toHaveAttribute('href', '/issues/dl-rd-001');
  });

  it('opens AnalystDrawer with 61% KPI, merged exclusion copy, heatmap switch toggle, and hotspot flyTo', async () => {
    renderWorkspace(seedPayload);

    fireEvent.click(screen.getAllByRole('button', { name: 'Analytics' })[0]);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('61%')).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        /1 merged shadow cluster\(s\) excluded from active pins/i,
      ),
    ).toBeInTheDocument();

    const heatmapSwitch = within(dialog).getByRole('switch');
    expect(heatmapSwitch).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(heatmapSwitch);
    expect(heatmapSwitch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-heatmap',
      'true',
    );

    const hotspotBtn = within(dialog).getByRole('button', {
      name: /Lajpat Nagar/i,
    });
    fireEvent.click(hotspotBtn);

    const topHotspot = seedPayload.analytics.hotspots[0];
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-flyto',
      `${topHotspot.centroid[0]},${topHotspot.centroid[1]},13.8`,
    );
  });

  it('switches UI chrome cleanly to Hindi while preserving Western numerals (0-9)', async () => {
    renderWorkspace(seedPayload);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to HI' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select dl-rd-001' }));

    await waitFor(() => {
      expect(screen.getByText('सलाहकार रूटिंग संकेत')).toBeInTheDocument();
    });
    expect(screen.getAllByText('कुल 21 में से 21 समस्याएं').length).toBeGreaterThan(
      0,
    );

    const categoryTrigger = screen.getByRole('combobox', { name: 'श्रेणी' });
    fireEvent.keyDown(categoryTrigger, { key: 'ArrowDown' });
    const waterOption = await screen.findByRole('option', {
      name: 'पानी का रिसाव',
    });
    fireEvent.click(waterOption);

    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: 'फ़िल्टर रीसेट करें' }).length,
      ).toBeGreaterThan(0);
    });
  });

  it('keeps distinct desktop/mobile locality listbox IDs and triggers flyTo on desktop pointerdown + click', () => {
    renderWorkspace(seedPayload);

    const [desktopInput] = screen.getAllByRole('combobox', {
      name: 'Jump to locality',
    });
    const desktopControls = desktopInput.getAttribute('aria-controls');
    const [, mobileInput] = screen.getAllByRole('combobox', {
      name: 'Jump to locality',
    });
    const mobileControls = mobileInput.getAttribute('aria-controls');

    expect(desktopControls).toBeTruthy();
    expect(mobileControls).toBeTruthy();
    expect(desktopControls).not.toBe(mobileControls);

    fireEvent.focus(desktopInput);
    fireEvent.change(desktopInput, { target: { value: 'Connaught' } });

    const desktopListbox = document.getElementById(desktopControls!);
    expect(desktopListbox).toBeInTheDocument();

    const option = within(desktopListbox!).getByRole('option', {
      name: /Connaught Place/i,
    });
    // Simulate real browser pointerdown -> click sequence that previously closed desktop listbox prematurely
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-flyto',
      '77.2195,28.6328,14.5',
    );
  });

  it('uses fluid full-width responsive layout classes and 48x48 close button in AnalystDrawer', async () => {
    renderWorkspace(seedPayload);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to HI' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'विश्लेषण' })[0]);
    const dialog = await screen.findByRole('dialog');

    expect(dialog.className).toContain('data-[side=right]:w-full');
    expect(dialog.className).toContain('data-[side=right]:sm:max-w-[440px]');

    const closeBtn = within(dialog).getByRole('button', {
      name: 'विश्लेषण ड्रॉअर बंद करें',
    });
    expect(closeBtn.className).toContain('min-h-12');
    expect(closeBtn.className).toContain('min-w-12');
    expect(closeBtn.className).not.toContain('md:min-h-10');
    expect(closeBtn.className).not.toContain('md:min-w-10');

    expect(dialog.innerHTML).not.toContain('grid-cols-3');
    expect(dialog.innerHTML).not.toContain('grid-cols-4');
    expect(dialog.innerHTML).toContain('minmax(min(100%,116px),1fr)');
    expect(dialog.innerHTML).toContain('minmax(min(100%,72px),1fr)');

    await waitFor(() => {
      expect(within(dialog).getByText('डुप्लिकेट शोर में कमी')).toBeInTheDocument();
      expect(within(dialog).getByText('एकीकृत डुप्लिकेट')).toBeInTheDocument();
    });
  });

  it('renders rounded workspace frame and bilingual marker severity legend on map view, hiding legend in list view', () => {
    renderWorkspace(seedPayload);

    const frame = screen.getByTestId('map-workspace-frame');
    expect(frame.className).toContain('md:rounded-2xl');

    const toolbar = screen.getByTestId('map-filter-toolbar');
    expect(toolbar.className).toContain('civic-liquid-glass');
    expect(toolbar.className).toContain('rounded-[22px]');

    const legend = screen.getByTestId('map-marker-legend');
    expect(legend).toHaveAttribute('aria-label', 'Map marker legend');
    expect(legend).toHaveTextContent('S1–S3');
    expect(legend).toHaveTextContent('Resolved');

    // Switch to HI verifies localized legend
    fireEvent.click(screen.getByRole('button', { name: 'Switch to HI' }));
    expect(screen.getByTestId('map-marker-legend')).toHaveAttribute(
      'aria-label',
      'मैप मार्कर संकेत',
    );
    expect(screen.getByTestId('map-marker-legend')).toHaveTextContent('समाधान');

    // Switching to list view hides the map-only marker legend
    fireEvent.click(screen.getByRole('button', { name: 'सूची दृश्य' }));
    expect(screen.queryByTestId('map-marker-legend')).not.toBeInTheDocument();
  });

  it('shows live Intelligence Panel overview, filters by severity chip, flies to hotspot, transitions to detail view, and preserves single-font MapLibre glyph stack', async () => {
    const actualCanvas = await vi.importActual<
      typeof import('@/components/map/CivicMapCanvas')
    >('@/components/map/CivicMapCanvas');
    expect(actualCanvas.CLUSTER_COUNT_FONT).toEqual(['Noto Sans Bold']);

    renderWorkspace(seedPayload);

    const overview = screen.getByTestId('map-intelligence-overview');
    expect(within(overview).getByTestId('intel-kpi-open')).toHaveTextContent(
      String(seedPayload.analytics.openIssueCount),
    );
    expect(within(overview).getByTestId('intel-kpi-closed')).toHaveTextContent(
      String(seedPayload.analytics.closedIssueCount),
    );

    // Quick severity chip filters map count directly
    fireEvent.click(within(overview).getByRole('button', { name: 'S5' }));
    const s5Count = seedPayload.features.filter((f) => f.properties.severity >= 5).length;
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-feature-count',
      String(s5Count),
    );

    // Reset back to All via chip
    fireEvent.click(within(overview).getByRole('button', { name: 'All' }));
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-feature-count',
      String(seedPayload.features.length),
    );

    // Clicking an issue row switches Intelligence Panel to detail mode & flies map
    fireEvent.click(within(overview).getByTestId('intel-issue-row-dl-rd-001'));
    const detail = screen.getByTestId('map-intelligence-detail');
    expect(detail).toBeInTheDocument();
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-selected-id',
      'dl-rd-001',
    );
    expect(screen.getByTestId('mock-civic-map').getAttribute('data-flyto')).toContain('14.5');

    // Back to overview restores overview rail and clears selection
    fireEvent.click(within(detail).getByRole('button', { name: 'Back to overview' }));
    expect(screen.getByTestId('map-intelligence-overview')).toBeInTheDocument();
    expect(screen.getByTestId('mock-civic-map')).toHaveAttribute(
      'data-selected-id',
      '',
    );
  });
});
