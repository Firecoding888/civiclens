import { DesignSystemSandbox } from '@/components/design-system/DesignSystemSandbox';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getActiveAdapterModes } from '@/core/adapters';

export default async function DesignSystemPage() {
  const { isDemoMode } = getActiveAdapterModes();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main className="flex-1">
        <DesignSystemSandbox />
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
