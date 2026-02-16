export type UserRole = "manager" | "zookeeper"

export type TaskStatus = "pending" | "completed" | "overdue"
export type TaskPriority = "low" | "medium" | "high"
export type TaskType = "repetitive" | "non-repetitive"
export type Weekday = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun"

export interface AuthSession {
  id: string
  name: string
  email: string
  role: UserRole
}

export interface SearchResult {
  id: string
  type: "task" | "manager" | "zookeeper" | "cage" | "animal"
  title: string
  description: string
  route: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  severity: "info" | "success" | "warning" | "critical"
  isRead: boolean
  route?: string
  createdAt: string
  targetRole?: UserRole
  targetUserId?: string
}

export interface UserProfile {
  id: string
  role: UserRole
  name: string
  email: string
  phone: string
  department?: string
  specialization?: string
  status: string
}

export interface Manager {
  id: string
  name: string
  email: string
  phone: string
  department: string
  status: "active" | "inactive"
}

export interface Zookeeper {
  id: string
  name: string
  email: string
  phone: string
  specialization: string
  status: "active" | "on-leave"
  tasksCompleted: number
  joinDate: string
}

export interface Cage {
  id: string
  name: string
  zone: string
  capacity: number
  currentOccupancy: number
  status: "active" | "maintenance"
}

export interface Animal {
  id: string
  name: string
  species: string
  cageId: string
  age: number
  healthStatus: "healthy" | "under-observation" | "critical"
  gender: "male" | "female"
}

export interface Task {
  id: string
  title: string
  description: string
  assignedTo: string
  date: string
  time: string
  status: TaskStatus
  priority: TaskPriority
  type: TaskType
  repeatDays: Weekday[]
  cageId?: string | null
  animalId?: string | null
  notes?: string
  completedAt?: string
}

export interface WeeklyChartPoint {
  day: Weekday
  completed: number
  pending: number
}

export interface ActivityItem {
  id: string
  action: string
  description: string
  time: string
  type: "success" | "warning" | "info" | "neutral"
}

export interface DashboardSummary {
  activeStaff: number
  totalStaff: number
  tasksToday: number
  completedToday: number
  pendingToday: number
  overdueToday: number
}

export interface TaskFilters {
  search?: string
  status?: TaskStatus | "all"
  assignedTo?: string | "all"
  dateFrom?: string
  dateTo?: string
}

export interface ReportFilters {
  dateFrom?: string
  dateTo?: string
  zookeeperId?: string | "all"
}

export interface UpsertManagerPayload {
  id?: string
  name: string
  email: string
  phone: string
  department: string
  status: "active" | "inactive"
}

export interface UpsertZookeeperPayload {
  id?: string
  name: string
  email: string
  phone: string
  specialization: string
  status: "active" | "on-leave"
}

export interface UpsertCagePayload {
  id?: string
  name: string
  zone: string
  capacity: number
  currentOccupancy: number
  status: "active" | "maintenance"
}

export interface UpsertAnimalPayload {
  id?: string
  name: string
  species: string
  cageId: string
  age: number
  healthStatus: "healthy" | "under-observation" | "critical"
  gender: "male" | "female"
}

export interface CreateTaskPayload {
  title: string
  description: string
  assignedTo: string
  date: string
  time: string
  priority: TaskPriority
  type: TaskType
  repeatDays?: Weekday[]
  cageId?: string | null
  animalId?: string | null
}

export interface CompleteTaskPayload {
  id: string
  notes?: string
}

export interface UpdateProfilePayload {
  name: string
  phone: string
  department?: string
  specialization?: string
}
