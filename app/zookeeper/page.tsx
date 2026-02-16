"use client"

import { useMemo, useState } from "react"
import { ArrowRight, CheckCircle2, Clock, MapPin } from "lucide-react"
import { getErrorMessage, getReferenceDate } from "@/lib/zoo/api"
import { useAnimals, useCages, useCompleteTask, useZookeeperSchedule } from "@/lib/zoo/hooks"
import type { Task, TaskStatus } from "@/lib/zoo/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAppSelector } from "@/store/hooks"
import { ZookeeperTasksPageLoading } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"

function statusClass(status: TaskStatus) {
  if (status === "completed") return "border-primary/30 bg-primary/10 text-primary"
  if (status === "overdue") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-warning/30 bg-warning/10 text-warning"
}

function priorityDot(priority: Task["priority"]) {
  if (priority === "high") return "bg-destructive"
  if (priority === "medium") return "bg-warning"
  return "bg-muted-foreground/40"
}

export default function ZookeeperDashboard() {
  const session = useAppSelector((state) => state.auth.session)
  const reportDate = getReferenceDate()
  const {
    data: allTasks = [],
    isLoading: loadingSchedule,
    isError: scheduleError,
    error: scheduleErrorValue,
  } = useZookeeperSchedule(session?.id ?? "")
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const completeTaskMutation = useCompleteTask()
  const isLoading = loadingSchedule || loadingCages || loadingAnimals

  const cageNameById = useMemo(() => Object.fromEntries(cages.map((item) => [item.id, item.name])), [cages])
  const animalNameById = useMemo(() => Object.fromEntries(animals.map((item) => [item.id, item.name])), [animals])

  const todayTasks = useMemo(() => allTasks.filter((task) => task.date === reportDate), [allTasks, reportDate])

  const completedCount = todayTasks.filter((task) => task.status === "completed").length
  const pendingCount = todayTasks.filter((task) => task.status === "pending").length

  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [notes, setNotes] = useState("")
  const [completionError, setCompletionError] = useState("")
  const hasFetchError = scheduleError || cagesError || animalsError
  const fetchErrorMessage = scheduleError
    ? getErrorMessage(scheduleErrorValue, "Failed to load task schedule.")
    : cagesError
      ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
      : animalsError
        ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
        : ""

  async function submitCompletion() {
    if (!selectedTask) return
    try {
      await completeTaskMutation.mutateAsync({
        id: selectedTask.id,
        notes,
      })
      setCompletionError("")
      setSelectedTask(null)
      setNotes("")
    } catch (error) {
      setCompletionError(getErrorMessage(error, "Failed to complete task."))
    }
  }

  if (isLoading) {
    return <ZookeeperTasksPageLoading />
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Today&apos;s Tasks</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {completedCount} of {todayTasks.length} completed, {pendingCount} pending.
        </p>
      </div>

      {hasFetchError && <ErrorState title="Failed to load task data" message={fetchErrorMessage} />}

      <div className="rounded-xl border border-border/60 bg-card p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-medium text-foreground">
            {todayTasks.length > 0 ? Math.round((completedCount / todayTasks.length) * 100) : 0}%
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{
              width: `${todayTasks.length > 0 ? (completedCount / todayTasks.length) * 100 : 0}%`,
            }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {todayTasks.map((task) => (
          <article
            key={task.id}
            className={`rounded-xl border border-border/60 bg-card p-4 transition-colors ${
              task.status === "completed" ? "opacity-70" : "hover:border-border"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${priorityDot(task.priority)}`} />
                  <h2 className="text-sm font-semibold text-foreground">{task.title}</h2>
                  <Badge variant="outline" className={statusClass(task.status)}>
                    {task.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{task.description}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {task.cageId ? cageNameById[task.cageId] : "General task"}
                  </span>
                  <span>{task.animalId ? animalNameById[task.animalId] : "No specific animal"}</span>
                  <span className="tabular-nums">{task.time}</span>
                </div>
                {task.notes && (
                  <p className="rounded-md bg-muted/60 px-2 py-1 text-xs text-muted-foreground">{task.notes}</p>
                )}
              </div>

              {task.status === "pending" && (
                <Button
                  onClick={() => {
                    setCompletionError("")
                    setSelectedTask(task)
                  }}
                  className="h-8 gap-1.5 bg-foreground text-xs text-background hover:bg-foreground/90"
                >
                  Complete
                  <ArrowRight className="h-3 w-3" />
                </Button>
              )}

              {task.status === "completed" && (
                <div className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-3 text-xs text-primary">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Completed
                </div>
              )}

              {task.status === "overdue" && (
                <div className="inline-flex h-8 items-center gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-3 text-xs text-destructive">
                  <Clock className="h-3.5 w-3.5" />
                  Overdue
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      <Dialog
        open={Boolean(selectedTask)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTask(null)
            setCompletionError("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Task</DialogTitle>
            <DialogDescription>Add optional notes before marking this task as completed.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="completion-note">Notes</Label>
            <Textarea
              id="completion-note"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Example: feeding completed on schedule."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedTask(null)}>
              Cancel
            </Button>
            <Button
              onClick={submitCompletion}
              disabled={completeTaskMutation.isPending}
              className="gap-1.5 bg-foreground text-background hover:bg-foreground/90"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {completeTaskMutation.isPending ? "Saving..." : "Confirm"}
            </Button>
          </DialogFooter>
          {completionError && <ErrorState title="Failed to complete task" message={completionError} className="mt-2" />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
