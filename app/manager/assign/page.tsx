"use client"

import { useMemo, useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { getErrorFieldMap, getErrorMessage } from "@/lib/zoo/api"
import {
  formatValidationMessage,
  isDateTimeInPast,
  isValidISODate,
  isValidTime,
  type FieldValidationError,
} from "@/lib/zoo/form-validation"
import { useAnimals, useCages, useCreateTask, useZookeepers } from "@/lib/zoo/hooks"
import type { TaskPriority, TaskType, Weekday } from "@/lib/zoo/types"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ManagerAssignPageLoading } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"

const weekdays: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export default function AssignTaskPage() {
  const {
    data: zookeepers = [],
    isLoading: loadingZookeepers,
    isError: zookeeperError,
    error: zookeeperErrorValue,
  } = useZookeepers()
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const createTask = useCreateTask()

  const [assignedTo, setAssignedTo] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [priority, setPriority] = useState<TaskPriority>("medium")
  const [taskType, setTaskType] = useState<TaskType>("non-repetitive")
  const [repeatDays, setRepeatDays] = useState<Weekday[]>([])
  const [cageId, setCageId] = useState<string>("none")
  const [animalId, setAnimalId] = useState<string>("none")
  const [successMessage, setSuccessMessage] = useState("")
  const [submitError, setSubmitError] = useState("")

  const activeStaff = useMemo(() => zookeepers.filter((item) => item.status === "active"), [zookeepers])
  const filteredAnimals = useMemo(() => {
    if (cageId === "none") return animals
    return animals.filter((item) => item.cageId === cageId)
  }, [animals, cageId])
  const isLoading = loadingZookeepers || loadingCages || loadingAnimals
  const hasFetchError = zookeeperError || cagesError || animalsError
  const fetchErrorMessage = zookeeperError
    ? getErrorMessage(zookeeperErrorValue, "Failed to load zookeeper data.")
    : cagesError
      ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
      : animalsError
        ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
        : ""

  function toggleRepeatDay(day: Weekday) {
    setRepeatDays((previous) => (previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day]))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validationErrors: FieldValidationError[] = []
    if (!assignedTo.trim()) validationErrors.push({ field: "assignedTo", message: "must be selected" })
    if (!title.trim()) validationErrors.push({ field: "title", message: "is required" })
    if (!description.trim()) validationErrors.push({ field: "description", message: "is required" })
    if (!date.trim()) validationErrors.push({ field: "date", message: "is required" })
    else if (!isValidISODate(date)) validationErrors.push({ field: "date", message: "invalid date format (YYYY-MM-DD)" })
    if (!time.trim()) validationErrors.push({ field: "time", message: "is required" })
    else if (!isValidTime(time)) validationErrors.push({ field: "time", message: "invalid time format (HH:mm)" })
    if (isValidISODate(date) && isValidTime(time) && isDateTimeInPast(date, time)) {
      validationErrors.push({ field: "date", message: "date and time cannot be in the past" })
    }

    if (taskType === "repetitive" && repeatDays.length === 0) {
      validationErrors.push({ field: "repeatDays", message: "at least one day must be selected" })
    }

    if (cageId !== "none" && animalId !== "none") {
      const selectedAnimal = animals.find((item) => item.id === animalId)
      if (selectedAnimal && selectedAnimal.cageId !== cageId) {
        validationErrors.push({
          field: "animalId",
          message: "animal must belong to the selected cage",
        })
      }
    }

    if (validationErrors.length > 0) {
      setSubmitError(formatValidationMessage(validationErrors))
      return
    }

    try {
      await createTask.mutateAsync({
        assignedTo,
        title,
        description,
        date,
        time,
        priority,
        type: taskType,
        repeatDays: taskType === "repetitive" ? repeatDays : [],
        cageId: cageId === "none" ? null : cageId,
        animalId: animalId === "none" ? null : animalId,
      })

      setSubmitError("")
      setSuccessMessage("Task assigned successfully.")
      setTitle("")
      setDescription("")
      setDate("")
      setTime("")
      setPriority("medium")
      setTaskType("non-repetitive")
      setRepeatDays([])
      setCageId("none")
      setAnimalId("none")
      setTimeout(() => setSuccessMessage(""), 2500)
    } catch (error) {
      const serverFieldMap = getErrorFieldMap(error)
      const serverValidationErrors: FieldValidationError[] = Object.entries(serverFieldMap).map(([field, message]) => ({
        field,
        message,
      }))
      if (serverValidationErrors.length > 0) {
        setSubmitError(formatValidationMessage(serverValidationErrors))
      } else {
        setSubmitError(getErrorMessage(error, "Failed to assign task."))
      }
    }
  }

  if (isLoading) {
    return <ManagerAssignPageLoading />
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Assign Task</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Assign daily tasks with repetitive/non-repetitive types and optional cage/animal relationships.
        </p>
      </div>

      {hasFetchError && <ErrorState title="Failed to load assignment data" message={fetchErrorMessage} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-border/60 bg-card p-5 xl:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assign To</Label>
                <Select
                  value={assignedTo}
                  onValueChange={(value) => {
                    setAssignedTo(value)
                    if (submitError) setSubmitError("")
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select zookeeper" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeStaff.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Task Type</Label>
                <Select
                  value={taskType}
                  onValueChange={(value) => {
                    setTaskType(value as TaskType)
                    if (submitError) setSubmitError("")
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="non-repetitive">non-repetitive</SelectItem>
                    <SelectItem value="repetitive">repetitive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Task Title</Label>
                <Input
                  required
                  value={title}
                onChange={(event) => {
                  setTitle(event.target.value)
                  if (submitError) setSubmitError("")
                }}
                placeholder="Example: Morning Feed"
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value)
                  if (submitError) setSubmitError("")
                }}
                placeholder="Detailed instructions for the assigned activity..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  required
                  type="date"
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value)
                    if (submitError) setSubmitError("")
                  }}
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Time</Label>
                <Input
                  required
                  type="time"
                  value={time}
                  onChange={(event) => {
                    setTime(event.target.value)
                    if (submitError) setSubmitError("")
                  }}
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(value) => {
                    setPriority(value as TaskPriority)
                    if (submitError) setSubmitError("")
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">low</SelectItem>
                    <SelectItem value="medium">medium</SelectItem>
                    <SelectItem value="high">high</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Related Cage (optional)</Label>
                <Select
                  value={cageId}
                  onValueChange={(value) => {
                    setCageId(value)
                    setAnimalId("none")
                    if (submitError) setSubmitError("")
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not related to cage</SelectItem>
                    {cages.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Related Animal (optional)</Label>
                <Select
                  value={animalId}
                  onValueChange={(value) => {
                    setAnimalId(value)
                    if (submitError) setSubmitError("")
                  }}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not related to animal</SelectItem>
                    {filteredAnimals.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} ({item.species})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {taskType === "repetitive" && (
              <div className="space-y-2 rounded-lg border border-border/60 bg-muted/40 p-4">
                <Label>Repeat Days</Label>
                <p className="text-xs text-muted-foreground">Choose the weekdays for recurring weekly tasks.</p>
                <div className="flex flex-wrap gap-2">
                  {weekdays.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        toggleRepeatDay(day)
                        if (submitError) setSubmitError("")
                      }}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        repeatDays.includes(day)
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-border/50 pt-4">
              <Button
                type="submit"
                disabled={createTask.isPending}
                className="h-9 bg-foreground text-background hover:bg-foreground/90"
              >
                {createTask.isPending ? "Assigning..." : "Assign Task"}
              </Button>
              {successMessage && (
                <span className="inline-flex items-center gap-1 text-sm text-primary">
                  <CheckCircle2 className="h-4 w-4" />
                  {successMessage}
                </span>
              )}
            </div>

            {submitError && <ErrorState title="Failed to create task" message={submitError} />}
          </form>
        </div>

        <aside className="rounded-xl border border-border/60 bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">Active Zookeepers</h2>
          <p className="mt-1 text-xs text-muted-foreground">{activeStaff.length} staff available for assignment.</p>
          <div className="mt-4 space-y-2">
            {activeStaff.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-lg border border-border/50 px-3 py-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-foreground text-[10px] text-background">
                    {item.name
                      .split(" ")
                      .map((token) => token[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.specialization}</p>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
