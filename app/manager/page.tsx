"use client"

import { StatsCards } from "@/components/dashboard/stats-cards"
import { WeeklyChart } from "@/components/dashboard/weekly-chart"
import { RecentActivity } from "@/components/dashboard/recent-activity"
import { useAppSelector } from "@/store/hooks"

export default function ManagerDashboard() {
  const session = useAppSelector((state) => state.auth.session)

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Overview</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Welcome back, {session?.name ?? "Manager"}. Here is a summary of today&apos;s zoo operations.
        </p>
      </div>
      <StatsCards />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <WeeklyChart />
        <RecentActivity />
      </div>
    </div>
  )
}
