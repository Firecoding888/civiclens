import { notFound } from 'next/navigation';
import { IssueTimelineClient } from '@/components/issues/IssueTimelineClient';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { createAnonymousViewerState } from '@/core/domain/issue-timeline';
import { SafeIdSchema } from '@/core/domain/types';
import { getServerSession } from '@/lib/auth/session';
import { getServerLocale } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = SafeIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const locale = await getServerLocale();
  const { isDemoMode } = getActiveAdapterModes();
  const ports = getPorts();

  // Always use the public DTO reader so merged shadow issues
  // like dl-cp-004-merged (evidenceCount: 0) load cleanly with their redirect banner.
  const issue = await ports.issues.getPublicIssueById(parsedId.data, { locale });
  if (!issue) {
    notFound();
  }

  // Compute viewerState strictly server-side per request; never expose it on GET /api/public/issues/[id].
  const session = await getServerSession();
  const viewerState =
    session && ports.issues.getIssueViewerState
      ? await ports.issues.getIssueViewerState(issue.id, {
          userId: session.userId,
          groups: session.groups,
        })
      : createAnonymousViewerState();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="w-full flex-1 overflow-x-clip focus:outline-none">
        <div className="mx-auto w-full max-w-[1440px]">
          <IssueTimelineClient
            initialIssue={issue}
            initialViewerState={viewerState}
          />
        </div>
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
