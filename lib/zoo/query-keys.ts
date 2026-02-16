import type { ReportFilters, TaskFilters } from "@/lib/zoo/types"

export const zooQueryKeys = {
  dashboard: {
    all: ["dashboard"] as const,
    byDate: (date: string) => ["dashboard", date] as const,
  },
  activity: {
    all: ["activity"] as const,
  },
  weeklyChart: {
    all: ["weekly-chart"] as const,
  },
  managers: {
    all: ["managers"] as const,
  },
  zookeepers: {
    all: ["zookeepers"] as const,
  },
  cages: {
    all: ["cages"] as const,
  },
  animals: {
    all: ["animals"] as const,
  },
  tasks: {
    all: ["tasks"] as const,
    list: (filters?: TaskFilters) => ["tasks", filters ?? {}] as const,
  },
  reports: {
    all: ["reports"] as const,
    list: (filters?: ReportFilters) => ["reports", filters ?? {}] as const,
  },
  schedule: {
    all: ["schedule"] as const,
    byUser: (zookeeperId: string) => ["schedule", zookeeperId] as const,
  },
  search: {
    all: ["search"] as const,
    list: (role: string, userId: string, query: string) => ["search", role, userId, query] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    byUser: (role: string, userId: string) => ["notifications", role, userId] as const,
  },
  profile: {
    all: ["profile"] as const,
    byUser: (role: string, userId: string) => ["profile", role, userId] as const,
  },
}
