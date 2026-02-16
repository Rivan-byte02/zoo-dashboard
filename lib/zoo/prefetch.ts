import type { QueryClient } from "@tanstack/react-query"
import * as zooApi from "@/lib/zoo/api"
import { zooQueryKeys } from "@/lib/zoo/query-keys"

function prefetchDashboardData(queryClient: QueryClient) {
  const referenceDate = zooApi.getReferenceDate()
  return Promise.all([
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.dashboard.byDate(referenceDate),
      queryFn: () => zooApi.getDashboardSummary(referenceDate),
    }),
    queryClient.prefetchQuery({
      queryKey: [...zooQueryKeys.weeklyChart.all, referenceDate],
      queryFn: () => zooApi.getWeeklyChart(referenceDate),
    }),
    queryClient.prefetchQuery({
      queryKey: [...zooQueryKeys.activity.all, referenceDate],
      queryFn: () => zooApi.getRecentActivities(referenceDate),
    }),
  ])
}

export async function prefetchManagerQueries(queryClient: QueryClient, managerId = "") {
  await Promise.all([
    prefetchDashboardData(queryClient),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.managers.all,
      queryFn: zooApi.listManagers,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.zookeepers.all,
      queryFn: zooApi.listZookeepers,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.cages.all,
      queryFn: zooApi.listCages,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.animals.all,
      queryFn: zooApi.listAnimals,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.tasks.list(),
      queryFn: () => zooApi.listTasks(),
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.reports.list(),
      queryFn: () => zooApi.listReports(),
    }),
    ...(managerId
      ? [
          queryClient.prefetchQuery({
            queryKey: zooQueryKeys.notifications.byUser("manager", managerId),
            queryFn: () => zooApi.listNotifications("manager", managerId),
          }),
          queryClient.prefetchQuery({
            queryKey: zooQueryKeys.profile.byUser("manager", managerId),
            queryFn: () => zooApi.getUserProfile("manager", managerId),
          }),
        ]
      : []),
  ])
}

export async function prefetchZookeeperQueries(queryClient: QueryClient, zookeeperId: string) {
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.schedule.byUser(zookeeperId),
      queryFn: () => zooApi.listScheduleForZookeeper(zookeeperId),
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.cages.all,
      queryFn: zooApi.listCages,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.animals.all,
      queryFn: zooApi.listAnimals,
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.notifications.byUser("zookeeper", zookeeperId),
      queryFn: () => zooApi.listNotifications("zookeeper", zookeeperId),
    }),
    queryClient.prefetchQuery({
      queryKey: zooQueryKeys.profile.byUser("zookeeper", zookeeperId),
      queryFn: () => zooApi.getUserProfile("zookeeper", zookeeperId),
    }),
  ])
}

export async function prefetchManagerRouteData(queryClient: QueryClient, href: string) {
  if (href === "/manager") {
    await prefetchDashboardData(queryClient)
    return
  }

  if (href === "/manager/managers") {
    await queryClient.prefetchQuery({
      queryKey: zooQueryKeys.managers.all,
      queryFn: zooApi.listManagers,
    })
    return
  }

  if (href === "/manager/zookeepers") {
    await queryClient.prefetchQuery({
      queryKey: zooQueryKeys.zookeepers.all,
      queryFn: zooApi.listZookeepers,
    })
    return
  }

  if (href === "/manager/master-data") {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.cages.all,
        queryFn: zooApi.listCages,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.animals.all,
        queryFn: zooApi.listAnimals,
      }),
    ])
    return
  }

  if (href === "/manager/assign") {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.zookeepers.all,
        queryFn: zooApi.listZookeepers,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.cages.all,
        queryFn: zooApi.listCages,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.animals.all,
        queryFn: zooApi.listAnimals,
      }),
    ])
    return
  }

  if (href === "/manager/tasks") {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.zookeepers.all,
        queryFn: zooApi.listZookeepers,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.cages.all,
        queryFn: zooApi.listCages,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.animals.all,
        queryFn: zooApi.listAnimals,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.tasks.list(),
        queryFn: () => zooApi.listTasks(),
      }),
    ])
    return
  }

  if (href === "/manager/reports") {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.zookeepers.all,
        queryFn: zooApi.listZookeepers,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.cages.all,
        queryFn: zooApi.listCages,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.animals.all,
        queryFn: zooApi.listAnimals,
      }),
      queryClient.prefetchQuery({
        queryKey: zooQueryKeys.reports.list(),
        queryFn: () => zooApi.listReports(),
      }),
    ])
  }
}

export async function prefetchZookeeperRouteData(queryClient: QueryClient, href: string, zookeeperId: string) {
  if (href !== "/zookeeper" && href !== "/zookeeper/schedule") {
    return
  }

  await prefetchZookeeperQueries(queryClient, zookeeperId)
}
