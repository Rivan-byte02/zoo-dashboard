"use client"

import { Suspense, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { TopNavbar } from "@/components/top-navbar"
import { RoleGuard } from "@/components/auth/role-guard"
import { ManagerTasksPageLoading } from "@/components/skeletons/page-loaders"
import { prefetchManagerQueries } from "@/lib/zoo/prefetch"
import { useAppSelector } from "@/store/hooks"

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const session = useAppSelector((state) => state.auth.session)
  const [isNavigating, setIsNavigating] = useState(false)

  useEffect(() => {
    if (!session || session.role !== "manager") return
    void prefetchManagerQueries(queryClient, session.id)
  }, [queryClient, session])

  useEffect(() => {
    setIsNavigating(false)
  }, [pathname])

  return (
    <RoleGuard allow="manager">
      <SidebarProvider>
        <AppSidebar onNavigateStart={() => setIsNavigating(true)} />
        <SidebarInset>
          <TopNavbar />
          <div className="flex-1 overflow-auto">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <Suspense fallback={<ManagerTasksPageLoading />}>
                {isNavigating ? <ManagerTasksPageLoading /> : children}
              </Suspense>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </RoleGuard>
  )
}
