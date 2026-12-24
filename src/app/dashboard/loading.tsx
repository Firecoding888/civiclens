import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading resident dashboard"
      className="min-h-screen w-full overflow-x-clip bg-background p-4 md:p-6 lg:p-8"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        {/* Welcome Row Skeleton */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-8 w-64 rounded-xl" />
            <Skeleton className="h-5 w-96 max-w-full rounded-xl" />
          </div>
          <Skeleton className="h-12 w-40 rounded-xl sm:h-10" />
        </div>

        {/* 4-Column KPI Row Skeleton */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="h-5 w-28 rounded-xl" />
                <Skeleton className="size-10 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-10 w-16 rounded-xl" />
                <Skeleton className="h-4 w-40 rounded-xl" />
              </div>
            </div>
          ))}
        </div>

        {/* Quiet Mint Impact Strip Skeleton */}
        <div className="rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-7 w-72 max-w-full rounded-xl bg-card/70" />
              <Skeleton className="h-5 w-96 max-w-full rounded-xl bg-card/60" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton
                  key={index}
                  className="h-20 w-full min-w-[120px] rounded-xl bg-card/80"
                />
              ))}
            </div>
          </div>
        </div>

        {/* 12-Column Split Skeleton (8 cols Table / 4 cols Feed) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-11 w-72 rounded-xl" />
              <Skeleton className="h-5 w-40 rounded-xl" />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full rounded-xl" />
              ))}
            </div>
            <div className="space-y-3 rounded-xl border border-border p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-4">
            <div className="space-y-2">
              <Skeleton className="h-7 w-52 rounded-xl" />
              <Skeleton className="h-4 w-64 max-w-full rounded-xl" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
