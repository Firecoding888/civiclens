import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { LandingSections } from '@/components/landing/LandingSections';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import type { ImpactStats, SampleIssue } from '@/core/domain/types';

export default async function HomePage() {
  let isDemoMode = true;
  let stats: ImpactStats | null = null;
  let convergenceIssue: SampleIssue | null = null;
  let sampleIssues: SampleIssue[] = [];
  let impactError: string | undefined;

  try {
    const modes = getActiveAdapterModes();
    isDemoMode = modes.isDemoMode;
    const ports = getPorts();

    const [loadedStats, loadedConvergence, loadedSamples] = await Promise.all([
      ports.issues.getImpactStats(),
      ports.issues.getConvergencePreview(),
      ports.issues.listSampleIssues(3),
    ]);

    stats = loadedStats;
    convergenceIssue = loadedConvergence;
    sampleIssues = loadedSamples;
  } catch {
    impactError = 'STATS_UNAVAILABLE';
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <LandingSections
          stats={stats}
          convergenceIssue={convergenceIssue}
          sampleIssues={sampleIssues}
          impactError={impactError}
        />
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
