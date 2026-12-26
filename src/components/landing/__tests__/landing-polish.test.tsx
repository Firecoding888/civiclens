import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroConvergencePreview } from '@/components/landing/HeroConvergencePreview';
import { ImpactKpiBand } from '@/components/landing/ImpactKpiBand';
import { LandingSections } from '@/components/landing/LandingSections';
import type { ImpactStats, SampleIssue } from '@/core/domain/types';
import { I18nProvider, useI18n } from '@/lib/i18n/I18nProvider';

const hoisted = vi.hoisted(() => ({
  to: vi.fn(),
  fromTo: vi.fn(),
  registerPlugin: vi.fn(),
  scrollTriggerCreate: vi.fn(),
  lastOnEnter: null as null | (() => void),
}));

vi.mock('gsap', () => ({
  default: {
    registerPlugin: hoisted.registerPlugin,
    to: hoisted.to,
    fromTo: hoisted.fromTo,
  },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: (config: { onEnter?: () => void }) => {
      hoisted.scrollTriggerCreate(config);
      hoisted.lastOnEnter = config.onEnter ?? null;
      return { kill: vi.fn() };
    },
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const STATS: ImpactStats = {
  canonicalIssues: 21,
  totalEvidenceReports: 54,
  duplicatesConsolidated: 33,
  noiseReductionPercent: 61,
  activeWards: 12,
};

const ZERO_STATS: ImpactStats = {
  canonicalIssues: 0,
  totalEvidenceReports: 0,
  duplicatesConsolidated: 0,
  noiseReductionPercent: 0,
  activeWards: 0,
};

const SAMPLE_ISSUE: SampleIssue = {
  id: 'dl-rd-001',
  title: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
  category: 'pothole',
  status: 'in_progress',
  severity: 4,
  areaLabel: 'Connaught Place',
  wardZone: 'Ward 144 · Central Zone',
  jurisdiction: 'NDMC',
  language: 'en',
  evidenceCount: 3,
  confirmCount: 7,
  updatedAtIso: '2026-12-24T10:00:00.000Z',
  snippets: [
    {
      id: 's1',
      authorLabel: 'Resident A',
      language: 'en',
      text: 'Large pothole outside Rajiv Chowk Gate 4.',
      submittedAgoLabel: '2h ago',
    },
    {
      id: 's2',
      authorLabel: 'Resident B',
      language: 'hi',
      text: 'राजीव चौक गेट 4 के बाहर बहुत बड़ा गड्ढा है।',
      submittedAgoLabel: '1h ago',
    },
    {
      id: 's3',
      authorLabel: 'Resident C',
      language: 'hinglish',
      text: 'Gate 4 ke paas deep gaddha, paani bhar gaya.',
      submittedAgoLabel: '30m ago',
    },
  ],
};

function LocaleSwitchButton() {
  const { locale, setLocale } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
    >
      Switch Locale
    </button>
  );
}

describe('Phase 12 landing polish & ImpactKpiBand regression guards', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    hoisted.to.mockClear();
    hoisted.fromTo.mockClear();
    hoisted.scrollTriggerCreate.mockClear();
    hoisted.lastOnEnter = null;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('renders hero eyebrow, approved lg:text-[42px] exception, and matching authoritative stats', () => {
    render(
      <I18nProvider initialLocale="en">
        <LandingSections
          stats={STATS}
          convergenceIssue={SAMPLE_ISSUE}
          sampleIssues={[SAMPLE_ISSUE]}
        />
      </I18nProvider>,
    );

    expect(
      screen.getByText('Delhi NCR · Evidence-to-Accountability'),
    ).toBeInTheDocument();

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.className).toContain('text-[36px]');
    expect(h1.className).toContain('lg:text-[42px]');

    // Before ScrollTrigger enters viewport, KPI cards MUST display exact real values — never 0.
    expect(screen.getByTestId('impact-kpi-canonicalIssues')).toHaveTextContent('21');
    expect(screen.getByTestId('impact-kpi-totalEvidenceReports')).toHaveTextContent('54');
    expect(screen.getByTestId('impact-kpi-noiseReductionPercent')).toHaveTextContent('61%');
    expect(screen.getByTestId('impact-kpi-activeWards')).toHaveTextContent('12');
    expect(hoisted.to).not.toHaveBeenCalled();
  });

  it('runs count-up only on ScrollTrigger enter and does not re-trigger on EN <-> HI toggle', () => {
    render(
      <I18nProvider initialLocale="en">
        <LocaleSwitchButton />
        <ImpactKpiBand stats={STATS} />
      </I18nProvider>,
    );

    // Not yet entered: real values shown, no GSAP tween started.
    expect(screen.getByTestId('impact-kpi-noiseReductionPercent')).toHaveTextContent('61%');
    expect(hoisted.scrollTriggerCreate).toHaveBeenCalledTimes(1);
    expect(hoisted.to).not.toHaveBeenCalled();

    // Entering viewport triggers the 4 counters once.
    hoisted.lastOnEnter?.();
    expect(hoisted.to).toHaveBeenCalledTimes(4);

    // Switching locale must NOT re-trigger tweens or overwrite values with 0.
    fireEvent.click(screen.getByRole('button', { name: 'Switch Locale' }));
    expect(hoisted.to).toHaveBeenCalledTimes(4);
    expect(screen.getByTestId('impact-kpi-noiseReductionPercent')).toHaveTextContent('61%');
  });

  it('displays final authoritative values immediately when prefers-reduced-motion matches', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    render(
      <I18nProvider initialLocale="en">
        <ImpactKpiBand stats={STATS} />
      </I18nProvider>,
    );

    expect(hoisted.scrollTriggerCreate).not.toHaveBeenCalled();
    expect(hoisted.to).not.toHaveBeenCalled();
    expect(screen.getByTestId('impact-kpi-canonicalIssues')).toHaveTextContent('21');
    expect(screen.getByTestId('impact-kpi-totalEvidenceReports')).toHaveTextContent('54');
    expect(screen.getByTestId('impact-kpi-noiseReductionPercent')).toHaveTextContent('61%');
    expect(screen.getByTestId('impact-kpi-activeWards')).toHaveTextContent('12');
  });

  it('distinguishes loading, zero-state, and error states cleanly', () => {
    const { rerender } = render(
      <I18nProvider initialLocale="en">
        <ImpactKpiBand stats={null} loading />
      </I18nProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');

    rerender(
      <I18nProvider initialLocale="en">
        <ImpactKpiBand stats={ZERO_STATS} />
      </I18nProvider>,
    );
    expect(screen.getByTestId('impact-empty-state')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(
      <I18nProvider initialLocale="en">
        <ImpactKpiBand stats={null} errorMessage="STATS_UNAVAILABLE" />
      </I18nProvider>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('impact-empty-state')).not.toBeInTheDocument();
  });

  it('updates active snippet selection cleanly in HeroConvergencePreview', () => {
    render(
      <I18nProvider initialLocale="en">
        <HeroConvergencePreview issue={SAMPLE_ISSUE} />
      </I18nProvider>,
    );

    const hindiSnippet = screen.getByRole('button', { name: /राजीव चौक गेट 4/ });
    expect(hindiSnippet).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(hindiSnippet);
    expect(hindiSnippet).toHaveAttribute('aria-pressed', 'true');
  });
});
