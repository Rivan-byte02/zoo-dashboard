"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
  type QueryClient,
} from "@tanstack/react-query"
import * as zooApi from "@/lib/zoo/api"
import { zooQueryKeys } from "@/lib/zoo/query-keys"
import { toast } from "@/hooks/use-toast"
import type {
  CreateTaskPayload,
  ReportFilters,
  TaskFilters,
  UpdateProfilePayload,
  UpsertAnimalPayload,
  UpsertCagePayload,
  UpsertManagerPayload,
  UpsertZookeeperPayload,
} from "@/lib/zoo/types"

function notifyMutationError(error: unknown, fallbackMessage: string) {
  const message = zooApi.getErrorMessage(error, fallbackMessage)

  toast({
    variant: "destructive",
    title: "Action failed",
    description: message,
  })
}

async function invalidateOperationalData(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.dashboard.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.activity.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.weeklyChart.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.tasks.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.reports.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.schedule.all }),
    queryClient.invalidateQueries({ queryKey: zooQueryKeys.zookeepers.all }),
  ])
}

export function useDashboardSummary(date = zooApi.getReferenceDate()) {
  return useQuery({
    queryKey: zooQueryKeys.dashboard.byDate(date),
    queryFn: () => zooApi.getDashboardSummary(date),
  })
}

export function useWeeklyChart(date = zooApi.getReferenceDate()) {
  return useQuery({
    queryKey: [...zooQueryKeys.weeklyChart.all, date],
    queryFn: () => zooApi.getWeeklyChart(date),
  })
}

export function useRecentActivities(date = zooApi.getReferenceDate()) {
  return useQuery({
    queryKey: [...zooQueryKeys.activity.all, date],
    queryFn: () => zooApi.getRecentActivities(date),
  })
}

export function useManagers() {
  return useQuery({
    queryKey: zooQueryKeys.managers.all,
    queryFn: zooApi.listManagers,
  })
}

export function useUpsertManager() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertManagerPayload) => zooApi.upsertManager(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.managers.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to save manager data.")
    },
  })
}

export function useDeleteManager() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => zooApi.deleteManager(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.managers.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to delete manager data.")
    },
  })
}

export function useZookeepers() {
  return useQuery({
    queryKey: zooQueryKeys.zookeepers.all,
    queryFn: zooApi.listZookeepers,
  })
}

export function useUpsertZookeeper() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertZookeeperPayload) => zooApi.upsertZookeeper(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.zookeepers.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to save zookeeper data.")
    },
  })
}

export function useDeleteZookeeper() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => zooApi.deleteZookeeper(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.zookeepers.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to delete zookeeper data.")
    },
  })
}

export function useCages() {
  return useQuery({
    queryKey: zooQueryKeys.cages.all,
    queryFn: zooApi.listCages,
  })
}

export function useUpsertCage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertCagePayload) => zooApi.upsertCage(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.cages.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to save cage data.")
    },
  })
}

export function useDeleteCage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => zooApi.deleteCage(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: zooQueryKeys.cages.all }),
        queryClient.invalidateQueries({ queryKey: zooQueryKeys.animals.all }),
      ])
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to delete cage data.")
    },
  })
}

export function useAnimals() {
  return useQuery({
    queryKey: zooQueryKeys.animals.all,
    queryFn: zooApi.listAnimals,
  })
}

export function useUpsertAnimal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertAnimalPayload) => zooApi.upsertAnimal(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.animals.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to save animal data.")
    },
  })
}

export function useDeleteAnimal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => zooApi.deleteAnimal(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.animals.all })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to delete animal data.")
    },
  })
}

export function useTasks(filters?: TaskFilters) {
  return useQuery({
    queryKey: zooQueryKeys.tasks.list(filters),
    queryFn: () => zooApi.listTasks(filters),
    placeholderData: keepPreviousData,
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateTaskPayload) => zooApi.createTask(payload),
    onSuccess: async () => {
      await invalidateOperationalData(queryClient)
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to create task.")
    },
  })
}

export function useCompleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: zooApi.completeTask,
    onSuccess: async () => {
      await invalidateOperationalData(queryClient)
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to complete task.")
    },
  })
}

export function useReports(filters?: ReportFilters): UseQueryResult<Awaited<ReturnType<typeof zooApi.listReports>>> {
  return useQuery({
    queryKey: zooQueryKeys.reports.list(filters),
    queryFn: () => zooApi.listReports(filters),
    placeholderData: keepPreviousData,
  })
}

export function useZookeeperSchedule(zookeeperId: string) {
  return useQuery({
    queryKey: zooQueryKeys.schedule.byUser(zookeeperId),
    queryFn: () => zooApi.listScheduleForZookeeper(zookeeperId),
    enabled: Boolean(zookeeperId),
  })
}

export function useGlobalSearch(role: string, userId: string, query: string) {
  return useQuery({
    queryKey: zooQueryKeys.search.list(role, userId, query),
    queryFn: () => zooApi.searchGlobal(role, userId, query, 8),
    enabled: Boolean(role && userId && query.trim().length >= 2),
  })
}

export function useNotifications(role: string, userId: string) {
  return useQuery({
    queryKey: zooQueryKeys.notifications.byUser(role, userId),
    queryFn: () => zooApi.listNotifications(role, userId),
    enabled: Boolean(role && userId),
  })
}

export function useMarkNotificationRead(role: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (notificationId: string) => zooApi.markNotificationRead(role, userId, notificationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.notifications.byUser(role, userId) })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to update notification status.")
    },
  })
}

export function useMarkAllNotificationsRead(role: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => zooApi.markAllNotificationsRead(role, userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.notifications.byUser(role, userId) })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to update notifications.")
    },
  })
}

export function useProfile(role: string, userId: string) {
  return useQuery({
    queryKey: zooQueryKeys.profile.byUser(role, userId),
    queryFn: () => zooApi.getUserProfile(role, userId),
    enabled: Boolean(role && userId),
  })
}

export function useUpdateProfile(role: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => zooApi.updateUserProfile(role, userId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: zooQueryKeys.profile.byUser(role, userId) })
    },
    onError: (error) => {
      notifyMutationError(error, "Failed to save profile.")
    },
  })
}
