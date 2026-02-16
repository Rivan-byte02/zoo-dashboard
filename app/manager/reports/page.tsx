"use client"

import { useMemo, useState } from "react"
import { Download } from "lucide-react"
import { getErrorMessage } from "@/lib/zoo/api"
import { useAnimals, useCages, useReports, useZookeepers } from "@/lib/zoo/hooks"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DesktopTableSkeleton, MobileCardsSkeleton, StatGridSkeleton } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"
import { EmptyState } from "@/components/ui/empty-state"

function statusClass(status: "completed" | "pending" | "overdue") {
  if (status === "completed") return "border-primary/30 bg-primary/10 text-primary"
  if (status === "overdue") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-warning/30 bg-warning/10 text-warning"
}

export default function ReportsPage() {
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [zookeeperFilter, setZookeeperFilter] = useState<string>("all")

  const { data: zookeepers = [], isLoading: loadingZookeepers, isError: zookeeperError, error: zookeeperErrorValue } = useZookeepers()
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const { data: reportTasks = [], isLoading: loadingReports, isError: reportsError, error: reportsErrorValue } = useReports({
    dateFrom,
    dateTo,
    zookeeperId: zookeeperFilter,
  })
  const isLoading = loadingZookeepers || loadingCages || loadingAnimals || loadingReports
  const hasFetchError = zookeeperError || cagesError || animalsError || reportsError
  const fetchErrorMessage = zookeeperError
    ? getErrorMessage(zookeeperErrorValue, "Failed to load zookeeper data.")
    : cagesError
      ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
      : animalsError
        ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
        : reportsError
          ? getErrorMessage(reportsErrorValue, "Failed to load report data.")
          : ""
  const hasActiveFilters = dateFrom.trim().length > 0 || dateTo.trim().length > 0 || zookeeperFilter !== "all"
  const emptyReportMessage = hasActiveFilters
    ? "No task reports match the selected filters."
    : "No task report data is available yet."

  const zookeeperNameById = useMemo(
    () => Object.fromEntries(zookeepers.map((item) => [item.id, item.name])),
    [zookeepers],
  )
  const cageNameById = useMemo(() => Object.fromEntries(cages.map((item) => [item.id, item.name])), [cages])
  const animalNameById = useMemo(() => Object.fromEntries(animals.map((item) => [item.id, item.name])), [animals])

  const completedCount = reportTasks.filter((task) => task.status === "completed").length
  const pendingCount = reportTasks.filter((task) => task.status === "pending").length
  const overdueCount = reportTasks.filter((task) => task.status === "overdue").length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Daily Report</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review zookeeper task reports based on a selected date range.
          </p>
        </div>
        <Button variant="outline" className="h-9 gap-2">
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/60 bg-card p-4 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>From Date</Label>
          <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label>To Date</Label>
          <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label>Zookeeper</Label>
          <Select value={zookeeperFilter} onValueChange={setZookeeperFilter}>
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All zookeepers</SelectItem>
              {zookeepers.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <StatGridSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <article className="rounded-xl border border-border/60 bg-card p-4">
            <p className="text-3xl font-semibold tracking-tight text-foreground">{completedCount}</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </article>
          <article className="rounded-xl border border-border/60 bg-card p-4">
            <p className="text-3xl font-semibold tracking-tight text-foreground">{pendingCount}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </article>
          <article className="rounded-xl border border-border/60 bg-card p-4">
            <p className="text-3xl font-semibold tracking-tight text-foreground">{overdueCount}</p>
            <p className="text-xs text-muted-foreground">Overdue</p>
          </article>
        </div>
      )}

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
          <span className="text-sm font-medium text-foreground">Task Report Result</span>
          <span className="text-xs text-muted-foreground">{reportTasks.length} records</span>
        </div>

        {hasFetchError && (
          <div className="p-4">
            <ErrorState title="Failed to load reports" message={fetchErrorMessage} />
          </div>
        )}

        {isLoading ? (
          <>
            <DesktopTableSkeleton columns={6} />
            <MobileCardsSkeleton />
          </>
        ) : hasFetchError ? null : reportTasks.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No report data" message={emptyReportMessage} />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Zookeeper</TableHead>
                    <TableHead>Date / Time</TableHead>
                    <TableHead>Related</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportTasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{task.title}</p>
                        <p className="text-xs text-muted-foreground">{task.description}</p>
                      </TableCell>
                      <TableCell className="text-sm">{zookeeperNameById[task.assignedTo]}</TableCell>
                      <TableCell className="text-sm tabular-nums">
                        {task.date} {task.time}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{task.cageId ? cageNameById[task.cageId] : "General task"}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.animalId ? animalNameById[task.animalId] : "No specific animal"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusClass(task.status)}>
                          {task.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[220px] text-sm text-muted-foreground">{task.notes ?? "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {reportTasks.map((task) => (
                <article key={task.id} className="rounded-lg border border-border/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{task.title}</p>
                      <p className="text-xs text-muted-foreground">{zookeeperNameById[task.assignedTo]}</p>
                    </div>
                    <Badge variant="outline" className={statusClass(task.status)}>
                      {task.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                    {task.date} {task.time}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {task.cageId ? cageNameById[task.cageId] : "General task"}
                    {task.animalId ? ` • ${animalNameById[task.animalId]}` : ""}
                  </p>
                  {task.notes && <p className="mt-2 text-xs text-muted-foreground">{task.notes}</p>}
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
