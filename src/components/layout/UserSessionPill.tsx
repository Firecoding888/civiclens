'use client';

import {
  ChevronDownIcon,
  EyeOffIcon,
  LogOutIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuthSession } from '@/components/providers/AuthSessionProvider';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { getRoleHomePath } from '@/core/domain/auth';
import { ROLE_BADGE_STYLES } from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface UserSessionPillProps {
  className?: string;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'right' | 'bottom' | 'left';
  variant?: 'header' | 'sidebar';
  onActionComplete?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function UserSessionPill({
  className,
  align = 'end',
  side = 'bottom',
  variant = 'header',
  onActionComplete,
}: UserSessionPillProps) {
  const router = useRouter();
  const { user, authMode, setUser, updateHideNamePubliclyLocally } =
    useAuthSession();
  const { t } = useI18n();

  const [open, setOpen] = useState(false);
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) {
    return null;
  }

  const roleLabel = t.auth.roles[user.role];
  const roleBadgeClass = ROLE_BADGE_STYLES[user.role];
  const workspaceHref = getRoleHomePath(user.role);
  const publicPreview = user.hideNamePublicly
    ? t.auth.verifiedResident
    : user.displayName;

  async function handleToggleHideName() {
    if (!user || updatingPrivacy) {
      return;
    }

    const next = !user.hideNamePublicly;
    setUpdatingPrivacy(true);
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hideNamePublicly: next }),
      });

      if (!response.ok) {
        toast.error(t.auth.privacyError);
        return;
      }

      const data = (await response.json()) as { hideNamePublicly?: boolean };
      const saved =
        typeof data.hideNamePublicly === 'boolean'
          ? data.hideNamePublicly
          : next;
      updateHideNamePubliclyLocally(saved);
      toast.success(t.auth.privacySaved);
      router.refresh();
    } catch {
      toast.error(t.auth.privacyError);
    } finally {
      setUpdatingPrivacy(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) {
      return;
    }

    setSigningOut(true);
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
      });

      if (authMode === 'cognito') {
        try {
          const { signOut } = await import('aws-amplify/auth');
          await signOut();
        } catch {
          // Proceed with clearing client state even if Cognito remote sign-out fails.
        }
      }

      setUser(null);
      setOpen(false);
      onActionComplete?.();
      router.push('/');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {variant === 'sidebar' ? (
          <button
            type="button"
            aria-label={t.auth.accountMenuLabel}
            data-testid="user-session-pill"
            className={cn(
              'flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/12 bg-white/8 px-3 py-2.5 text-left transition-colors hover:bg-white/14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/90 focus-visible:ring-offset-2 focus-visible:ring-offset-foreground',
              className,
            )}
          >
            <span
              aria-hidden="true"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--mint)] text-[14px] leading-none font-semibold text-foreground"
            >
              {getInitials(user.displayName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] leading-[1.35] font-semibold text-card">
                {user.displayName}
              </span>
              <span className="block truncate text-[14px] leading-[1.35] font-normal text-white/75">
                {roleLabel}
              </span>
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-white/70"
            />
          </button>
        ) : (
          <button
            type="button"
            aria-label={t.auth.accountMenuLabel}
            data-testid="user-session-pill"
            className={cn(
              'inline-flex min-h-12 md:min-h-9 max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground shadow-[var(--shadow-card)] transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              className,
            )}
          >
            <span className="max-w-[100px] sm:max-w-[140px] truncate leading-[1.5]">
              {user.displayName}
            </span>
            <span
              className={cn(
                'hidden sm:inline-flex items-center rounded-full border px-2 py-0.5 text-[14px] leading-[1.5] font-semibold',
                roleBadgeClass,
              )}
            >
              {roleLabel}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        align={align}
        side={side}
        sideOffset={8}
        data-lenis-prevent
        className="w-72 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card-hover)]"
      >
        <div className="space-y-4">
          <div className="space-y-2 border-b border-border pb-3">
            <p className="truncate text-[16px] leading-[1.5] font-semibold text-foreground">
              {user.displayName}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                  roleBadgeClass,
                )}
              >
                {roleLabel}
              </span>
              {user.isDemoPersona && (
                <span className="inline-flex items-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
                  {t.auth.demoPersonaTag}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background p-3">
            <button
              type="button"
              role="switch"
              aria-checked={user.hideNamePublicly}
              disabled={updatingPrivacy}
              onClick={handleToggleHideName}
              data-testid="hide-name-toggle"
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <span className="flex items-center gap-2 text-[14px] leading-[1.5] font-semibold text-foreground">
                <EyeOffIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span>{t.auth.hideNamePublicly}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors',
                  user.hideNamePublicly
                    ? 'border-primary bg-primary'
                    : 'border-border bg-muted',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-4 rounded-full bg-card transition-transform',
                    user.hideNamePublicly ? 'translate-x-6' : 'translate-x-1',
                  )}
                />
              </span>
            </button>

            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.auth.hideNameDescription}
            </p>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-normal text-[var(--mint-ink)]">
                <ShieldCheckIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{t.auth.publicLabelPreview}</span>
              </span>
              <span
                data-testid="public-label-preview"
                className="truncate text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]"
              >
                {publicPreview}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              asChild
              variant="secondary"
              className="min-h-12 md:min-h-9 w-full justify-center rounded-xl text-[14px] leading-[1.5] font-semibold"
            >
              <Link
                href={workspaceHref}
                onClick={() => {
                  setOpen(false);
                  onActionComplete?.();
                }}
              >
                {t.auth.goToWorkspace}
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={signingOut}
              onClick={handleSignOut}
              data-testid="sign-out-button"
              className="min-h-12 md:min-h-9 w-full justify-center gap-2 rounded-xl text-[14px] leading-[1.5] font-semibold"
            >
              <LogOutIcon aria-hidden="true" className="size-4" />
              <span>{signingOut ? t.auth.signingOut : t.auth.signOut}</span>
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
