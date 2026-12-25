import { SignInClient } from '@/components/auth/SignInClient';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getActiveAdapterModes } from '@/core/adapters';
import { sanitizeNextPath } from '@/core/domain/auth';
import { getPublicCognitoConfig } from '@/lib/auth/cognito-server';

interface SignInPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const [{ authMode, isDemoMode }, params] = await Promise.all([
    Promise.resolve(getActiveAdapterModes()),
    searchParams,
  ]);

  const rawNext = typeof params.next === 'string' ? params.next : null;
  const safeNext = sanitizeNextPath(rawNext, '') || null;

  const publicCognitoConfig =
    authMode === 'cognito' ? getPublicCognitoConfig() : null;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="civic-hero-backdrop flex-1 px-4 py-10 md:px-6 md:py-16 lg:px-8 focus:outline-none">
        <SignInClient
          authMode={authMode}
          publicCognitoConfig={publicCognitoConfig}
          nextPath={safeNext}
        />
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
