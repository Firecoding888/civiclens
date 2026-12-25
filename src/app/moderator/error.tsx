'use client';

import {
  AlertTriangleIcon,
  LayoutDashboardIcon,
  RotateCcwIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface ModeratorErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ModeratorError({ reset }: ModeratorErrorProps) {
  const { locale, t } = useI18n();
  const isHi = locale === 'hi';

  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center p-4 md:p-6 lg:p-8">
      <div
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-destructive/25 bg-[var(--status-error-bg)] p-8 text-center"
      >
        <div className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full border border-destructive/25 bg-card text-destructive">
          <AlertTriangleIcon aria-hidden="true" className="size-6" />
        </div>
        <h1
          lang={isHi ? 'hi' : undefined}
          className={cn(
            'font-display text-[24px] font-semibold text-destructive',
            isHi ? 'leading-[1.5]' : 'leading-[1.3]',
          )}
        >
          {t.moderator.errorHeading}
        </h1>
        <p
          lang={isHi ? 'hi' : undefined}
          className="mt-2 text-[16px] leading-[1.6] font-normal text-foreground"
        >
          {t.moderator.errorBody}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            type="button"
            onClick={reset}
            className="min-h-12 rounded-xl bg-destructive px-6 text-[14px] leading-[1.5] font-semibold text-destructive-foreground hover:bg-destructive/90"
          >
            <RotateCcwIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.retryCta}</span>
          </Button>
          <Button
            asChild
            variant="outline"
            className="min-h-12 rounded-xl bg-card px-6 text-[14px] leading-[1.5] font-semibold"
          >
            <Link href="/dashboard">
              <LayoutDashboardIcon aria-hidden="true" className="size-4" />
              <span>{t.moderator.backToDashboardCta}</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
