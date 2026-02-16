import { mockDb } from "@/lib/zoo/mock-db"
import type {
  ActivityItem,
  Animal,
  AuthSession,
  Cage,
  CompleteTaskPayload,
  CreateTaskPayload,
  DashboardSummary,
  Manager,
  NotificationItem,
  ReportFilters,
  SearchResult,
  Task,
  TaskFilters,
  UpdateProfilePayload,
  UserProfile,
  WeeklyChartPoint,
  Weekday,
  Zookeeper,
  UpsertManagerPayload,
  UpsertZookeeperPayload,
  UpsertCagePayload,
  UpsertAnimalPayload,
} from "@/lib/zoo/types"

const NETWORK_DELAY_MS = 220
const DEFAULT_REPORT_DATE = "2026-02-16"
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "")
const DEFAULT_FALLBACK_MESSAGE = "Something went wrong. Please try again."

const weekdayByIndex: Weekday[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const orderedWeekdays: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const DEFAULT_USER_ERROR_MESSAGE = "An unexpected error occurred. Please try again."

const fieldLabelByKey: Record<string, string> = {
  assignedTo: "Assigned To",
  animalId: "Animal",
  age: "Age",
  cageId: "Cage",
  capacity: "Capacity",
  currentOccupancy: "Current Occupancy",
  date: "Date",
  dateFrom: "From Date",
  dateTo: "To Date",
  department: "Department",
  description: "Description",
  email: "Email",
  healthStatus: "Health Status",
  id: "ID",
  name: "Name",
  notes: "Notes",
  password: "Password",
  phone: "Phone Number",
  priority: "Priority",
  referenceDate: "Reference Date",
  repeatDays: "Repeat Days",
  species: "Species",
  specialization: "Specialization",
  status: "Status",
  time: "Time",
  title: "Task Title",
  type: "Task Type",
  role: "Role",
  userId: "User ID",
  query: "Search Query",
  limit: "Result Limit",
  zone: "Zone",
  zookeeperId: "Zookeeper",
}

const constraintFieldByName: Record<string, string> = {
  managers_email_key: "email",
  zookeepers_email_key: "email",
  animals_cage_id_fkey: "cageId",
  tasks_cage_id_fkey: "cageId",
  tasks_assigned_to_fkey: "assignedTo",
  tasks_animal_id_fkey: "animalId",
}

export interface ApiErrorDetail {
  field?: string
  message: string
}

interface ApiErrorPayload {
  code?: string
  message?: string
  details?: ApiErrorDetail[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(message: string, status: number, code: string, details: ApiErrorDetail[] = []) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details
  }
}

function isMissingFeatureEndpointError(error: unknown) {
  return error instanceof ApiError && error.status === 404 && error.code === "HTTP_404"
}

function defaultErrorMessage(status: number) {
  switch (status) {
    case 400:
      return "The request is invalid. Please check your input."
    case 401:
      return "You are not authorized to perform this action."
    case 404:
      return "The requested data was not found."
    case 409:
      return "A data conflict occurred. Please check your submitted data."
    case 500:
      return "A server error occurred. Please try again."
    default:
      return `Request failed with status ${status}.`
  }
}

function parseApiErrorPayload(payload: unknown): ApiErrorPayload | null {
  if (!payload || typeof payload !== "object") return null
  const raw = payload as Record<string, unknown>
  const details = Array.isArray(raw.details)
    ? raw.details
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({
          field: typeof item.field === "string" ? item.field : undefined,
          message: typeof item.message === "string" ? item.message : "Invalid value.",
        }))
    : undefined

  return {
    code: typeof raw.code === "string" ? raw.code : undefined,
    message: typeof raw.message === "string" ? raw.message : undefined,
    details,
  }
}

function toUserFieldLabel(field?: string) {
  if (!field) return ""
  return fieldLabelByKey[field] ?? field
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/\.$/, "")
}

function normalizeBackendMessage(message: string) {
  const trimmed = message.trim()
  if (trimmed.toLowerCase().startsWith("pq:")) {
    return trimmed.slice(3).trim()
  }
  return trimmed
}

function toFieldKey(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ""
  switch (trimmed) {
    case "assigned_to":
      return "assignedTo"
    case "task_date":
      return "date"
    case "task_time":
      return "time"
    case "task_type":
      return "type"
    case "repeat_days":
      return "repeatDays"
    case "cage_id":
      return "cageId"
    case "animal_id":
      return "animalId"
    case "current_occupancy":
      return "currentOccupancy"
    case "health_status":
      return "healthStatus"
    default:
      return trimmed
  }
}

function toUserDetailMessage(field: string | undefined, message: string) {
  const normalized = normalizeText(message)

  if (normalized === "is required" || normalized.endsWith(" is required")) {
    return "is required."
  }
  if (normalized === "already exists") {
    return "is already in use."
  }
  if (normalized === "field is not recognized") {
    return "is not recognized."
  }
  if (normalized === "must be a valid email address") {
    return "has an invalid email format."
  }
  if (normalized === "must be a valid phone number") {
    return "has an invalid phone number format."
  }
  if (normalized === "must be in yyyy-mm-dd format") {
    return "must use YYYY-MM-DD format."
  }
  if (normalized === "must be in hh:mm format") {
    return "must use HH:mm format."
  }
  if (normalized === "must be an integer between 1 and 20") {
    return "must be between 1 and 20."
  }
  if (normalized === "date and time must be now or in the future" || normalized === "task date and time must be now or in the future") {
    return "date and time cannot be in the past."
  }
  if (normalized === "must be greater than or equal to 0") {
    return "cannot be less than 0."
  }
  if (normalized === "cannot exceed capacity") {
    return "cannot exceed capacity."
  }
  if (normalized === "must reference an existing record") {
    return "references data that does not exist."
  }
  if (normalized === "contains invalid weekday value") {
    return "contains an invalid weekday value."
  }
  if (normalized === "at least one repeat day is required for repetitive task") {
    return "at least one repeat day must be selected."
  }
  if (normalized.startsWith("must be one of:")) {
    const options = message.split(":")[1]?.trim()
    if (options) {
      return `must be one of: ${options}.`
    }
  }
  if (normalized.startsWith("expected ")) {
    return "has an invalid value format."
  }
  if (normalized.includes("invalid json")) {
    return "has an invalid JSON format."
  }
  if (normalized.includes("multiple json objects")) {
    return "must contain exactly one JSON object."
  }
  if (normalized.includes("request body is required")) {
    return "request body is required."
  }
  if (normalized.includes("must be less than or equal to dateto")) {
    return "from date cannot be later than to date."
  }

  if (field) {
    return "has an invalid value."
  }
  return "request format is invalid."
}

function deriveFieldError(field: string, message: string) {
  return { field, message }
}

function parseRawBackendMessage(message: string) {
  const normalizedMessage = normalizeBackendMessage(message)
  const normalized = normalizeText(normalizedMessage)

  if (!normalized) {
    return { reason: "", fieldErrors: {} as Record<string, string> }
  }

  if (normalized.includes("duplicate key value violates unique constraint")) {
    const constraintMatch = normalizedMessage.match(/unique constraint\s+"([^"]+)"/i)
    const field = constraintMatch?.[1] ? constraintFieldByName[constraintMatch[1]] : ""
    if (field) {
      const detail = deriveFieldError(field, "is already in use.")
      return {
        reason: `${toUserFieldLabel(field)} ${detail.message}`,
        fieldErrors: { [field]: detail.message },
      }
    }
    return {
      reason: "The submitted value is already in use.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("violates foreign key constraint")) {
    const constraintMatch = normalizedMessage.match(/foreign key constraint\s+"([^"]+)"/i)
    const field = constraintMatch?.[1] ? constraintFieldByName[constraintMatch[1]] : ""
    if (field) {
      const detail = deriveFieldError(field, "references data that does not exist.")
      return {
        reason: `${toUserFieldLabel(field)} ${detail.message}`,
        fieldErrors: { [field]: detail.message },
      }
    }
    return {
      reason: "The referenced data was not found.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("violates not-null constraint")) {
    const columnMatch = normalizedMessage.match(/column\s+"([^"]+)"/i)
    const field = columnMatch?.[1] ? toFieldKey(columnMatch[1]) : ""
    if (field) {
      const detail = deriveFieldError(field, "is required.")
      return {
        reason: `${toUserFieldLabel(field)} ${detail.message}`,
        fieldErrors: { [field]: detail.message },
      }
    }
  }

  if (normalized.includes("invalid input syntax for type date")) {
    return {
      reason: "Invalid date format. Use YYYY-MM-DD.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("invalid input syntax for type time")) {
    return {
      reason: "Invalid time format. Use HH:mm.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("invalid manager status") || normalized.includes("invalid zookeeper status") || normalized.includes("invalid cage status")) {
    const detail = deriveFieldError("status", "has an invalid status value.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (
    normalized.includes("date and time must be now or in the future") ||
    normalized.includes("task date and time must be now or in the future")
  ) {
    const detail = deriveFieldError("date", "date and time cannot be in the past.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("invalid task priority")) {
    const detail = deriveFieldError("priority", "has an invalid priority value.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("invalid task type")) {
    const detail = deriveFieldError("type", "has an invalid task type.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("repetitive tasks require at least one repeat day")) {
    const detail = deriveFieldError("repeatDays", "at least one repeat day must be selected.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("current occupancy cannot exceed capacity")) {
    const detail = deriveFieldError("currentOccupancy", "cannot exceed capacity.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("invalid health status")) {
    const detail = deriveFieldError("healthStatus", "has an invalid health status.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("invalid gender")) {
    const detail = deriveFieldError("gender", "has an invalid gender value.")
    return {
      reason: `${toUserFieldLabel(detail.field)} ${detail.message}`,
      fieldErrors: { [detail.field]: detail.message },
    }
  }

  if (normalized.includes("account not found")) {
    return {
      reason: "No account was found for the provided email.",
      fieldErrors: {},
    }
  }
  if (normalized.includes("invalid email or password")) {
    return {
      reason: "Email or password is incorrect.",
      fieldErrors: {},
    }
  }
  if (normalized.includes("notification not found")) {
    return {
      reason: "The selected notification was not found.",
      fieldErrors: {},
    }
  }
  if (normalized.includes("profile not found")) {
    return {
      reason: "The profile record was not found.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("task not found")) {
    return {
      reason: "The selected task was not found.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("payload validation failed")) {
    return {
      reason: "Submitted data is invalid. Please review the input fields.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("query parameter validation failed")) {
    return {
      reason: "Invalid query filters. Please review the request parameters.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("path parameter validation failed")) {
    return {
      reason: "Invalid URL parameter.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("request body contains malformed json")) {
    return {
      reason: "Request payload format is invalid.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("request body contains unknown fields")) {
    return {
      reason: "The request contains unknown fields.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("request body contains invalid field types")) {
    return {
      reason: "The request contains invalid field types.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("request body must not be empty") || normalized.includes("request body is required")) {
    return {
      reason: "Request body is required.",
      fieldErrors: {},
    }
  }

  if (normalized.includes("request body must contain only one json object")) {
    return {
      reason: "Request must contain exactly one JSON object.",
      fieldErrors: {},
    }
  }

  return {
    reason: "",
    fieldErrors: {},
  }
}

function toUserMessageFromBackendMessage(message: string) {
  const normalizedMessage = normalizeBackendMessage(message)
  const normalized = normalizeText(normalizedMessage)
  if (!normalized) return ""

  const parsed = parseRawBackendMessage(normalizedMessage)
  if (parsed.reason) return parsed.reason

  if (normalized.includes("account not found")) {
    return "No account was found for the provided email."
  }
  if (normalized.includes("invalid email or password")) {
    return "Email or password is incorrect."
  }
  if (normalized === "requested data was not found" || normalized.includes("data was not found")) {
    return "The requested data was not found."
  }
  if (normalized.includes("notification not found")) {
    return "The selected notification was not found."
  }
  if (normalized.includes("profile not found")) {
    return "The profile record was not found."
  }
  if (normalized.includes("task not found")) {
    return "The selected task was not found."
  }
  if (normalized.includes("query parameter validation failed")) {
    return "The submitted query filters are invalid."
  }
  if (normalized.includes("path parameter validation failed")) {
    return "The submitted URL parameter is invalid."
  }
  if (normalized.includes("payload validation failed")) {
    return "Submitted data is invalid. Please review the input fields."
  }
  if (normalized.includes("duplicate value for")) {
    const fieldMatch = message.match(/duplicate value for\s+([a-zA-Z0-9_]+)/i)
    if (fieldMatch?.[1]) {
      const label = toUserFieldLabel(fieldMatch[1])
      return `${label} is already in use.`
    }
    return "The submitted value is already in use."
  }
  if (normalized.includes("referenced") && normalized.includes("does not exist")) {
    const fieldMatch = message.match(/referenced\s+([a-zA-Z0-9_]+)\s+does not exist/i)
    if (fieldMatch?.[1]) {
      const label = toUserFieldLabel(fieldMatch[1])
      return `${label} references data that does not exist.`
    }
    return "The referenced data was not found."
  }
  if (normalized.includes("request body contains malformed json")) {
    return "The submitted payload format is invalid."
  }
  if (normalized.includes("request body contains unknown fields")) {
    return "The request contains unknown fields."
  }
  if (normalized.includes("request body contains invalid field types")) {
    return "The request contains invalid field types."
  }
  if (normalized.includes("request body must not be empty") || normalized.includes("request body is required")) {
    return "Request payload is required."
  }
  if (normalized.includes("request body must contain only one json object")) {
    return "Request must contain exactly one JSON object."
  }
  return ""
}

function toUserMessage(error: ApiError, fallback: string) {
  const code = error.code.toUpperCase()
  switch (code) {
    case "NETWORK_ERROR":
      return "Unable to connect to the server. Please check your connection and try again."
    case "UNAUTHORIZED":
      return "Email or password is incorrect."
    case "VALIDATION_ERROR":
    case "BAD_REQUEST":
      return "Some fields are invalid. Please review your input."
    case "CONFLICT":
      return "Submitted data conflicts with an existing record."
    case "NOT_FOUND":
      return "The requested data was not found."
    case "INTERNAL_ERROR":
      return "A server error occurred. Please try again shortly."
    default:
      if (error.status === 0) {
        return "Unable to connect to the server. Please check your connection and try again."
      }
      if (error.status >= 500) {
        return "A server error occurred. Please try again shortly."
      }
      return fallback || DEFAULT_USER_ERROR_MESSAGE
  }
}

function isGenericFallbackMessage(fallback: string) {
  const normalized = normalizeText(fallback)
  return (
    normalized === normalizeText(DEFAULT_FALLBACK_MESSAGE) ||
    normalized === normalizeText(DEFAULT_USER_ERROR_MESSAGE) ||
    normalized === "failed to load data" ||
    normalized === "unexpected error"
  )
}

function joinContextAndReason(context: string, reason: string) {
  const contextValue = context.trim()
  const reasonValue = reason.trim()
  if (!contextValue) return reasonValue
  if (!reasonValue) return contextValue
  if (contextValue.toLowerCase().includes(reasonValue.toLowerCase())) return contextValue
  return `${contextValue} Cause: ${reasonValue}`
}

function getPrimaryErrorReason(error: ApiError) {
  const detailLines = error.details.map((item) => {
    const detailMessage = toUserDetailMessage(item.field, item.message)
    const label = toUserFieldLabel(item.field)
    return label ? `${label}: ${detailMessage}` : detailMessage
  })
  if (detailLines.length > 0) {
    return detailLines[0]
  }

  const fromBackendMessage = toUserMessageFromBackendMessage(error.message)
  if (fromBackendMessage) return fromBackendMessage
  return ""
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiError) {
    const reason = getPrimaryErrorReason(error)
    const hasContext = fallback.trim() !== "" && !isGenericFallbackMessage(fallback)
    if (reason) {
      return hasContext ? joinContextAndReason(fallback, reason) : reason
    }

    const baseMessage = toUserMessage(error, fallback)
    if (hasContext && baseMessage !== fallback) {
      return joinContextAndReason(fallback, baseMessage)
    }
    return baseMessage || fallback || DEFAULT_USER_ERROR_MESSAGE
  }

  if (error instanceof Error && error.message.trim()) {
    const reason = toUserMessageFromBackendMessage(error.message)
    if (reason) {
      return isGenericFallbackMessage(fallback) ? reason : joinContextAndReason(fallback, reason)
    }
  }

  if (error instanceof Error) return fallback || DEFAULT_USER_ERROR_MESSAGE
  return fallback || DEFAULT_USER_ERROR_MESSAGE
}

export function getErrorDetails(error: unknown): string[] {
  if (!(error instanceof ApiError)) {
    if (error instanceof Error && error.message.trim()) {
      const parsed = parseRawBackendMessage(error.message)
      return parsed.reason ? [parsed.reason] : []
    }
    return []
  }

  const mappedFromDetails = error.details.map((item) => {
    const detailMessage = toUserDetailMessage(item.field, item.message)
    const fieldLabel = toUserFieldLabel(item.field)
    return fieldLabel ? `${fieldLabel}: ${detailMessage}` : detailMessage
  })
  if (mappedFromDetails.length > 0) return mappedFromDetails

  const parsed = parseRawBackendMessage(error.message)
  return parsed.reason ? [parsed.reason] : []
}

export function getErrorFieldMap(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) {
    if (error instanceof Error && error.message.trim()) {
      return parseRawBackendMessage(error.message).fieldErrors
    }
    return {}
  }

  const mappedFromDetails = error.details.reduce<Record<string, string>>((result, item) => {
    if (!item.field) return result
    if (!result[item.field]) {
      result[item.field] = toUserDetailMessage(item.field, item.message)
    }
    return result
  }, {})
  if (Object.keys(mappedFromDetails).length > 0) return mappedFromDetails

  return parseRawBackendMessage(error.message).fieldErrors
}

function clone<T>(value: T): T {
  return structuredClone(value)
}

function shouldUseBackend() {
  return Boolean(API_BASE_URL)
}

function buildURL(path: string, query?: Record<string, string | undefined>) {
  if (!API_BASE_URL) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.")
  }

  const url = new URL(`${API_BASE_URL}${path}`)
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return
      url.searchParams.set(key, value)
    })
  }
  return url.toString()
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  query?: Record<string, string | undefined>,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(buildURL(path, query), {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
      cache: "no-store",
    })
  } catch (error) {
    const message = getErrorMessage(error, "Unable to connect to the API server.")
    throw new ApiError("Unable to connect to the API server.", 0, "NETWORK_ERROR", [{ message }])
  }

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null
    try {
      payload = parseApiErrorPayload(await response.json())
    } catch {
      // ignore invalid JSON error payload
    }
    const code = payload?.code?.trim() || `HTTP_${response.status}`
    const message = payload?.message?.trim() || defaultErrorMessage(response.status)
    const details = payload?.details ?? []
    throw new ApiError(message, response.status, code, details)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

function sleep(ms = NETWORK_DELAY_MS) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })
}

function id(prefix: string) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function isoToday() {
  return new Date().toISOString().slice(0, 10)
}

function weekdayFromDate(date: string): Weekday {
  return weekdayByIndex[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

function compareTaskDateTime(a: Task, b: Task) {
  const aKey = `${a.date}T${a.time}`
  const bKey = `${b.date}T${b.time}`
  if (aKey === bKey) return a.title.localeCompare(b.title)
  return aKey.localeCompare(bKey)
}

function getWeekStart(date: string) {
  const current = new Date(`${date}T00:00:00Z`)
  const day = current.getUTCDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  current.setUTCDate(current.getUTCDate() + mondayOffset)
  return current
}

function formatIsoDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function getZookeeperName(idValue: string) {
  return mockDb.zookeepers.find((item) => item.id === idValue)?.name ?? "Unknown"
}

function getCageName(idValue: string) {
  return mockDb.cages.find((item) => item.id === idValue)?.name ?? "General Area"
}

function getAnimalName(idValue: string) {
  return mockDb.animals.find((item) => item.id === idValue)?.name ?? "Not specified"
}

function filterTasks(tasks: Task[], filters?: TaskFilters) {
  if (!filters) return tasks

  return tasks.filter((task) => {
    const searchTerm = filters.search?.trim().toLowerCase() ?? ""
    const matchesSearch =
      !searchTerm ||
      task.title.toLowerCase().includes(searchTerm) ||
      task.description.toLowerCase().includes(searchTerm) ||
      getZookeeperName(task.assignedTo).toLowerCase().includes(searchTerm) ||
      (task.cageId ? getCageName(task.cageId).toLowerCase().includes(searchTerm) : false) ||
      (task.animalId ? getAnimalName(task.animalId).toLowerCase().includes(searchTerm) : false)

    const matchesStatus = !filters.status || filters.status === "all" || task.status === filters.status
    const matchesAssignee =
      !filters.assignedTo || filters.assignedTo === "all" || task.assignedTo === filters.assignedTo
    const matchesDateFrom = !filters.dateFrom || task.date >= filters.dateFrom
    const matchesDateTo = !filters.dateTo || task.date <= filters.dateTo

    return matchesSearch && matchesStatus && matchesAssignee && matchesDateFrom && matchesDateTo
  })
}

function buildWeeklyChart(tasks: Task[], referenceDate = DEFAULT_REPORT_DATE): WeeklyChartPoint[] {
  const start = getWeekStart(referenceDate)

  return orderedWeekdays.map((label, index) => {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() + index)
    const isoDate = formatIsoDate(day)
    const dayTasks = tasks.filter((task) => task.date === isoDate)
    return {
      day: label,
      completed: dayTasks.filter((task) => task.status === "completed").length,
      pending: dayTasks.filter((task) => task.status !== "completed").length,
    }
  })
}

function buildDailyActivities(date = DEFAULT_REPORT_DATE): ActivityItem[] {
  const fromTaskEvents = mockDb.tasks
    .filter((task) => task.date === date)
    .slice(0, 5)
    .map((task) => ({
      id: `activity-${task.id}`,
      action: task.status === "completed" ? "Task Completed" : "Task Updated",
      description: `${getZookeeperName(task.assignedTo)} - ${task.title}`,
      time: task.time,
      type: task.status === "completed" ? "success" : task.status === "overdue" ? "warning" : "info",
    })) satisfies ActivityItem[]

  if (fromTaskEvents.length > 0) return fromTaskEvents
  return clone(mockDb.activities)
}

export async function signInWithCredentials(email: string, password: string): Promise<AuthSession> {
  if (shouldUseBackend()) {
    return apiRequest<AuthSession>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })
  }

  await sleep()

  const normalized = email.trim().toLowerCase()
  const manager = mockDb.managers.find((item) => item.email.toLowerCase() === normalized)
  if (manager) {
    if (password !== "Manager@123") {
      throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED")
    }
    return {
      id: manager.id,
      name: manager.name,
      email: manager.email,
      role: "manager",
    }
  }

  const zookeeper = mockDb.zookeepers.find((item) => item.email.toLowerCase() === normalized)
  if (zookeeper) {
    if (password !== "Zookeeper@123") {
      throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED")
    }
    return {
      id: zookeeper.id,
      name: zookeeper.name,
      email: zookeeper.email,
      role: "zookeeper",
    }
  }

  throw new ApiError("Invalid email or password.", 401, "UNAUTHORIZED")
}

export async function getDashboardSummary(date = DEFAULT_REPORT_DATE): Promise<DashboardSummary> {
  if (shouldUseBackend()) {
    return apiRequest<DashboardSummary>("/api/v1/dashboard/summary", {}, { date })
  }

  await sleep()
  const tasksToday = mockDb.tasks.filter((task) => task.date === date)
  return {
    activeStaff: mockDb.zookeepers.filter((item) => item.status === "active").length,
    totalStaff: mockDb.zookeepers.length,
    tasksToday: tasksToday.length,
    completedToday: tasksToday.filter((task) => task.status === "completed").length,
    pendingToday: tasksToday.filter((task) => task.status === "pending").length,
    overdueToday: tasksToday.filter((task) => task.status === "overdue").length,
  }
}

export async function getWeeklyChart(referenceDate = DEFAULT_REPORT_DATE): Promise<WeeklyChartPoint[]> {
  if (shouldUseBackend()) {
    return apiRequest<WeeklyChartPoint[]>("/api/v1/dashboard/weekly", {}, { referenceDate })
  }

  await sleep()
  return buildWeeklyChart(mockDb.tasks, referenceDate)
}

export async function getRecentActivities(date = DEFAULT_REPORT_DATE): Promise<ActivityItem[]> {
  if (shouldUseBackend()) {
    return apiRequest<ActivityItem[]>("/api/v1/dashboard/activities", {}, { date })
  }

  await sleep()
  return buildDailyActivities(date)
}

function searchFromMock(role: string, userId: string, query: string, limit: number): SearchResult[] {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()
  const keyword = query.trim()
  const lowered = keyword.toLowerCase()

  if (!keyword || !normalizedRole || !normalizedUserId) return []

  if (normalizedRole === "zookeeper") {
    return clone(
      mockDb.tasks
        .filter(
          (task) =>
            task.assignedTo === normalizedUserId &&
            (task.title.toLowerCase().includes(lowered) || task.description.toLowerCase().includes(lowered)),
        )
        .slice(0, limit)
        .map((task) => ({
          id: task.id,
          type: "task",
          title: task.title,
          description: `${task.date} ${task.time}`,
          route: "/zookeeper",
        })),
    )
  }

  const results: SearchResult[] = []
  for (const task of mockDb.tasks) {
    if (results.length >= limit) break
    if (task.title.toLowerCase().includes(lowered) || task.description.toLowerCase().includes(lowered)) {
      results.push({
        id: task.id,
        type: "task",
        title: task.title,
        description: `${task.date} ${task.time}`,
        route: `/manager/tasks?search=${encodeURIComponent(keyword)}`,
      })
    }
  }
  for (const manager of mockDb.managers) {
    if (results.length >= limit) break
    if (manager.name.toLowerCase().includes(lowered) || manager.email.toLowerCase().includes(lowered)) {
      results.push({
        id: manager.id,
        type: "manager",
        title: manager.name,
        description: manager.email,
        route: `/manager/managers?search=${encodeURIComponent(manager.name)}`,
      })
    }
  }
  for (const zookeeper of mockDb.zookeepers) {
    if (results.length >= limit) break
    if (
      zookeeper.name.toLowerCase().includes(lowered) ||
      zookeeper.email.toLowerCase().includes(lowered) ||
      zookeeper.specialization.toLowerCase().includes(lowered)
    ) {
      results.push({
        id: zookeeper.id,
        type: "zookeeper",
        title: zookeeper.name,
        description: zookeeper.specialization,
        route: `/manager/zookeepers?search=${encodeURIComponent(zookeeper.name)}`,
      })
    }
  }
  for (const cage of mockDb.cages) {
    if (results.length >= limit) break
    if (cage.name.toLowerCase().includes(lowered) || cage.zone.toLowerCase().includes(lowered)) {
      results.push({
        id: cage.id,
        type: "cage",
        title: cage.name,
        description: cage.zone,
        route: `/manager/master-data?search=${encodeURIComponent(cage.name)}`,
      })
    }
  }
  for (const animal of mockDb.animals) {
    if (results.length >= limit) break
    if (animal.name.toLowerCase().includes(lowered) || animal.species.toLowerCase().includes(lowered)) {
      results.push({
        id: animal.id,
        type: "animal",
        title: animal.name,
        description: animal.species,
        route: `/manager/master-data?search=${encodeURIComponent(animal.name)}`,
      })
    }
  }
  return clone(results.slice(0, limit))
}

export async function searchGlobal(role: string, userId: string, query: string, limit = 8): Promise<SearchResult[]> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()
  const keyword = query.trim()

  if (!keyword || !normalizedRole || !normalizedUserId) return []

  if (shouldUseBackend()) {
    try {
      return await apiRequest<SearchResult[]>("/api/v1/search", {}, {
        role: normalizedRole,
        userId: normalizedUserId,
        query: keyword,
        limit: String(limit),
      })
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
      return searchFromMock(normalizedRole, normalizedUserId, keyword, limit)
    }
  }

  await sleep(100)
  return searchFromMock(normalizedRole, normalizedUserId, keyword, limit)
}

export async function listNotifications(role: string, userId: string): Promise<NotificationItem[]> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()
  if (!normalizedRole || !normalizedUserId) return []

  if (shouldUseBackend()) {
    try {
      return await apiRequest<NotificationItem[]>("/api/v1/notifications", {}, {
        role: normalizedRole,
        userId: normalizedUserId,
      })
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
    }
  }

  await sleep(100)
  return clone(
    mockDb.notifications
      .filter((item) => item.targetRole === normalizedRole && item.targetUserId === normalizedUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  )
}

export async function markNotificationRead(role: string, userId: string, notificationId: string): Promise<void> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()
  const normalizedNotificationId = notificationId.trim()
  if (!normalizedRole || !normalizedUserId || !normalizedNotificationId) return

  if (shouldUseBackend()) {
    try {
      await apiRequest<void>(`/api/v1/notifications/${normalizedNotificationId}/read`, {
        method: "POST",
      }, {
        role: normalizedRole,
        userId: normalizedUserId,
      })
      return
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
    }
  }

  await sleep(100)
  const index = mockDb.notifications.findIndex(
    (item) =>
      item.id === normalizedNotificationId &&
      item.targetRole === normalizedRole &&
      item.targetUserId === normalizedUserId,
  )
  if (index >= 0) {
    mockDb.notifications[index] = { ...mockDb.notifications[index], isRead: true }
  }
}

export async function markAllNotificationsRead(role: string, userId: string): Promise<void> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()
  if (!normalizedRole || !normalizedUserId) return

  if (shouldUseBackend()) {
    try {
      await apiRequest<void>("/api/v1/notifications/read-all", {
        method: "POST",
      }, {
        role: normalizedRole,
        userId: normalizedUserId,
      })
      return
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
    }
  }

  await sleep(100)
  mockDb.notifications = mockDb.notifications.map((item) =>
    item.targetRole === normalizedRole && item.targetUserId === normalizedUserId ? { ...item, isRead: true } : item,
  )
}

async function getUserProfileFromLegacyEndpoints(role: string, userId: string): Promise<UserProfile> {
  if (role === "zookeeper") {
    const zookeepers = await apiRequest<Zookeeper[]>("/api/v1/zookeepers")
    const zookeeper = zookeepers.find((item) => item.id === userId)
    if (!zookeeper) {
      throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
    }
    return {
      id: zookeeper.id,
      role: "zookeeper",
      name: zookeeper.name,
      email: zookeeper.email,
      phone: zookeeper.phone,
      specialization: zookeeper.specialization,
      status: zookeeper.status,
    }
  }

  const managers = await apiRequest<Manager[]>("/api/v1/managers")
  const manager = managers.find((item) => item.id === userId)
  if (!manager) {
    throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
  }
  return {
    id: manager.id,
    role: "manager",
    name: manager.name,
    email: manager.email,
    phone: manager.phone,
    department: manager.department,
    status: manager.status,
  }
}

async function updateUserProfileViaLegacyEndpoints(role: string, userId: string, payload: UpdateProfilePayload): Promise<UserProfile> {
  const current = await getUserProfileFromLegacyEndpoints(role, userId)

  if (role === "zookeeper") {
    await upsertZookeeper({
      id: userId,
      name: payload.name,
      email: current.email,
      phone: payload.phone,
      specialization: payload.specialization ?? current.specialization ?? "",
      status: current.status as "active" | "on-leave",
    })
    return getUserProfileFromLegacyEndpoints(role, userId)
  }

  await upsertManager({
    id: userId,
    name: payload.name,
    email: current.email,
    phone: payload.phone,
    department: payload.department ?? current.department ?? "",
    status: current.status as "active" | "inactive",
  })
  return getUserProfileFromLegacyEndpoints(role, userId)
}

export async function getUserProfile(role: string, userId: string): Promise<UserProfile> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()

  if (shouldUseBackend()) {
    try {
      return await apiRequest<UserProfile>("/api/v1/profile", {}, {
        role: normalizedRole,
        userId: normalizedUserId,
      })
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
      return getUserProfileFromLegacyEndpoints(normalizedRole, normalizedUserId)
    }
  }

  await sleep(120)
  if (normalizedRole === "zookeeper") {
    const zookeeper = mockDb.zookeepers.find((item) => item.id === normalizedUserId)
    if (!zookeeper) {
      throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
    }
    return clone({
      id: zookeeper.id,
      role: "zookeeper",
      name: zookeeper.name,
      email: zookeeper.email,
      phone: zookeeper.phone,
      specialization: zookeeper.specialization,
      status: zookeeper.status,
    })
  }

  const manager = mockDb.managers.find((item) => item.id === normalizedUserId)
  if (!manager) {
    throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
  }
  return clone({
    id: manager.id,
    role: "manager",
    name: manager.name,
    email: manager.email,
    phone: manager.phone,
    department: manager.department,
    status: manager.status,
  })
}

export async function updateUserProfile(role: string, userId: string, payload: UpdateProfilePayload): Promise<UserProfile> {
  const normalizedRole = role.trim().toLowerCase()
  const normalizedUserId = userId.trim()

  if (shouldUseBackend()) {
    try {
      return await apiRequest<UserProfile>("/api/v1/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      }, {
        role: normalizedRole,
        userId: normalizedUserId,
      })
    } catch (error) {
      if (!isMissingFeatureEndpointError(error)) throw error
      return updateUserProfileViaLegacyEndpoints(normalizedRole, normalizedUserId, payload)
    }
  }

  await sleep(140)
  if (normalizedRole === "zookeeper") {
    const index = mockDb.zookeepers.findIndex((item) => item.id === normalizedUserId)
    if (index < 0) {
      throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
    }
    mockDb.zookeepers[index] = {
      ...mockDb.zookeepers[index],
      name: payload.name,
      phone: payload.phone,
      specialization: payload.specialization ?? mockDb.zookeepers[index].specialization,
    }
    return getUserProfile(normalizedRole, normalizedUserId)
  }

  const index = mockDb.managers.findIndex((item) => item.id === normalizedUserId)
  if (index < 0) {
    throw new ApiError("The profile record was not found.", 404, "NOT_FOUND")
  }
  mockDb.managers[index] = {
    ...mockDb.managers[index],
    name: payload.name,
    phone: payload.phone,
    department: payload.department ?? mockDb.managers[index].department,
  }
  return getUserProfile(normalizedRole, normalizedUserId)
}

export async function listManagers(): Promise<Manager[]> {
  if (shouldUseBackend()) {
    return apiRequest<Manager[]>("/api/v1/managers")
  }

  await sleep()
  return clone(mockDb.managers).sort((a, b) => a.name.localeCompare(b.name))
}

export async function upsertManager(payload: UpsertManagerPayload): Promise<Manager> {
  if (shouldUseBackend()) {
    if (payload.id) {
      return apiRequest<Manager>(`/api/v1/managers/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    }

    return apiRequest<Manager>("/api/v1/managers", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  await sleep()
  if (payload.id) {
    const index = mockDb.managers.findIndex((item) => item.id === payload.id)
    if (index >= 0) {
      mockDb.managers[index] = { ...mockDb.managers[index], ...payload }
      return clone(mockDb.managers[index])
    }
  }

  const manager: Manager = {
    id: id("m"),
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    department: payload.department,
    status: payload.status,
  }
  mockDb.managers.push(manager)
  return clone(manager)
}

export async function deleteManager(idValue: string): Promise<void> {
  if (shouldUseBackend()) {
    await apiRequest<void>(`/api/v1/managers/${idValue}`, { method: "DELETE" })
    return
  }

  await sleep()
  mockDb.managers = mockDb.managers.filter((item) => item.id !== idValue)
}

export async function listZookeepers(): Promise<Zookeeper[]> {
  if (shouldUseBackend()) {
    return apiRequest<Zookeeper[]>("/api/v1/zookeepers")
  }

  await sleep()
  return clone(mockDb.zookeepers).sort((a, b) => a.name.localeCompare(b.name))
}

export async function upsertZookeeper(payload: UpsertZookeeperPayload): Promise<Zookeeper> {
  if (shouldUseBackend()) {
    if (payload.id) {
      return apiRequest<Zookeeper>(`/api/v1/zookeepers/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    }

    return apiRequest<Zookeeper>("/api/v1/zookeepers", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  await sleep()
  if (payload.id) {
    const index = mockDb.zookeepers.findIndex((item) => item.id === payload.id)
    if (index >= 0) {
      mockDb.zookeepers[index] = { ...mockDb.zookeepers[index], ...payload }
      return clone(mockDb.zookeepers[index])
    }
  }

  const zookeeper: Zookeeper = {
    id: id("zk"),
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    specialization: payload.specialization,
    status: payload.status,
    tasksCompleted: 0,
    joinDate: isoToday(),
  }
  mockDb.zookeepers.push(zookeeper)
  return clone(zookeeper)
}

export async function deleteZookeeper(idValue: string): Promise<void> {
  if (shouldUseBackend()) {
    await apiRequest<void>(`/api/v1/zookeepers/${idValue}`, { method: "DELETE" })
    return
  }

  await sleep()
  mockDb.zookeepers = mockDb.zookeepers.filter((item) => item.id !== idValue)
}

export async function listCages(): Promise<Cage[]> {
  if (shouldUseBackend()) {
    return apiRequest<Cage[]>("/api/v1/cages")
  }

  await sleep()
  return clone(mockDb.cages).sort((a, b) => a.name.localeCompare(b.name))
}

export async function upsertCage(payload: UpsertCagePayload): Promise<Cage> {
  if (shouldUseBackend()) {
    if (payload.id) {
      return apiRequest<Cage>(`/api/v1/cages/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    }

    return apiRequest<Cage>("/api/v1/cages", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  await sleep()
  if (payload.id) {
    const index = mockDb.cages.findIndex((item) => item.id === payload.id)
    if (index >= 0) {
      mockDb.cages[index] = { ...mockDb.cages[index], ...payload }
      return clone(mockDb.cages[index])
    }
  }

  const cage: Cage = { ...payload, id: id("c") }
  mockDb.cages.push(cage)
  return clone(cage)
}

export async function deleteCage(idValue: string): Promise<void> {
  if (shouldUseBackend()) {
    await apiRequest<void>(`/api/v1/cages/${idValue}`, { method: "DELETE" })
    return
  }

  await sleep()
  mockDb.cages = mockDb.cages.filter((item) => item.id !== idValue)
  mockDb.animals = mockDb.animals.filter((item) => item.cageId !== idValue)
}

export async function listAnimals(): Promise<Animal[]> {
  if (shouldUseBackend()) {
    return apiRequest<Animal[]>("/api/v1/animals")
  }

  await sleep()
  return clone(mockDb.animals).sort((a, b) => a.name.localeCompare(b.name))
}

export async function upsertAnimal(payload: UpsertAnimalPayload): Promise<Animal> {
  if (shouldUseBackend()) {
    if (payload.id) {
      return apiRequest<Animal>(`/api/v1/animals/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    }

    return apiRequest<Animal>("/api/v1/animals", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  await sleep()
  if (payload.id) {
    const index = mockDb.animals.findIndex((item) => item.id === payload.id)
    if (index >= 0) {
      mockDb.animals[index] = { ...mockDb.animals[index], ...payload }
      return clone(mockDb.animals[index])
    }
  }

  const animal: Animal = { ...payload, id: id("a") }
  mockDb.animals.push(animal)
  return clone(animal)
}

export async function deleteAnimal(idValue: string): Promise<void> {
  if (shouldUseBackend()) {
    await apiRequest<void>(`/api/v1/animals/${idValue}`, { method: "DELETE" })
    return
  }

  await sleep()
  mockDb.animals = mockDb.animals.filter((item) => item.id !== idValue)
}

export async function listTasks(filters?: TaskFilters): Promise<Task[]> {
  if (shouldUseBackend()) {
    return apiRequest<Task[]>("/api/v1/tasks", {}, {
      search: filters?.search,
      status: filters?.status,
      assignedTo: filters?.assignedTo,
      dateFrom: filters?.dateFrom,
      dateTo: filters?.dateTo,
    })
  }

  await sleep()
  const filtered = filterTasks(mockDb.tasks, filters)
  return clone(filtered.sort(compareTaskDateTime))
}

export async function listReports(filters?: ReportFilters): Promise<Task[]> {
  if (shouldUseBackend()) {
    return apiRequest<Task[]>("/api/v1/reports", {}, {
      zookeeperId: filters?.zookeeperId,
      dateFrom: filters?.dateFrom,
      dateTo: filters?.dateTo,
    })
  }

  await sleep()
  const normalizedTaskFilters: TaskFilters = {
    assignedTo: filters?.zookeeperId,
    dateFrom: filters?.dateFrom,
    dateTo: filters?.dateTo,
  }
  return clone(filterTasks(mockDb.tasks, normalizedTaskFilters).sort(compareTaskDateTime))
}

export async function listScheduleForZookeeper(zookeeperId: string): Promise<Task[]> {
  if (shouldUseBackend()) {
    if (!zookeeperId) return []
    return apiRequest<Task[]>(`/api/v1/schedule/${zookeeperId}`)
  }

  await sleep()
  return clone(
    mockDb.tasks
      .filter((task) => task.assignedTo === zookeeperId)
      .sort(compareTaskDateTime),
  )
}

export async function createTask(payload: CreateTaskPayload): Promise<Task> {
  if (shouldUseBackend()) {
    return apiRequest<Task>("/api/v1/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  await sleep()

  if (payload.type === "repetitive" && (!payload.repeatDays || payload.repeatDays.length === 0)) {
    throw new Error("Repetitive tasks require at least one repeat day.")
  }
  const scheduledAt = new Date(`${payload.date}T${payload.time}`)
  const now = new Date()
  now.setSeconds(0, 0)
  if (!Number.isNaN(scheduledAt.getTime()) && scheduledAt < now) {
    throw new Error("Task date and time must be now or in the future.")
  }

  let resolvedCageId = payload.cageId ?? null
  const resolvedAnimalId = payload.animalId ?? null

  if (resolvedAnimalId && !resolvedCageId) {
    resolvedCageId = mockDb.animals.find((item) => item.id === resolvedAnimalId)?.cageId ?? null
  }

  const task: Task = {
    id: id("t"),
    title: payload.title,
    description: payload.description,
    assignedTo: payload.assignedTo,
    date: payload.date,
    time: payload.time,
    status: "pending",
    priority: payload.priority,
    type: payload.type,
    repeatDays: payload.type === "repetitive" ? [...(payload.repeatDays ?? [])] : [],
    cageId: resolvedCageId,
    animalId: resolvedAnimalId,
  }

  mockDb.tasks.push(task)
  mockDb.activities.unshift({
    id: id("ra"),
    action: "Task Assigned",
    description: `${task.title} assigned to ${getZookeeperName(task.assignedTo)}.`,
    time: task.time,
    type: "info",
  })

  return clone(task)
}

export async function completeTask(payload: CompleteTaskPayload): Promise<Task> {
  if (shouldUseBackend()) {
    return apiRequest<Task>(`/api/v1/tasks/${payload.id}/complete`, {
      method: "POST",
      body: JSON.stringify({ notes: payload.notes }),
    })
  }

  await sleep()
  const index = mockDb.tasks.findIndex((task) => task.id === payload.id)
  if (index < 0) {
    throw new Error("Task not found.")
  }

  const completedTask: Task = {
    ...mockDb.tasks[index],
    status: "completed",
    completedAt: new Date().toISOString(),
    notes: payload.notes?.trim() ? payload.notes.trim() : mockDb.tasks[index].notes,
  }
  mockDb.tasks[index] = completedTask

  const zookeeperIndex = mockDb.zookeepers.findIndex((item) => item.id === completedTask.assignedTo)
  if (zookeeperIndex >= 0) {
    mockDb.zookeepers[zookeeperIndex] = {
      ...mockDb.zookeepers[zookeeperIndex],
      tasksCompleted: mockDb.zookeepers[zookeeperIndex].tasksCompleted + 1,
    }
  }

  mockDb.activities.unshift({
    id: id("ra"),
    action: "Task Completed",
    description: `${getZookeeperName(completedTask.assignedTo)} completed ${completedTask.title}.`,
    time: new Date().toISOString().slice(11, 16),
    type: "success",
  })

  return clone(completedTask)
}

export function resolveWeekdayLabel(date: string): Weekday {
  return weekdayFromDate(date)
}

export function getReferenceDate() {
  return DEFAULT_REPORT_DATE
}

export function getWeekDates(referenceDate = DEFAULT_REPORT_DATE) {
  const start = getWeekStart(referenceDate)
  return orderedWeekdays.map((label, index) => {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + index)
    return {
      label,
      date: formatIsoDate(date),
    }
  })
}
