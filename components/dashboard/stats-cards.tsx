"use client"

import { AlertTriangle, CheckCircle2, ListTodo, Users } from "lucide-react"
import { getErrorMessage, getReferenceDate } from "@/lib/zoo/api"
import { useDashboardSummary } from "@/lib/zoo/hooks"
import { ErrorState } from "@/components/ui/error-state"

const statsConfig = [
  {
    key: "activeStaff",
    label: "Active Staff",
    icon: Users,
  },
  {
    key: "tasksToday",
    label: "Tasks Today",
    icon: ListTodo,
  },
  {
    key: "completedToday",
    label: "Completed",
    icon: CheckCircle2,
  },
  {
    key: "overdueToday",
    label: "Overdue",
    icon: AlertTriangle,
  },
] as const

export function StatsCards() {
  const referenceDate = getReferenceDate()
  const { data, isLoading, isError, error } = useDashboardSummary(referenceDate)

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statsConfig.map((item) => (
          <div key={item.key} className="h-28 animate-pulse rounded-xl border border-border/60 bg-card/60" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Failed to load dashboard summary"
        message={getErrorMessage(error, "Failed to load dashboard summary data.")}
      />
    )
  }

  if (!data) {
    return (
      <ErrorState
        title="Dashboard data not available"
        message="Dashboard summary cannot be displayed at the moment."
      />
    )
  }

  const statValues = {
    activeStaff: {
      value: data.activeStaff,
      helper: `${data.totalStaff} total`,
    },
    tasksToday: {
      value: data.tasksToday,
      helper: "Scheduled",
    },
    completedToday: {
      value: data.completedToday,
      helper: `${data.tasksToday > 0 ? Math.round((data.completedToday / data.tasksToday) * 100) : 0}% completion`,
    },
    overdueToday: {
      value: data.overdueToday,
      helper: "Requires action",
    },
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {statsConfig.map((item) => (
        <article
          key={item.key}
          className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-5 transition-all hover:border-border hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{item.label}</span>
            <item.icon className="h-4 w-4 text-muted-foreground/70" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-foreground">{statValues[item.key].value}</span>
            <span className="text-xs text-muted-foreground">{statValues[item.key].helper}</span>
          </div>
        </article>
      ))}
    </div>
  )
}
