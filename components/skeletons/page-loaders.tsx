import { Skeleton } from "@/components/ui/skeleton"

interface PageHeaderSkeletonProps {
  withAction?: boolean
}

export function PageHeaderSkeleton({ withAction = false }: PageHeaderSkeletonProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {withAction ? <Skeleton className="h-9 w-32 rounded-md" /> : null}
    </div>
  )
}

interface ToolbarSkeletonProps {
  inputCount?: number
  withAction?: boolean
}

export function ToolbarSkeleton({ inputCount = 2, withAction = false }: ToolbarSkeletonProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <Skeleton className="h-4 w-28" />
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {Array.from({ length: inputCount }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-full rounded-md sm:w-40" />
        ))}
        {withAction ? <Skeleton className="h-9 w-full rounded-md sm:w-28" /> : null}
      </div>
    </div>
  )
}

interface DesktopTableSkeletonProps {
  columns: number
  rows?: number
}

export function DesktopTableSkeleton({ columns, rows = 6 }: DesktopTableSkeletonProps) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <div className="space-y-2 p-4">
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={index} className="h-4" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid gap-3 rounded-md border border-border/40 p-3"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, columnIndex) => (
              <Skeleton key={columnIndex} className="h-4" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

interface MobileCardsSkeletonProps {
  count?: number
}

export function MobileCardsSkeleton({ count = 4 }: MobileCardsSkeletonProps) {
  return (
    <div className="space-y-3 p-4 md:hidden">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-lg border border-border/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <div className="mt-3 space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function DashboardCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border/60 bg-card p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-8 w-20" />
          <Skeleton className="mt-2 h-3 w-28" />
        </div>
      ))}
    </div>
  )
}

export function ChartAndActivitySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <div className="rounded-xl border border-border/60 bg-card p-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-2 h-3 w-44" />
        <Skeleton className="mt-6 h-[240px] w-full rounded-lg" />
      </div>
      <div className="rounded-xl border border-border/60 bg-card p-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-2 h-3 w-44" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-start gap-3 rounded-md border border-border/40 p-3">
              <Skeleton className="h-6 w-6 rounded-full" />
              <div className="w-full space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function AssignFormSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="rounded-xl border border-border/60 bg-card p-5 xl:col-span-2">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
          </div>
          <Skeleton className="h-10 rounded-md" />
          <Skeleton className="h-24 rounded-md" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
          </div>
          <Skeleton className="h-12 rounded-md" />
          <Skeleton className="h-9 w-32 rounded-md" />
        </div>
      </div>
      <div className="rounded-xl border border-border/60 bg-card p-5">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="mt-2 h-3 w-24" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-lg border border-border/50 p-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="w-full space-y-2">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function StatGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border/60 bg-card p-4">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  )
}

export function TaskListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border/60 bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="w-full space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ScheduleDaysSkeleton({ days = 7 }: { days?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: days }).map((_, index) => (
        <div key={index} className="rounded-lg border border-border/60 p-3">
          <Skeleton className="h-4 w-24" />
          <div className="mt-2 space-y-2">
            <Skeleton className="h-12 rounded-md" />
            <Skeleton className="h-12 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ManagerDashboardLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />
      <DashboardCardsSkeleton />
      <ChartAndActivitySkeleton />
    </div>
  )
}

export function ManagerTablePageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton withAction />
      <div className="rounded-xl border border-border/60 bg-card">
        <ToolbarSkeleton inputCount={1} />
        <DesktopTableSkeleton columns={6} />
        <MobileCardsSkeleton />
      </div>
    </div>
  )
}

export function ManagerTasksPageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <div className="rounded-xl border border-border/60 bg-card">
        <ToolbarSkeleton inputCount={3} />
        <DesktopTableSkeleton columns={7} />
        <MobileCardsSkeleton />
      </div>
    </div>
  )
}

export function ManagerReportsPageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton withAction />
      <div className="rounded-xl border border-border/60 bg-card p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-10 rounded-md" />
          <Skeleton className="h-10 rounded-md" />
          <Skeleton className="h-10 rounded-md" />
        </div>
      </div>
      <StatGridSkeleton />
      <div className="rounded-xl border border-border/60 bg-card">
        <ToolbarSkeleton inputCount={0} />
        <DesktopTableSkeleton columns={6} />
        <MobileCardsSkeleton />
      </div>
    </div>
  )
}

export function ManagerMasterDataPageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <Skeleton className="h-9 w-64 rounded-md" />
      <div className="rounded-xl border border-border/60 bg-card">
        <ToolbarSkeleton inputCount={1} withAction />
        <DesktopTableSkeleton columns={6} />
        <MobileCardsSkeleton />
      </div>
    </div>
  )
}

export function ManagerAssignPageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <AssignFormSkeleton />
    </div>
  )
}

export function ZookeeperTasksPageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <div className="rounded-xl border border-border/60 bg-card p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-2 h-2 w-full rounded-full" />
      </div>
      <TaskListSkeleton />
    </div>
  )
}

export function ZookeeperSchedulePageLoading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <div className="rounded-xl border border-border/60 bg-card p-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-64 w-full rounded-lg" />
      </div>
      <ScheduleDaysSkeleton />
    </div>
  )
}
