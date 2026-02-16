export interface FieldValidationError {
  field: string
  message: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^[0-9+()\-\s]{8,20}$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/

const fieldLabels: Record<string, string> = {
  assignedTo: "Assign To",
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
  name: "Name",
  password: "Password",
  phone: "Phone",
  priority: "Priority",
  repeatDays: "Repeat Days",
  species: "Species",
  specialization: "Specialization",
  status: "Status",
  time: "Time",
  title: "Task Title",
  type: "Task Type",
  zone: "Zone",
}

export function isValidEmail(value: string) {
  return emailPattern.test(value.trim())
}

export function isValidPhone(value: string) {
  return phonePattern.test(value.trim())
}

export function isValidISODate(value: string) {
  const candidate = value.trim()
  if (!datePattern.test(candidate)) return false
  const date = new Date(`${candidate}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === candidate
}

export function isValidTime(value: string) {
  return timePattern.test(value.trim())
}

export function isDateTimeInPast(dateValue: string, timeValue: string) {
  const candidate = new Date(`${dateValue.trim()}T${timeValue.trim()}`)
  if (Number.isNaN(candidate.getTime())) return false

  const now = new Date()
  now.setSeconds(0, 0)
  return candidate < now
}

export function formatValidationMessage(errors: FieldValidationError[]) {
  if (errors.length === 0) return ""

  const seen = new Set<string>()
  const uniqueErrors = errors.filter((item) => {
    const key = `${item.field}:${item.message}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  return uniqueErrors
    .map((item) => `- ${fieldLabels[item.field] ?? item.field}: ${item.message}`)
    .join("\n")
}
