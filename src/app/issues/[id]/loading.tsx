import { PublicHeader } from '@/components/layout/PublicHeader';
import { Skeleton } from '@/components/ui/skeleton';

export default function IssueDetailLoading() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="w-full flex-1 overflow-x-clip focus:outline-none">
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading evidence-to-accountability timeline"
          className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
        >
          {/* Header Skeleton */}
          <div className="space-y-3 border-b border-border pb-6">
            <Skeleton className="h-6 w-44 rounded-xl" />
            <Skeleton className="h-10 w-3/4 max-w-2xl rounded-xl" />
            <Skeleton className="h-5 w-2/3 max-w-xl rounded-xl" />
          </div>

          {/* 12-col Split Layout Skeleton */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Sticky Summary Rail Skeleton */}
            <div className="space-y-4 lg:col-span-4">
              <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-7 w-24 rounded-full" />
                  <Skeleton className="h-7 w-28 rounded-full" />
                  <Skeleton className="h-7 w-20 rounded-full" />
                </div>
                <Skeleton className="h-5 w-48 rounded-xl" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                </div>
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            </div>

            {/* Filter Bar + Timeline Cards Skeleton */}
            <div className="space-y-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-12 w-24 rounded-full" />
                  <Skeleton className="h-12 w-28 rounded-full" />
                  <Skeleton className="h-12 w-32 rounded-full" />
                  <Skeleton className="h-12 w-36 rounded-full" />
                </div>
                <Skeleton className="h-12 w-36 rounded-xl" />
              </div>

              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="space-y-3 rounded-2xl border border-border bg-card p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Skeleton className="h-6 w-36 rounded-full" />
                      <Skeleton className="h-5 w-32 rounded-xl" />
                    </div>
                    <Skeleton className="h-5 w-full rounded-xl" />
                    <Skeleton className="h-5 w-5/6 rounded-xl" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
