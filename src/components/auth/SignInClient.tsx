'use client';

import {
  BarChart3Icon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  Loader2Icon,
  ShieldCheckIcon,
  UserRoundIcon,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuthSession } from '@/components/providers/AuthSessionProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  getRoleHomePath,
  LOCAL_DEMO_PERSONAS,
  PublicSessionUserSchema,
  sanitizeNextPath,
  type DemoPersonaKey,
  type UserRole,
} from '@/core/domain/auth';
import { CALLOUT_BANNER_STYLES } from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface PublicCognitoClientConfig {
  userPoolId: string;
  userPoolClientId: string;
  region: string;
}

export interface SignInClientProps {
  authMode: 'local' | 'cognito';
  publicCognitoConfig: PublicCognitoClientConfig | null;
  nextPath?: string | null;
}

const ROLE_ICONS: Record<UserRole, LucideIcon> = {
  residents: UserRoundIcon,
  moderators: ShieldCheckIcon,
  analysts: BarChart3Icon,
};

const ROLE_ICON_TILE_STYLES: Record<UserRole, string> = {
  residents: 'bg-[var(--mint)] text-[var(--mint-ink)]',
  moderators:
    'bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  analysts: 'bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
};

const ROLE_CATEGORY_CHIP_STYLES: Record<UserRole, string> = {
  residents: 'bg-[var(--mint)] text-[var(--mint-ink)]',
  moderators:
    'bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  analysts: 'bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
};

let configuredUserPoolClientId: string | null = null;

export function SignInClient({
  authMode,
  publicCognitoConfig,
  nextPath = null,
}: SignInClientProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { setUser, refreshSession } = useAuthSession();

  const [activeTab, setActiveTab] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [confirmMode, setConfirmMode] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);

  const [confirmCode, setConfirmCode] = useState('');

  const [submittingForm, setSubmittingForm] = useState(false);
  const [loadingPersona, setLoadingPersona] = useState<DemoPersonaKey | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLocalMode = authMode === 'local';
  const cognitoReady = authMode === 'cognito' && publicCognitoConfig !== null;
  const isHi = locale === 'hi';

  useEffect(() => {
    if (
      authMode !== 'cognito' ||
      !publicCognitoConfig ||
      configuredUserPoolClientId === publicCognitoConfig.userPoolClientId
    ) {
      return;
    }

    let cancelled = false;
    void import('aws-amplify').then(({ Amplify }) => {
      if (cancelled) {
        return;
      }
      Amplify.configure(
        {
          Auth: {
            Cognito: {
              userPoolId: publicCognitoConfig.userPoolId,
              userPoolClientId: publicCognitoConfig.userPoolClientId,
            },
          },
        },
        { ssr: true },
      );
      configuredUserPoolClientId = publicCognitoConfig.userPoolClientId;
    });

    return () => {
      cancelled = true;
    };
  }, [authMode, publicCognitoConfig]);

  async function handleCognitoSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cognitoReady || submittingForm) {
      return;
    }

    setErrorMessage(null);
    setSubmittingForm(true);
    const email = signInEmail.trim();

    try {
      const { signIn, fetchAuthSession } = await import('aws-amplify/auth');
      const result = await signIn({
        username: email,
        password: signInPassword,
      });

      if (result.nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
        setPendingEmail(email);
        setConfirmMode(true);
        return;
      }

      const session = await fetchAuthSession();
      const rawGroups =
        session.tokens?.accessToken.payload['cognito:groups'];
      const groups = Array.isArray(rawGroups)
        ? rawGroups.filter((g): g is string => typeof g === 'string')
        : [];
      const destination = sanitizeNextPath(nextPath, getRoleHomePath(groups));

      await refreshSession();
      toast.success(t.auth.signedInNotice);
      router.push(destination);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : t.auth.genericError;
      setErrorMessage(message);
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handleCognitoSignUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cognitoReady || submittingForm) {
      return;
    }

    setErrorMessage(null);
    setSubmittingForm(true);
    const email = signUpEmail.trim();

    try {
      const { signUp } = await import('aws-amplify/auth');
      const result = await signUp({
        username: email,
        password: signUpPassword,
        options: {
          userAttributes: {
            email,
            name: signUpName.trim(),
          },
        },
      });

      if (result.nextStep?.signUpStep === 'CONFIRM_SIGN_UP') {
        setPendingEmail(email);
        setConfirmCode('');
        setConfirmMode(true);
        return;
      }

      toast.success(t.auth.signUpSuccessNotice);
      setSignInEmail(email);
      setActiveTab('sign-in');
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : t.auth.genericError;
      setErrorMessage(message);
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handleCognitoConfirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cognitoReady || submittingForm) {
      return;
    }

    setErrorMessage(null);
    setSubmittingForm(true);

    try {
      const { confirmSignUp } = await import('aws-amplify/auth');
      await confirmSignUp({
        username: pendingEmail,
        confirmationCode: confirmCode.trim(),
      });

      toast.success(t.auth.signUpSuccessNotice);
      setConfirmMode(false);
      setConfirmCode('');
      setSignInEmail(pendingEmail);
      setActiveTab('sign-in');
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : t.auth.genericError;
      setErrorMessage(message);
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handlePersonaSignIn(personaKey: DemoPersonaKey, fallback: string) {
    if (!isLocalMode || loadingPersona !== null) {
      return;
    }

    setErrorMessage(null);
    setLoadingPersona(personaKey);

    try {
      const payload: { persona: DemoPersonaKey; next?: string } = {
        persona: personaKey,
      };
      if (nextPath) {
        payload.next = nextPath;
      }

      const response = await fetch('/api/auth/persona', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setErrorMessage(t.auth.genericError);
        return;
      }

      const data = (await response.json()) as {
        user?: unknown;
        redirectTo?: string;
      };

      const parsedUser = PublicSessionUserSchema.safeParse(data.user);
      if (parsedUser.success) {
        setUser(parsedUser.data);
      }

      const destination = sanitizeNextPath(data.redirectTo, fallback);
      toast.success(t.auth.signedInNotice);
      router.push(destination);
      router.refresh();
    } catch {
      setErrorMessage(t.auth.genericError);
    } finally {
      setLoadingPersona(null);
    }
  }

  const headingLeadClass = isHi ? 'leading-[1.5]' : 'leading-[1.25]';
  const showPasswordLabel = isHi ? 'पासवर्ड दिखाएं' : 'Show password';
  const hidePasswordLabel = isHi ? 'पासवर्ड छिपाएं' : 'Hide password';

  return (
    <div
      className={cn(
        'mx-auto w-full min-w-0',
        isLocalMode
          ? 'grid max-w-5xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12'
          : 'max-w-md',
      )}
    >
      {/* Left: Auth Card */}
      <section
        className={cn(
          'min-w-0 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-card)] md:p-8',
          isLocalMode && 'lg:col-span-6',
        )}
      >
        <div className="mb-6 space-y-2">
          <h1
            className={cn(
              'font-display text-[24px] font-semibold text-foreground sm:text-[28px]',
              headingLeadClass,
            )}
          >
            {confirmMode ? t.auth.confirmHeading : t.auth.signInTitle}
          </h1>
          <p className="text-[15px] leading-[1.6] font-normal text-muted-foreground">
            {confirmMode ? t.auth.confirmSubheading : t.auth.signInSubtitle}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className={cn(
              'mb-5 rounded-xl border px-4 py-3 text-[14px] leading-[1.5] font-normal',
              CALLOUT_BANNER_STYLES.error,
            )}
          >
            {errorMessage}
          </div>
        )}

        {authMode === 'cognito' && !publicCognitoConfig && (
          <div
            role="status"
            className={cn(
              'mb-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[14px] leading-[1.5] font-normal',
              CALLOUT_BANNER_STYLES.warning,
            )}
          >
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t.auth.cognitoUnavailableNotice}</span>
          </div>
        )}

        {isLocalMode && (
          <div
            role="status"
            data-testid="local-auth-info-banner"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-border/80 bg-muted/40 px-3.5 py-2.5 text-[14px] leading-[1.5] font-normal text-muted-foreground"
          >
            <InfoIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground/80"
            />
            <span>{t.auth.localAuthNotice}</span>
          </div>
        )}

        {confirmMode ? (
          <form onSubmit={handleCognitoConfirm} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-code"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.auth.confirmCodeLabel}
              </label>
              <Input
                id="confirm-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder={t.auth.confirmCodePlaceholder}
                className="h-12 rounded-xl border-border bg-background/50 px-3.5 text-[16px] leading-[1.5] font-normal tabular-nums focus-visible:bg-card"
              />
            </div>

            <Button
              type="submit"
              disabled={!cognitoReady || submittingForm}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-[14px] leading-none font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
            >
              {submittingForm && (
                <Loader2Icon
                  aria-hidden="true"
                  className="size-4 shrink-0 animate-spin"
                />
              )}
              <span>{t.auth.confirmButton}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmMode(false);
                setErrorMessage(null);
              }}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl text-[14px] leading-none font-semibold"
            >
              {t.auth.backToSignIn}
            </Button>
          </form>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              setActiveTab(value as 'sign-in' | 'sign-up');
              setErrorMessage(null);
            }}
            className="w-full gap-0"
          >
            {/* Fixed equal-width segmented control overriding base TabsList h-8 */}
            <TabsList
              data-testid="auth-segmented-control"
              className="mb-6 grid h-12 w-full grid-cols-2 items-stretch gap-1 rounded-xl bg-muted p-1 group-data-horizontal/tabs:h-12"
            >
              <TabsTrigger
                value="sign-in"
                className="inline-flex h-full w-full items-center justify-center rounded-lg border-0 px-3 py-0 text-center text-[14px] leading-none font-semibold text-muted-foreground transition-[background-color,color,box-shadow] after:hidden hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[var(--shadow-card)]"
              >
                {t.auth.tabSignIn}
              </TabsTrigger>
              <TabsTrigger
                value="sign-up"
                className="inline-flex h-full w-full items-center justify-center rounded-lg border-0 px-3 py-0 text-center text-[14px] leading-none font-semibold text-muted-foreground transition-[background-color,color,box-shadow] after:hidden hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[var(--shadow-card)]"
              >
                {t.auth.tabSignUp}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in" className="mt-0">
              <form
                onSubmit={handleCognitoSignIn}
                className={cn('space-y-4', isLocalMode && 'opacity-70')}
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-email"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isLocalMode || !cognitoReady}
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="h-12 rounded-xl border-border bg-background/50 px-3.5 text-[15px] leading-[1.5] font-normal focus-visible:bg-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-password"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <div className="relative">
                    <Input
                      id="signin-password"
                      type={showSignInPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={isLocalMode || !cognitoReady}
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="h-12 rounded-xl border-border bg-background/50 pr-11 pl-3.5 text-[15px] leading-[1.5] font-normal focus-visible:bg-card"
                    />
                    <button
                      type="button"
                      disabled={isLocalMode || !cognitoReady}
                      onClick={() => setShowSignInPassword((prev) => !prev)}
                      aria-label={
                        showSignInPassword
                          ? hidePasswordLabel
                          : showPasswordLabel
                      }
                      aria-pressed={showSignInPassword}
                      className="absolute top-1/2 right-1.5 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
                    >
                      {showSignInPassword ? (
                        <EyeOffIcon aria-hidden="true" className="size-4" />
                      ) : (
                        <EyeIcon aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLocalMode || !cognitoReady || submittingForm}
                  className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-[14px] leading-none font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
                >
                  {submittingForm && (
                    <Loader2Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 animate-spin"
                    />
                  )}
                  <span>{t.auth.signInButton}</span>
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="sign-up" className="mt-0">
              <form
                onSubmit={handleCognitoSignUp}
                className={cn('space-y-4', isLocalMode && 'opacity-70')}
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-name"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.fullNameLabel}
                  </label>
                  <Input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    required
                    disabled={isLocalMode || !cognitoReady}
                    value={signUpName}
                    onChange={(e) => setSignUpName(e.target.value)}
                    placeholder={t.auth.fullNamePlaceholder}
                    className="h-12 rounded-xl border-border bg-background/50 px-3.5 text-[15px] leading-[1.5] font-normal focus-visible:bg-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-email"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isLocalMode || !cognitoReady}
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="h-12 rounded-xl border-border bg-background/50 px-3.5 text-[15px] leading-[1.5] font-normal focus-visible:bg-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-password"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <div className="relative">
                    <Input
                      id="signup-password"
                      type={showSignUpPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      disabled={isLocalMode || !cognitoReady}
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="h-12 rounded-xl border-border bg-background/50 pr-11 pl-3.5 text-[15px] leading-[1.5] font-normal focus-visible:bg-card"
                    />
                    <button
                      type="button"
                      disabled={isLocalMode || !cognitoReady}
                      onClick={() => setShowSignUpPassword((prev) => !prev)}
                      aria-label={
                        showSignUpPassword
                          ? hidePasswordLabel
                          : showPasswordLabel
                      }
                      aria-pressed={showSignUpPassword}
                      className="absolute top-1/2 right-1.5 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
                    >
                      {showSignUpPassword ? (
                        <EyeOffIcon aria-hidden="true" className="size-4" />
                      ) : (
                        <EyeIcon aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLocalMode || !cognitoReady || submittingForm}
                  className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-[14px] leading-none font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
                >
                  {submittingForm && (
                    <Loader2Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 animate-spin"
                    />
                  )}
                  <span>{t.auth.signUpButton}</span>
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </section>

      {/* Right: Quiet Editorial Demo Environment + Compact Persona Rows */}
      {isLocalMode && (
        <section
          aria-labelledby="demo-personas-heading"
          data-testid="demo-personas-panel"
          className="flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--mint-border)] bg-gradient-to-b from-[var(--mint)]/65 via-[var(--mint)]/35 to-card p-6 shadow-[var(--shadow-card)] md:p-8 lg:col-span-6"
        >
          <div>
            {/* Editorial Demo Environment eyebrow (replaces oversized shield pill) */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full bg-[var(--civic-orange)]"
              />
              <span className="text-[12px] leading-none font-semibold tracking-[0.08em] text-foreground/80 uppercase">
                {isHi ? 'डेमो वातावरण' : 'DEMO ENVIRONMENT'}
              </span>
              <span
                aria-hidden="true"
                className="text-[12px] leading-none text-muted-foreground/60"
              >
                ·
              </span>
              <span className="text-[12px] leading-none font-semibold text-muted-foreground">
                {t.auth.personasBadge}
              </span>
            </div>

            <div className="mb-6 space-y-2">
              <h2
                id="demo-personas-heading"
                className={cn(
                  'font-display text-[24px] font-semibold text-foreground sm:text-[28px]',
                  headingLeadClass,
                )}
              >
                {t.auth.personasHeading}
              </h2>

              <p className="text-[15px] leading-[1.6] font-normal text-muted-foreground">
                {t.auth.personasSubheading}
              </p>
            </div>

            {/* Compact polished horizontal persona rows inside one quiet card */}
            <div
              role="list"
              aria-label={t.auth.personasHeading}
              className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]"
            >
              {LOCAL_DEMO_PERSONAS.map((persona) => {
                const isSubmittingThis = loadingPersona === persona.key;
                const badgeLabel = isHi
                  ? persona.badgeLabelHi
                  : persona.badgeLabelEn;
                const summary = isHi ? persona.summaryHi : persona.summaryEn;
                const RoleIcon = ROLE_ICONS[persona.role];

                return (
                  <div key={persona.key} role="listitem">
                    <button
                      type="button"
                      disabled={loadingPersona !== null}
                      onClick={() =>
                        handlePersonaSignIn(
                          persona.key,
                          persona.defaultRedirect,
                        )
                      }
                      data-testid={`persona-card-${persona.key}`}
                      className="group flex min-h-16 w-full min-w-0 items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:opacity-65 sm:px-5 sm:py-4"
                    >
                      {/* Role-specific icon tile */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform motion-safe:group-hover:scale-[1.03]',
                          ROLE_ICON_TILE_STYLES[persona.role],
                        )}
                      >
                        <RoleIcon className="size-4.5" />
                      </span>

                      {/* Name + concise description */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="block truncate text-[15px] leading-[1.35] font-semibold text-foreground sm:text-[16px]">
                          {persona.displayName}
                        </span>
                        <p className="text-[14px] leading-[1.45] font-normal text-muted-foreground break-words">
                          {isSubmittingThis
                            ? t.auth.redirectingNotice
                            : summary}
                        </p>
                      </div>

                      {/* Subtle category chip + chevron (single accessible instance) */}
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          data-testid={`persona-chip-${persona.key}`}
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-1 text-[12px] leading-none font-semibold sm:px-2.5',
                            ROLE_CATEGORY_CHIP_STYLES[persona.role],
                          )}
                        >
                          {badgeLabel}
                        </span>
                        {isSubmittingThis ? (
                          <Loader2Icon
                            aria-hidden="true"
                            className="size-4 shrink-0 animate-spin text-foreground"
                          />
                        ) : (
                          <ChevronRightIcon
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground/75 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                          />
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-5 text-[13px] leading-[1.5] text-muted-foreground">
            {isHi
              ? 'हर पंक्ति पर क्लिक करने से आपको सीधे उस भूमिका के कार्यस्थान पर भेज दिया जाता है।'
              : 'Each row opens its seeded workspace directly — Resident (/dashboard), Moderator (/moderator), or Analyst (/map).'}
          </p>
        </section>
      )}
    </div>
  );
}
