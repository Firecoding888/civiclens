import { PublicHeader } from '@/components/layout/PublicHeader';
import { MapWorkspaceClient } from '@/components/map/MapWorkspaceClient';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';

export const dynamic = 'force-dynamic';

export default async function MapPage() {
  const { isDemoMode } = getActiveAdapterModes();
  const initialPayload = await getPorts().issues.listPublicMapIssues();

  return (
    <div className="flex h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main className="relative h-[calc(100vh-4rem)] min-h-[520px] w-full flex-1 overflow-x-clip">
        <MapWorkspaceClient
          initialPayload={initialPayload}
          isDemoMode={isDemoMode}
        />
      </main>
    </div>
  );
}
