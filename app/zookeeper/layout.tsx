"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Bell, CalendarDays, ListTodo, LogOut, User } from "lucide-react"
import { getErrorMessage } from "@/lib/zoo/api"
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "@/lib/zoo/hooks"
import { LogoMark } from "@/components/brand/logo-mark"
import { RoleGuard } from "@/components/auth/role-guard"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ZookeeperTasksPageLoading } from "@/components/skeletons/page-loaders"
import { prefetchZookeeperRouteData } from "@/lib/zoo/prefetch"
import { clearSession } from "@/store/auth-slice"
import { useAppDispatch, useAppSelector } from "@/store/hooks"

const navItems = [
  { title: "My Tasks", href: "/zookeeper", icon: ListTodo },
  { title: "Schedule", href: "/zookeeper/schedule", icon: CalendarDays },
  { title: "Profile", href: "/zookeeper/profile", icon: User },
]

function formatRelativeTime(isoDate: string) {
  const target = new Date(isoDate)
  const now = new Date()
  const diffMinutes = Math.round((target.getTime() - now.getTime()) / (1000 * 60))
  const absMinutes = Math.abs(diffMinutes)
  if (absMinutes < 1) return "just now"
  if (absMinutes < 60) return diffMinutes < 0 ? `${absMinutes}m ago` : `in ${absMinutes}m`
  const absHours = Math.round(absMinutes / 60)
  if (absHours < 24) return diffMinutes < 0 ? `${absHours}h ago` : `in ${absHours}h`
  const absDays = Math.round(absHours / 24)
  return diffMinutes < 0 ? `${absDays}d ago` : `in ${absDays}d`
}

function severityClass(severity: string) {
  switch (severity) {
    case "critical":
      return "border-destructive/50 bg-destructive/10"
    case "warning":
      return "border-warning/40 bg-warning/10"
    case "success":
      return "border-primary/40 bg-primary/10"
    default:
      return "border-border/60 bg-background"
  }
}

export default function ZookeeperLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()
  const session = useAppSelector((state) => state.auth.session)
  const [isNavigating, setIsNavigating] = useState(false)
  const role = session?.role ?? ""
  const userId = session?.id ?? ""
  const {
    data: notifications = [],
    isError: notificationsError,
    error: notificationsErrorValue,
  } = useNotifications(role, userId)
  const markNotificationRead = useMarkNotificationRead(role, userId)
  const markAllNotificationsRead = useMarkAllNotificationsRead(role, userId)

  const prefetchRoute = useCallback((href: string) => {
    router.prefetch(href)
    if (!session?.id || session.role !== "zookeeper") return
    void prefetchZookeeperRouteData(queryClient, href, session.id)
  }, [queryClient, router, session?.id, session?.role])

  useEffect(() => {
    navItems.forEach((item) => {
      prefetchRoute(item.href)
    })
  }, [prefetchRoute])

  useEffect(() => {
    setIsNavigating(false)
  }, [pathname])

  const initials =
    session?.name
      .split(" ")
      .map((token) => token[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "ZK"
  const unreadCount = notifications.filter((item) => !item.isRead).length
  const notificationsErrorMessage = notificationsError
    ? getErrorMessage(notificationsErrorValue, "Failed to load notifications.")
    : ""

  return (
    <RoleGuard allow="zookeeper">
      <div className="flex min-h-screen flex-col bg-background">
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
            <Link href="/zookeeper" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-foreground">
                <LogoMark className="h-7 w-7" imageClassName="drop-shadow-[0_0_1px_rgba(15,23,42,0.4)]" />
              </div>
              <span className="hidden text-sm font-semibold tracking-tight text-foreground sm:inline-block">
                WIT Leisure Park
              </span>
            </Link>

            <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => {
                    if (pathname !== item.href) setIsNavigating(true)
                  }}
                  onMouseEnter={() => prefetchRoute(item.href)}
                  onFocus={() => prefetchRoute(item.href)}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-8 gap-2 text-xs sm:text-sm ${
                      pathname === item.href ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <item.icon className="h-3.5 w-3.5" />
                    {item.title}
                  </Button>
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative h-8 w-8 text-muted-foreground hover:text-foreground">
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                    <span className="sr-only">Notifications</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80 p-2">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-foreground">Notifications</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      disabled={markAllNotificationsRead.isPending || unreadCount === 0}
                      onClick={() => markAllNotificationsRead.mutate()}
                    >
                      Mark all read
                    </Button>
                  </div>

                  {notificationsError ? (
                    <p className="px-2 py-3 text-xs text-destructive">{notificationsErrorMessage}</p>
                  ) : notifications.length === 0 ? (
                    <div className="px-2 py-2 text-center">
                      <img
                        src="/assets/illustrations/notification-empty.svg"
                        alt="No notifications"
                        className="mx-auto h-14 w-auto object-contain"
                        loading="lazy"
                      />
                      <p className="mt-1 text-xs text-muted-foreground">No notifications yet.</p>
                    </div>
                  ) : (
                    <div className="max-h-80 space-y-1 overflow-y-auto">
                      {notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`w-full rounded border px-2 py-2 text-left ${severityClass(item.severity)} ${
                            item.isRead ? "opacity-80" : ""
                          }`}
                          onClick={() => {
                            if (!item.isRead) {
                              markNotificationRead.mutate(item.id)
                            }
                            if (item.route) {
                              router.push(item.route)
                            }
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-foreground">{item.title}</p>
                            {!item.isRead ? <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                          </div>
                          <p className="mt-1 text-[11px] text-muted-foreground">{item.message}</p>
                          <p className="mt-1 text-[10px] text-muted-foreground">{formatRelativeTime(item.createdAt)}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="hidden items-center gap-2 md:flex">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="bg-foreground text-[10px] font-medium text-background">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground">{session?.name}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => router.push("/zookeeper/profile")}
              >
                <User className="h-4 w-4" />
                <span className="sr-only">Profile</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  dispatch(clearSession())
                  router.push("/")
                }}
              >
                <LogOut className="h-4 w-4" />
                <span className="sr-only">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <Suspense fallback={<ZookeeperTasksPageLoading />}>
            {isNavigating ? <ZookeeperTasksPageLoading /> : children}
          </Suspense>
        </main>
      </div>
    </RoleGuard>
  )
}
