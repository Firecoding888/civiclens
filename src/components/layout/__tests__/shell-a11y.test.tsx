import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { AuthSessionProvider } from '@/components/providers/AuthSessionProvider';
import { ModalScrollLockProvider } from '@/components/providers/ModalScrollLockProvider';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

let mockPathname = '/map';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderWithProviders(
  ui: React.ReactElement,
  locale: 'en' | 'hi' = 'en',
) {
  return render(
    <I18nProvider initialLocale={locale}>
      <AuthSessionProvider initialUser={null} authMode="local">
        <ModalScrollLockProvider>{ui}</ModalScrollLockProvider>
      </AuthSessionProvider>
    </I18nProvider>,
  );
}

describe('Shell accessibility (skip link & active route)', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockPathname = '/map';
  });

  it('renders skip-to-content link and aria-current="page" on active PublicHeader route (EN)', () => {
    renderWithProviders(<PublicHeader />, 'en');

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const mapLink = screen.getByRole('link', { name: 'Map' });
    expect(mapLink).toHaveAttribute('aria-current', 'page');

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' });
    expect(dashboardLink).not.toHaveAttribute('aria-current');
  });

  it('renders localized Hindi skip link in PublicHeader and marks nested routes active', () => {
    mockPathname = '/dashboard/overview';
    renderWithProviders(<PublicHeader />, 'hi');

    const skipLink = screen.getByRole('link', { name: 'मुख्य सामग्री पर जाएं' });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(skipLink).toHaveAttribute('lang', 'hi');

    const dashboardLink = screen.getByRole('link', { name: 'डैशबोर्ड' });
    expect(dashboardLink).toHaveAttribute('aria-current', 'page');
  });

  it('renders skip-to-content link targeting #main-content in DashboardShell', () => {
    mockPathname = '/dashboard';
    renderWithProviders(
      <DashboardShell isDemoMode activePath="/dashboard" pageTitle="Dashboard">
        <p>Workspace body</p>
      </DashboardShell>,
      'en',
    );

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('uses floating rounded inset styling on DashboardShell desktop sidebar and shared SheetContent', () => {
    mockPathname = '/dashboard';
    renderWithProviders(
      <DashboardShell isDemoMode activePath="/dashboard" pageTitle="Dashboard">
        <p>Workspace body</p>
      </DashboardShell>,
      'en',
    );

    const sidebar = screen.getByTestId('dashboard-floating-sidebar');
    expect(sidebar.className).toContain('lg:my-3');
    expect(sidebar.className).toContain('lg:ml-3');
    expect(sidebar.className).toContain('lg:rounded-[var(--radius-float)]');
    expect(sidebar.className).toContain('shadow-[var(--shadow-panel)]');

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' }),
    );
    const drawer = screen.getByRole('dialog');
    expect(drawer.className).toContain('data-[side=left]:sm:inset-y-3');
    expect(drawer.className).toContain('data-[side=left]:sm:left-3');
    expect(drawer.className).toContain(
      'data-[side=left]:sm:rounded-[var(--radius-panel)]',
    );
    expect(drawer.className).toContain(
      'data-[side=right]:sm:rounded-[var(--radius-panel)]',
    );
    expect(drawer.className).toContain('shadow-[var(--shadow-panel)]');
  });

  it('omits Design System links from PublicHeader (desktop & mobile) and PublicFooter', () => {
    renderWithProviders(
      <>
        <PublicHeader />
        <PublicFooter isDemoMode={false} />
      </>,
      'en',
    );

    expect(
      screen.queryByRole('link', { name: /design system/i }),
    ).not.toBeInTheDocument();
    expect(
      document.querySelectorAll('a[href="/design-system"]'),
    ).toHaveLength(0);

    // Open mobile navigation sheet and verify absence there too.
    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' }),
    );
    expect(
      screen.queryByRole('link', { name: /design system/i }),
    ).not.toBeInTheDocument();
    expect(
      document.querySelectorAll('a[href="/design-system"]'),
    ).toHaveLength(0);
  });

  it.each([
    { activePath: '/dashboard', expectedActiveLabel: 'Dashboard' },
    { activePath: '/moderator', expectedActiveLabel: 'Moderator' },
  ])(
    'omits Design System links from DashboardShell sidebar & mobile drawer ($activePath)',
    ({ activePath, expectedActiveLabel }) => {
      mockPathname = activePath;
      renderWithProviders(
        <DashboardShell
          isDemoMode={false}
          activePath={activePath}
          pageTitle={expectedActiveLabel}
        >
          <p>Authenticated content</p>
        </DashboardShell>,
        'en',
      );

      expect(
        screen.queryByRole('link', { name: /design system/i }),
      ).not.toBeInTheDocument();
      expect(
        document.querySelectorAll('a[href="/design-system"]'),
      ).toHaveLength(0);

      expect(
        screen.getByRole('link', { name: expectedActiveLabel }),
      ).toHaveAttribute('aria-current', 'page');

      // Open mobile drawer and verify absence there too.
      fireEvent.click(
        screen.getByRole('button', { name: 'Open navigation menu' }),
      );
      expect(
        screen.queryByRole('link', { name: /design system/i }),
      ).not.toBeInTheDocument();
      expect(
        document.querySelectorAll('a[href="/design-system"]'),
      ).toHaveLength(0);
    },
  );
});
