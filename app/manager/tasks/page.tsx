"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Search } from "lucide-react"
import { getErrorMessage } from "@/lib/zoo/api"
import { useAnimals, useCages, useTasks, useZookeepers } from "@/lib/zoo/hooks"
import type { TaskPriority, TaskStatus, TaskType } from "@/lib/zoo/types"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DesktopTableSkeleton, MobileCardsSkeleton } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"
import { EmptyState } from "@/components/ui/empty-state"

function statusClass(status: TaskStatus) {
  if (status === "completed") return "border-primary/30 bg-primary/10 text-primary"
  if (status === "overdue") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-warning/30 bg-warning/10 text-warning"
}

function priorityClass(priority: TaskPriority) {
  if (priority === "high") return "border-destructive/30 bg-destructive/10 text-destructive"
  if (priority === "medium") return "border-warning/30 bg-warning/10 text-warning"
  return "border-border bg-muted text-muted-foreground"
}

function typeClass(type: TaskType) {
  return type === "repetitive"
    ? "border-chart-2/30 bg-chart-2/10 text-chart-2"
    : "border-muted-foreground/30 bg-muted text-muted-foreground"
}

export default function TasksPage() {
  const searchParams = useSearchParams()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all")
  const [zookeeperFilter, setZookeeperFilter] = useState<string>("all")

  const { data: zookeepers = [], isLoading: loadingZookeepers, isError: zookeeperError, error: zookeeperErrorValue } = useZookeepers()
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const { data: tasks = [], isLoading: loadingTasks, isError: tasksError, error: tasksErrorValue } = useTasks({
    search,
    status: statusFilter,
    assignedTo: zookeeperFilter,
  })
  const isLoading = loadingZookeepers || loadingCages || loadingAnimals || loadingTasks
  const hasFetchError = zookeeperError || cagesError || animalsError || tasksError
  const fetchErrorMessage = zookeeperError
    ? getErrorMessage(zookeeperErrorValue, "Failed to load zookeeper data.")
    : cagesError
      ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
      : animalsError
        ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
        : tasksError
          ? getErrorMessage(tasksErrorValue, "Failed to load task data.")
          : ""
  const hasActiveFilters = search.trim().length > 0 || statusFilter !== "all" || zookeeperFilter !== "all"
  const emptyTaskMessage = hasActiveFilters
    ? "No tasks match the selected search keyword or filters."
    : "No tasks are available yet."

  const zookeeperNameById = useMemo(
    () => Object.fromEntries(zookeepers.map((item) => [item.id, item.name])),
    [zookeepers],
  )
  const cageNameById = useMemo(() => Object.fromEntries(cages.map((item) => [item.id, item.name])), [cages])
  const animalNameById = useMemo(() => Object.fromEntries(animals.map((item) => [item.id, item.name])), [animals])

  useEffect(() => {
    const querySearch = searchParams.get("search")?.trim() ?? ""
    setSearch(querySearch)
  }, [searchParams])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Tasks</h1>
          <p className="mt-1 text-sm text-muted-foreground">Monitor all tasks, statuses, priorities, and schedule types.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search task..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 pl-9 text-sm"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as TaskStatus | "all")}>
            <SelectTrigger className="h-9 w-full text-sm sm:w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="pending">pending</SelectItem>
              <SelectItem value="completed">completed</SelectItem>
              <SelectItem value="overdue">overdue</SelectItem>
            </SelectContent>
          </Select>
          <Select value={zookeeperFilter} onValueChange={setZookeeperFilter}>
            <SelectTrigger className="h-9 w-full text-sm sm:w-[180px]">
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

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
          <span className="text-sm font-medium text-foreground">Task List</span>
          <span className="text-xs text-muted-foreground">{tasks.length} records</span>
        </div>

        {hasFetchError && (
          <div className="p-4">
            <ErrorState title="Failed to load tasks" message={fetchErrorMessage} />
          </div>
        )}

        {isLoading ? (
          <>
            <DesktopTableSkeleton columns={7} />
            <MobileCardsSkeleton />
          </>
        ) : hasFetchError ? null : tasks.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No task data" message={emptyTaskMessage} />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Related To</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Type</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{task.title}</p>
                        <p className="text-xs text-muted-foreground">{task.description}</p>
                      </TableCell>
                      <TableCell className="text-sm">{zookeeperNameById[task.assignedTo]}</TableCell>
                      <TableCell>
                        <p className="text-sm tabular-nums text-foreground">
                          {task.date} {task.time}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {task.type === "repetitive" && task.repeatDays.length > 0
                            ? `Repeat: ${task.repeatDays.join(", ")}`
                            : "One-time task"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-foreground">{task.cageId ? cageNameById[task.cageId] : "General task"}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.animalId ? animalNameById[task.animalId] : "No specific animal"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={priorityClass(task.priority)}>
                          {task.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusClass(task.status)}>
                          {task.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={typeClass(task.type)}>
                          {task.type}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {tasks.map((task) => (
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
                  <p className="mt-2 text-xs text-muted-foreground">{task.description}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <p className="tabular-nums text-muted-foreground">
                      {task.date} {task.time}
                    </p>
                    <p className="text-muted-foreground">{task.cageId ? cageNameById[task.cageId] : "General task"}</p>
                    <Badge variant="outline" className={`w-fit ${priorityClass(task.priority)}`}>
                      {task.priority}
                    </Badge>
                    <Badge variant="outline" className={`w-fit ${typeClass(task.type)}`}>
                      {task.type}
                    </Badge>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
