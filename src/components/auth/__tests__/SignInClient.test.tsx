import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignInClient } from '@/components/auth/SignInClient';
import { AuthSessionProvider } from '@/components/providers/AuthSessionProvider';
import { I18nProvider } from '@/lib/i18n/I18nProvider';

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock('aws-amplify', () => ({
  Amplify: {
    configure: vi.fn(),
  },
}));

vi.mock('aws-amplify/auth', () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  confirmSignUp: vi.fn(),
  fetchAuthSession: vi.fn(),
}));

function renderSignIn(props: React.ComponentProps<typeof SignInClient>) {
  return render(
    <I18nProvider initialLocale="en">
      <AuthSessionProvider initialUser={null} authMode={props.authMode}>
        <SignInClient {...props} />
      </AuthSessionProvider>
    </I18nProvider>,
  );
}

describe('SignInClient', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    vi.restoreAllMocks();
  });

  it('renders Sign In / Sign Up tabs and all 3 Demo Persona cards in local mode, and posts to /api/auth/persona on click', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: {
            userId: '10000000-0000-4000-8000-000000000001',
            displayName: 'Aarav Mehta',
            role: 'residents',
            groups: ['residents'],
            hideNamePublicly: false,
            mode: 'local',
            isDemoPersona: true,
          },
          redirectTo: '/dashboard',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderSignIn({
      authMode: 'local',
      publicCognitoConfig: null,
      nextPath: null,
    });

    expect(screen.getByRole('tab', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Sign Up' })).toBeInTheDocument();
    expect(screen.getByTestId('demo-personas-panel')).toBeInTheDocument();
    expect(screen.getByText('Local Demo Only')).toBeInTheDocument();
    expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
    expect(screen.getByText('Priya Sharma')).toBeInTheDocument();
    expect(screen.getByText('Rohan Verma')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('persona-card-resident'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/persona',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ persona: 'resident' }),
        }),
      );
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it('completely hides Demo Persona cards in cognito mode and omits any role selector in Sign Up tab', () => {
    renderSignIn({
      authMode: 'cognito',
      publicCognitoConfig: {
        userPoolId: 'ap-south-1_TestPool',
        userPoolClientId: 'test-client-id',
        region: 'ap-south-1',
      },
      nextPath: null,
    });

    expect(screen.getByRole('tab', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Sign Up' })).toBeInTheDocument();

    expect(screen.queryByTestId('demo-personas-panel')).not.toBeInTheDocument();
    expect(screen.queryByText('Local Demo Only')).not.toBeInTheDocument();
    expect(screen.queryByText('Aarav Mehta')).not.toBeInTheDocument();
    expect(screen.queryByText('Priya Sharma')).not.toBeInTheDocument();
    expect(screen.queryByText('Rohan Verma')).not.toBeInTheDocument();

    // Switch to Sign Up tab and confirm no role picker exists
    fireEvent.click(screen.getByRole('tab', { name: 'Sign Up' }));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it('shows unavailable notice and disables submit when cognito config is missing', () => {
    renderSignIn({
      authMode: 'cognito',
      publicCognitoConfig: null,
      nextPath: null,
    });

    expect(screen.queryByTestId('demo-personas-panel')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Cognito configuration is currently unavailable/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled();
  });

  it('uses an equal-width centered segmented control and accessible horizontal persona list rows', () => {
    renderSignIn({
      authMode: 'local',
      publicCognitoConfig: null,
      nextPath: null,
    });

    // Segmented control overrides base TabsList h-8 and centers both equal-width triggers
    const segmented = screen.getByTestId('auth-segmented-control');
    expect(segmented.className).toContain('grid-cols-2');
    expect(segmented.className).toContain('group-data-horizontal/tabs:h-12');
    expect(segmented.className).toContain('h-12');

    const signInTab = screen.getByRole('tab', { name: 'Sign In' });
    const signUpTab = screen.getByRole('tab', { name: 'Sign Up' });
    for (const tab of [signInTab, signUpTab]) {
      expect(tab.className).toContain('items-center');
      expect(tab.className).toContain('justify-center');
      expect(tab.className).toContain('h-full');
      expect(tab.className).toContain('w-full');
    }

    // Primary Sign In button keeps clean centered flex layout without asymmetric mr-2
    const submitBtn = screen.getByRole('button', { name: 'Sign In' });
    expect(submitBtn.className).toContain('items-center');
    expect(submitBtn.className).toContain('justify-center');
    expect(submitBtn.className).toContain('h-12');

    // Demo Environment eyebrow replaces large shield pill; persona rows use accessible list structure
    expect(screen.getByText('DEMO ENVIRONMENT')).toBeInTheDocument();
    expect(screen.getByTestId('local-auth-info-banner')).toBeInTheDocument();

    const list = screen.getByRole('list', { name: 'One-Click Demo Personas' });
    const items = list.querySelectorAll('[role="listitem"]');
    expect(items).toHaveLength(3);

    const residentRow = screen.getByTestId('persona-card-resident');
    const moderatorRow = screen.getByTestId('persona-card-moderator');
    const analystRow = screen.getByTestId('persona-card-analyst');
    expect(residentRow).toHaveTextContent('Resident');
    expect(moderatorRow).toHaveTextContent('Moderator');
    expect(analystRow).toHaveTextContent('Analyst');
  });
});
