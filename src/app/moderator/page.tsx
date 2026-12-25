import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ModeratorAccessDenied } from '@/components/moderator/ModeratorAccessDenied';
import { ModeratorDashboardClient } from '@/components/moderator/ModeratorDashboardClient';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { getServerSession } from '@/lib/auth/session';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getServerLocale } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export default async function ModeratorPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/sign-in?next=%2Fmoderator');
  }

  const { isDemoMode } = getActiveAdapterModes();
  const locale = await getServerLocale();
  const pageTitle = dictionaries[locale].moderator.pageTitle;

  if (!session.groups.includes('moderators')) {
    return (
      <DashboardShell
        isDemoMode={isDemoMode}
        activePath="/moderator"
        pageTitle={pageTitle}
        showHeaderCta={false}
      >
        <ModeratorAccessDenied />
      </DashboardShell>
    );
  }

  const queueResult = await getPorts().moderation.listTriageQueue();
  if (!queueResult.ok) {
    throw new Error('Failed to load moderator triage queue.');
  }

  return (
    <DashboardShell
      isDemoMode={isDemoMode}
      activePath="/moderator"
      pageTitle={pageTitle}
      showHeaderCta={false}
    >
      <ModeratorDashboardClient
        initialData={queueResult.data}
        moderatorDisplayName={session.displayName}
      />
    </DashboardShell>
  );
}
