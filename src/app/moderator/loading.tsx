import { Skeleton } from '@/components/ui/skeleton';

export default function ModeratorLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading moderator dashboard"
      className="min-h-screen w-full overflow-x-clip bg-background p-4 md:p-6 lg:p-8"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        {/* Header Row Skeleton */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <Skeleton className="h-7 w-32 rounded-full" />
            <Skeleton className="h-8 w-64 rounded-xl" />
            <Skeleton className="h-5 w-96 max-w-full rounded-xl" />
          </div>
          <Skeleton className="h-12 w-36 rounded-xl" />
        </div>

        {/* 4-Column KPI Row Skeleton */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="h-5 w-28 rounded-xl" />
                <Skeleton className="size-10 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-10 w-16 rounded-xl" />
                <Skeleton className="h-4 w-40 max-w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>

        {/* Tabs, Filter Bar & Bounded Queue Skeleton */}
        <div className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-12 w-full max-w-2xl rounded-xl" />
            <Skeleton className="h-5 w-36 rounded-xl" />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
            <Skeleton className="h-12 w-full rounded-xl md:col-span-2 xl:col-span-5" />
            <Skeleton className="h-12 w-full rounded-xl xl:col-span-3" />
            <Skeleton className="h-12 w-full rounded-xl xl:col-span-2" />
            <Skeleton className="h-12 w-full rounded-xl xl:col-span-2" />
          </div>

          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <Skeleton className="h-6 w-20 rounded-full" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                  <Skeleton className="h-5 w-80 max-w-full rounded-xl" />
                  <Skeleton className="h-4 w-64 max-w-full rounded-xl" />
                </div>
                <div className="flex shrink-0 gap-2">
                  <Skeleton className="h-12 w-32 rounded-xl" />
                  <Skeleton className="h-12 w-32 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
