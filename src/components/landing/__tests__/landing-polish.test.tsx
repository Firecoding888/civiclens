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
}));

vi.mock('gsap', () => ({
  default: {
    registerPlugin: hoisted.registerPlugin,
    to: hoisted.to,
    fromTo: hoisted.fromTo,
  },
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {},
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
  canonicalIssues: 22,
  totalEvidenceReports: 58,
  duplicatesConsolidated: 36,
  noiseReductionPercent: 62,
  activeWards: 12,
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

describe('Phase 12 landing polish', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    hoisted.to.mockClear();
    hoisted.fromTo.mockClear();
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

  it('renders hero eyebrow and single approved lg:text-[42px] exception on LandingSections', () => {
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
  });

  it('does not re-run GSAP count-up tween when toggling EN <-> HI on ImpactKpiBand', () => {
    render(
      <I18nProvider initialLocale="en">
        <LocaleSwitchButton />
        <ImpactKpiBand stats={STATS} />
      </I18nProvider>,
    );

    // Initial mount animates 4 KPI counters once.
    expect(hoisted.to).toHaveBeenCalledTimes(4);
    expect(screen.getByText('62%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch Locale' }));

    // Locale switch must NOT trigger additional count-up tweens or reset digits.
    expect(hoisted.to).toHaveBeenCalledTimes(4);
    expect(screen.getByText('62%')).toBeInTheDocument();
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
