import { DashboardShell } from '@/components/layout/DashboardShell';
import { PhasePreviewCard } from '@/components/preview/PhasePreviewCard';
import { getActiveAdapterModes } from '@/core/adapters';

export default async function DashboardPreviewPage() {
  const { isDemoMode } = getActiveAdapterModes();

  return (
    <DashboardShell isDemoMode={isDemoMode} activePath="/dashboard">
      <PhasePreviewCard routeKey="dashboard" />
    </DashboardShell>
  );
}
