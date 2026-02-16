"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { getErrorMessage, getReferenceDate } from "@/lib/zoo/api"
import { useWeeklyChart } from "@/lib/zoo/hooks"
import { ErrorState } from "@/components/ui/error-state"

export function WeeklyChart() {
  const referenceDate = getReferenceDate()
  const { data, isLoading, isError, error } = useWeeklyChart(referenceDate)

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Task Completion</h3>
          <p className="text-xs text-muted-foreground">Weekly overview of completed vs pending tasks</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-foreground" />
            <span className="text-xs text-muted-foreground">Completed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-border" />
            <span className="text-xs text-muted-foreground">Pending</span>
          </div>
        </div>
      </div>

      <div className="h-[250px] w-full">
        {isLoading ? (
          <div className="h-full w-full animate-pulse rounded-lg bg-muted/60" />
        ) : isError ? (
          <ErrorState
            title="Failed to load weekly chart"
            message={getErrorMessage(error, "Weekly chart data could not be loaded.")}
            className="h-full"
          />
        ) : !data ? (
          <ErrorState title="No weekly chart data" message="No data is available to display." className="h-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={2} barSize={16}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="hsl(var(--border))"
                strokeOpacity={0.5}
              />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
                dy={8}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
                dx={-8}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "10px",
                  fontSize: 12,
                  boxShadow: "0 6px 12px -3px rgb(0 0 0 / 0.08)",
                }}
              />
              <Bar dataKey="completed" name="Completed" fill="hsl(var(--foreground))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pending" fill="hsl(var(--border))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
