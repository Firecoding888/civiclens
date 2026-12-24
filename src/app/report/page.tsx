import { DashboardShell } from '@/components/layout/DashboardShell';
import { PhasePreviewCard } from '@/components/preview/PhasePreviewCard';
import { getActiveAdapterModes } from '@/core/adapters';

export default async function ReportPreviewPage() {
  const { isDemoMode } = getActiveAdapterModes();

  return (
    <DashboardShell isDemoMode={isDemoMode} activePath="/report">
      <PhasePreviewCard routeKey="report" />
    </DashboardShell>
  );
}
