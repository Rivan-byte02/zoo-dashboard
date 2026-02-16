"use client"

import { AlertTriangle, CheckCircle2, ClipboardList, Users } from "lucide-react"
import { getErrorMessage, getReferenceDate } from "@/lib/zoo/api"
import { useRecentActivities } from "@/lib/zoo/hooks"
import { ErrorState } from "@/components/ui/error-state"

function activityIcon(type: "success" | "warning" | "info" | "neutral") {
  switch (type) {
    case "success":
      return <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
    case "warning":
      return <AlertTriangle className="h-3.5 w-3.5 text-warning" />
    case "info":
      return <ClipboardList className="h-3.5 w-3.5 text-chart-2" />
    default:
      return <Users className="h-3.5 w-3.5 text-muted-foreground" />
  }
}

export function RecentActivity() {
  const referenceDate = getReferenceDate()
  const { data, isLoading, isError, error } = useRecentActivities(referenceDate)

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-card p-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
        <p className="text-xs text-muted-foreground">Latest events from today</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-10 animate-pulse rounded-md bg-muted/60" />
          <div className="h-10 animate-pulse rounded-md bg-muted/60" />
          <div className="h-10 animate-pulse rounded-md bg-muted/60" />
        </div>
      ) : isError ? (
        <ErrorState title="Failed to load activity" message={getErrorMessage(error, "Latest activity could not be loaded.")} />
      ) : !data ? (
        <ErrorState title="No activity data" message="No activity is available yet." />
      ) : (
        <div className="flex flex-col">
          {data.map((activity, index) => (
            <div
              key={activity.id}
              className={`flex items-start gap-3 py-3 ${index !== data.length - 1 ? "border-b border-border/40" : ""}`}
            >
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                {activityIcon(activity.type)}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm leading-relaxed text-foreground">{activity.description}</p>
                <span className="text-xs text-muted-foreground">{activity.time}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
