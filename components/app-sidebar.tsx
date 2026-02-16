"use client"

import { useCallback, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  LayoutDashboard,
  Users,
  ListTodo,
  ClipboardList,
  BarChart3,
  Database,
  User,
  UserCog,
} from "lucide-react"
import { LogoMark } from "@/components/brand/logo-mark"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { prefetchManagerRouteData } from "@/lib/zoo/prefetch"

const managerNav = [
  { title: "Overview", href: "/manager", icon: LayoutDashboard },
  { title: "Managers", href: "/manager/managers", icon: UserCog },
  { title: "Zookeepers", href: "/manager/zookeepers", icon: Users },
  { title: "Tasks", href: "/manager/tasks", icon: ListTodo },
  { title: "Assign Task", href: "/manager/assign", icon: ClipboardList },
  { title: "Reports", href: "/manager/reports", icon: BarChart3 },
]

const masterDataNav = [
  { title: "Cages & Animals", href: "/manager/master-data", icon: Database },
  { title: "Profile", href: "/manager/profile", icon: User },
]

interface AppSidebarProps {
  onNavigateStart?: () => void
}

export function AppSidebar({ onNavigateStart }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const queryClient = useQueryClient()

  const prefetchRoute = useCallback((href: string) => {
    router.prefetch(href)
    void prefetchManagerRouteData(queryClient, href)
  }, [queryClient, router])

  useEffect(() => {
    const allLinks = [...managerNav, ...masterDataNav]
    allLinks.forEach((item) => {
      prefetchRoute(item.href)
    })
  }, [prefetchRoute])

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-2">
        <Link href="/manager" className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary">
            <LogoMark className="h-7 w-7" imageClassName="drop-shadow-[0_0_1px_rgba(15,23,42,0.4)]" />
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-[13px] font-semibold tracking-tight text-sidebar-accent-foreground">
              WIT Leisure Park
            </span>
            <span className="text-[11px] text-sidebar-foreground">
              Zoo Operations
            </span>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-sidebar-foreground/50">
            Management
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managerNav.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.href}
                    tooltip={item.title}
                  >
                    <Link
                      href={item.href}
                      prefetch
                      onClick={() => {
                        if (pathname !== item.href) onNavigateStart?.()
                      }}
                      onMouseEnter={() => prefetchRoute(item.href)}
                      onFocus={() => prefetchRoute(item.href)}
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="text-[13px]">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-sidebar-foreground/50">
            Configuration
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {masterDataNav.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.href}
                    tooltip={item.title}
                  >
                    <Link
                      href={item.href}
                      prefetch
                      onClick={() => {
                        if (pathname !== item.href) onNavigateStart?.()
                      }}
                      onMouseEnter={() => prefetchRoute(item.href)}
                      onFocus={() => prefetchRoute(item.href)}
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="text-[13px]">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 group-data-[collapsible=icon]:hidden">
        <div className="flex items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/50 px-3 py-2">
          <div className="h-2 w-2 rounded-full bg-sidebar-primary" />
          <span className="text-[11px] text-sidebar-foreground">System Online</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
