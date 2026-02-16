"use client"

import { useMemo } from "react"
import { getErrorMessage, getReferenceDate, getWeekDates } from "@/lib/zoo/api"
import { useAnimals, useCages, useZookeeperSchedule } from "@/lib/zoo/hooks"
import type { TaskStatus } from "@/lib/zoo/types"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAppSelector } from "@/store/hooks"
import { ZookeeperSchedulePageLoading } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"

function statusClass(status: TaskStatus) {
  if (status === "completed") return "border-primary/30 bg-primary/10 text-primary"
  if (status === "overdue") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-warning/30 bg-warning/10 text-warning"
}

export default function SchedulePage() {
  const session = useAppSelector((state) => state.auth.session)
  const referenceDate = getReferenceDate()
  const weekDates = getWeekDates(referenceDate)
  const {
    data: schedule = [],
    isLoading: loadingSchedule,
    isError: scheduleError,
    error: scheduleErrorValue,
  } = useZookeeperSchedule(session?.id ?? "")
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const isLoading = loadingSchedule || loadingCages || loadingAnimals
  const hasFetchError = scheduleError || cagesError || animalsError
  const fetchErrorMessage = scheduleError
    ? getErrorMessage(scheduleErrorValue, "Failed to load zookeeper schedule.")
    : cagesError
      ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
      : animalsError
        ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
        : ""

  const cageNameById = useMemo(() => Object.fromEntries(cages.map((item) => [item.id, item.name])), [cages])
  const animalNameById = useMemo(() => Object.fromEntries(animals.map((item) => [item.id, item.name])), [animals])

  const weeklyTasks = schedule.filter((task) => weekDates.some((day) => day.date === task.date))
  const totalScheduled = weeklyTasks.length

  if (isLoading) {
    return <ZookeeperSchedulePageLoading />
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Weekly Schedule</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalScheduled} tasks scheduled for this week.
        </p>
      </div>

      {hasFetchError && <ErrorState title="Failed to load schedule" message={fetchErrorMessage} />}

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
          <span className="text-sm font-medium text-foreground">Week Overview</span>
          <span className="text-xs text-muted-foreground">{totalScheduled} tasks</span>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">Day</TableHead>
                <TableHead>Task</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Animal</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weekDates.map((day) => {
                const dayTasks = weeklyTasks.filter((task) => task.date === day.date)
                if (dayTasks.length === 0) {
                  return (
                    <TableRow key={day.date}>
                      <TableCell className="font-medium text-foreground">{day.label}</TableCell>
                      <TableCell colSpan={5} className="text-sm text-muted-foreground">
                        No tasks scheduled
                      </TableCell>
                    </TableRow>
                  )
                }

                return dayTasks.map((task, index) => (
                  <TableRow key={task.id}>
                    {index === 0 && (
                      <TableCell rowSpan={dayTasks.length} className="align-top font-medium text-foreground">
                        {day.label}
                      </TableCell>
                    )}
                    <TableCell>
                      <p className="text-sm font-medium text-foreground">{task.title}</p>
                      <p className="text-xs text-muted-foreground">{task.description}</p>
                    </TableCell>
                    <TableCell>{task.cageId ? cageNameById[task.cageId] : "General task"}</TableCell>
                    <TableCell>{task.animalId ? animalNameById[task.animalId] : "-"}</TableCell>
                    <TableCell className="tabular-nums">{task.time}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusClass(task.status)}>
                        {task.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              })}
            </TableBody>
          </Table>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {weekDates.map((day) => {
            const dayTasks = weeklyTasks.filter((task) => task.date === day.date)
            return (
              <section key={day.date} className="rounded-lg border border-border/60 p-3">
                <h2 className="text-sm font-medium text-foreground">{day.label}</h2>
                {dayTasks.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No tasks scheduled</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {dayTasks.map((task) => (
                      <article key={task.id} className="rounded-md border border-border/50 p-3">
                        <p className="text-sm font-medium text-foreground">{task.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{task.description}</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-xs tabular-nums text-muted-foreground">{task.time}</span>
                          <Badge variant="outline" className={statusClass(task.status)}>
                            {task.status}
                          </Badge>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
