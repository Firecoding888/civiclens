import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PhasePreviewCard } from '@/components/preview/PhasePreviewCard';
import { getActiveAdapterModes } from '@/core/adapters';

export default async function SignInPreviewPage() {
  const { isDemoMode } = getActiveAdapterModes();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main className="flex-1 px-4 md:px-6 lg:px-8">
        <PhasePreviewCard routeKey="signIn" />
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
