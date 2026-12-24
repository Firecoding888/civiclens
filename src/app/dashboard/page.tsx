import { redirect } from 'next/navigation';
import { ResidentDashboardClient } from '@/components/dashboard/ResidentDashboardClient';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { getServerSession } from '@/lib/auth/session';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getServerLocale } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/sign-in?next=%2Fdashboard');
  }

  const { isDemoMode } = getActiveAdapterModes();
  const locale = await getServerLocale();
  const dashboardData = await getPorts().issues.getResidentDashboardData(
    session.userId,
  );
  const pageTitle = dictionaries[locale].dashboard.pageTitle;

  return (
    <DashboardShell
      isDemoMode={isDemoMode}
      activePath="/dashboard"
      pageTitle={pageTitle}
      showHeaderCta={false}
    >
      <ResidentDashboardClient
        data={dashboardData}
        userDisplayName={session.displayName}
        role={session.role}
      />
    </DashboardShell>
  );
}
