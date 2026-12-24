'use client';

import { TooltipProvider } from '@/components/ui/tooltip';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import type { Locale } from '@/lib/i18n/config';
import { ModalScrollLockProvider } from './ModalScrollLockProvider';
import { SmoothScrollProvider } from './SmoothScrollProvider';

export interface ProvidersProps {
  initialLocale: Locale;
  children: React.ReactNode;
}

export function Providers({ initialLocale, children }: ProvidersProps) {
  return (
    <I18nProvider initialLocale={initialLocale}>
      <SmoothScrollProvider>
        <ModalScrollLockProvider>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </ModalScrollLockProvider>
      </SmoothScrollProvider>
    </I18nProvider>
  );
}
