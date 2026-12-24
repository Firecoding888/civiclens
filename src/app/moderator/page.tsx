import { DashboardShell } from '@/components/layout/DashboardShell';
import { PhasePreviewCard } from '@/components/preview/PhasePreviewCard';
import { getActiveAdapterModes } from '@/core/adapters';

export default async function ModeratorPreviewPage() {
  const { isDemoMode } = getActiveAdapterModes();

  return (
    <DashboardShell isDemoMode={isDemoMode} activePath="/moderator">
      <PhasePreviewCard routeKey="moderator" />
    </DashboardShell>
  );
}
