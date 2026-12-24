'use client';

import { TooltipProvider } from '@/components/ui/tooltip';
import type { PublicSessionUser } from '@/core/domain/auth';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import type { Locale } from '@/lib/i18n/config';
import { AuthSessionProvider, type AuthMode } from './AuthSessionProvider';
import { ModalScrollLockProvider } from './ModalScrollLockProvider';
import { SmoothScrollProvider } from './SmoothScrollProvider';

export interface ProvidersProps {
  initialLocale: Locale;
  initialSession?: PublicSessionUser | null;
  authMode?: AuthMode;
  children: React.ReactNode;
}

export function Providers({
  initialLocale,
  initialSession = null,
  authMode = 'local',
  children,
}: ProvidersProps) {
  return (
    <I18nProvider initialLocale={initialLocale}>
      <AuthSessionProvider initialUser={initialSession} authMode={authMode}>
        <SmoothScrollProvider>
          <ModalScrollLockProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          </ModalScrollLockProvider>
        </SmoothScrollProvider>
      </AuthSessionProvider>
    </I18nProvider>
  );
}
