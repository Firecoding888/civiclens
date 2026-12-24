'use client';

import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface LocalDemoPillProps {
  isDemoMode: boolean;
  className?: string;
}

export function LocalDemoPill({ isDemoMode, className }: LocalDemoPillProps) {
  const { t } = useI18n();

  if (!isDemoMode) {
    return null;
  }

  return (
    <span
      data-testid="local-demo-pill"
      className={cn(
        'inline-flex w-fit items-center gap-2 rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-[var(--civic-orange)]"
      />
      <span>{t.footer.localDemoMode}</span>
    </span>
  );
}
