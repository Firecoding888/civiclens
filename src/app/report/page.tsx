import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ReportWizardClient } from '@/components/report/ReportWizardClient';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { getServerSession } from '@/lib/auth/session';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getServerLocale } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export default async function ReportPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/sign-in?next=%2Freport');
  }

  const { isDemoMode } = getActiveAdapterModes();
  const locale = await getServerLocale();
  const profileRes = await getPorts().auth.getUserProfile(session.userId);
  const initialHideNamePublicly =
    profileRes.ok && profileRes.data ? profileRes.data.hideNamePublicly : false;
  const pageTitle = dictionaries[locale].reportWizard.pageTitle;

  return (
    <DashboardShell
      isDemoMode={isDemoMode}
      activePath="/report"
      pageTitle={pageTitle}
      showHeaderCta={false}
    >
      <ReportWizardClient
        initialHideNamePublicly={initialHideNamePublicly}
        userDisplayName={session.displayName}
        isDemoMode={isDemoMode}
      />
    </DashboardShell>
  );
}
