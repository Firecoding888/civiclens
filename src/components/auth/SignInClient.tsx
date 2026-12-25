'use client';

import {
  ArrowRightIcon,
  InfoIcon,
  Loader2Icon,
  ShieldCheckIcon,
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
} from '@/core/domain/auth';
import {
  CALLOUT_BANNER_STYLES,
  ROLE_BADGE_STYLES,
} from '@/lib/civic-styles';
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

  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');

  const [confirmCode, setConfirmCode] = useState('');

  const [submittingForm, setSubmittingForm] = useState(false);
  const [loadingPersona, setLoadingPersona] = useState<DemoPersonaKey | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLocalMode = authMode === 'local';
  const cognitoReady = authMode === 'cognito' && publicCognitoConfig !== null;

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

  const headingLeadClass = locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]';

  return (
    <div
      className={cn(
        'mx-auto w-full',
        isLocalMode ? 'grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2' : 'max-w-md',
      )}
    >
      <section
        className={cn(
          'rounded-2xl border border-border bg-card p-6 md:p-8 shadow-[var(--shadow-card-hover)]',
          isLocalMode && 'bg-card/90',
        )}
      >
        <div className="mb-6 space-y-2">
          <h1
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              headingLeadClass,
            )}
          >
            {confirmMode ? t.auth.confirmHeading : t.auth.signInTitle}
          </h1>
          <p className="text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {confirmMode ? t.auth.confirmSubheading : t.auth.signInSubtitle}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className={cn(
              'mb-4 rounded-xl border px-4 py-3 text-[14px] leading-[1.5] font-normal',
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
              'mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-[14px] leading-[1.5] font-normal',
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
            className={cn(
              'mb-5 flex items-start gap-2 rounded-xl border px-4 py-3 text-[14px] leading-[1.5] font-normal',
              CALLOUT_BANNER_STYLES.info,
            )}
          >
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t.auth.localAuthNotice}</span>
          </div>
        )}

        {confirmMode ? (
          <form onSubmit={handleCognitoConfirm} className="space-y-4">
            <div className="space-y-2">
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
                className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal tabular-nums"
              />
            </div>

            <Button
              type="submit"
              disabled={!cognitoReady || submittingForm}
              className="min-h-12 w-full rounded-xl bg-primary text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              {submittingForm && (
                <Loader2Icon
                  aria-hidden="true"
                  className="mr-2 size-4 animate-spin"
                />
              )}
              {t.auth.confirmButton}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmMode(false);
                setErrorMessage(null);
              }}
              className="min-h-12 w-full rounded-xl text-[14px] leading-[1.5] font-semibold"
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
            className="w-full"
          >
            <TabsList className="mb-6 grid h-auto w-full grid-cols-2 rounded-xl bg-muted p-1">
              <TabsTrigger
                value="sign-in"
                className="min-h-12 md:min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                {t.auth.tabSignIn}
              </TabsTrigger>
              <TabsTrigger
                value="sign-up"
                className="min-h-12 md:min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                {t.auth.tabSignUp}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in">
              <form
                onSubmit={handleCognitoSignIn}
                className={cn('space-y-4', isLocalMode && 'opacity-70')}
              >
                <div className="space-y-2">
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
                    className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="signin-password"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <Input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    disabled={isLocalMode || !cognitoReady}
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isLocalMode || !cognitoReady || submittingForm}
                  className="min-h-12 w-full rounded-xl bg-primary text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  {submittingForm && (
                    <Loader2Icon
                      aria-hidden="true"
                      className="mr-2 size-4 animate-spin"
                    />
                  )}
                  {t.auth.signInButton}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="sign-up">
              <form
                onSubmit={handleCognitoSignUp}
                className={cn('space-y-4', isLocalMode && 'opacity-70')}
              >
                <div className="space-y-2">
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
                    className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal"
                  />
                </div>

                <div className="space-y-2">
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
                    className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="signup-password"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    disabled={isLocalMode || !cognitoReady}
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="min-h-12 rounded-xl text-[16px] leading-[1.5] font-normal"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isLocalMode || !cognitoReady || submittingForm}
                  className="min-h-12 w-full rounded-xl bg-primary text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  {submittingForm && (
                    <Loader2Icon
                      aria-hidden="true"
                      className="mr-2 size-4 animate-spin"
                    />
                  )}
                  {t.auth.signUpButton}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </section>

      {isLocalMode && (
        <section
          aria-labelledby="demo-personas-heading"
          data-testid="demo-personas-panel"
          className="rounded-2xl border border-[var(--mint-border)] bg-gradient-to-b from-[var(--mint)]/85 to-[var(--mint)]/45 p-6 md:p-8 shadow-[var(--shadow-card-hover)]"
        >
          <div className="mb-6 space-y-3">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
              <ShieldCheckIcon aria-hidden="true" className="size-4 shrink-0" />
              <span>{t.auth.personasBadge}</span>
            </span>

            <h2
              id="demo-personas-heading"
              className={cn(
                'font-display text-[24px] font-semibold text-foreground',
                headingLeadClass,
              )}
            >
              {t.auth.personasHeading}
            </h2>

            <p className="text-[16px] leading-[1.6] font-normal text-muted-foreground">
              {t.auth.personasSubheading}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {LOCAL_DEMO_PERSONAS.map((persona) => {
              const isSubmittingThis = loadingPersona === persona.key;
              const badgeLabel =
                locale === 'hi' ? persona.badgeLabelHi : persona.badgeLabelEn;
              const summary =
                locale === 'hi' ? persona.summaryHi : persona.summaryEn;

              return (
                <button
                  key={persona.key}
                  type="button"
                  disabled={loadingPersona !== null}
                  onClick={() =>
                    handlePersonaSignIn(persona.key, persona.defaultRedirect)
                  }
                  data-testid={`persona-card-${persona.key}`}
                  className="group flex min-h-12 w-full flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-left shadow-[var(--shadow-card)] transition-[border-color,box-shadow,transform] duration-200 hover:border-primary/40 hover:shadow-[var(--shadow-card-hover)] motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-70"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] leading-[1.5] font-semibold text-foreground">
                        {persona.displayName}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                          ROLE_BADGE_STYLES[persona.role],
                        )}
                      >
                        {badgeLabel}
                      </span>
                    </div>

                    {isSubmittingThis ? (
                      <Loader2Icon
                        aria-hidden="true"
                        className="size-4 shrink-0 animate-spin text-primary"
                      />
                    ) : (
                      <ArrowRightIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      />
                    )}
                  </div>

                  <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                    {summary}
                  </p>

                  <span className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] tabular-nums">
                    {isSubmittingThis
                      ? t.auth.redirectingNotice
                      : persona.defaultRedirect}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
