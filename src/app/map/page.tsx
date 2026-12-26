import { PublicHeader } from '@/components/layout/PublicHeader';
import { MapWorkspaceClient } from '@/components/map/MapWorkspaceClient';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { SafeIdSchema } from '@/core/domain/types';

export const dynamic = 'force-dynamic';

export default async function MapPage({
  searchParams,
}: {
  searchParams?: Promise<{ focus?: string | string[] }>;
}) {
  const { isDemoMode } = getActiveAdapterModes();
  const initialPayload = await getPorts().issues.listPublicMapIssues();
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawFocus =
    typeof resolvedParams?.focus === 'string'
      ? resolvedParams.focus
      : undefined;
  const parsedFocus = rawFocus ? SafeIdSchema.safeParse(rawFocus) : null;
  const focusIssueId = parsedFocus?.success ? parsedFocus.data : null;

  return (
    <div className="flex h-screen flex-col overflow-x-clip bg-muted/30">
      <PublicHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="relative h-[calc(100vh-4rem)] min-h-[520px] w-full flex-1 overflow-x-clip focus:outline-none md:p-3"
      >
        <MapWorkspaceClient
          initialPayload={initialPayload}
          isDemoMode={isDemoMode}
          focusIssueId={focusIssueId}
        />
      </main>
    </div>
  );
}
