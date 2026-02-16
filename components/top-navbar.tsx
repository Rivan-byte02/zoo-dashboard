"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Bell, Loader2, LogOut, Search, User } from "lucide-react"
import { useRouter } from "next/navigation"
import { getErrorMessage } from "@/lib/zoo/api"
import {
  useGlobalSearch,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/lib/zoo/hooks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { clearSession } from "@/store/auth-slice"
import { useAppDispatch, useAppSelector } from "@/store/hooks"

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

export function TopNavbar() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const currentUser = useAppSelector((state) => state.auth.session)
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearchInput, setDebouncedSearchInput] = useState("")
  const [searchPanelOpen, setSearchPanelOpen] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearchInput(searchInput.trim())
    }, 250)
    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (!searchContainerRef.current) return
      if (searchContainerRef.current.contains(event.target as Node)) return
      setSearchPanelOpen(false)
    }
    window.addEventListener("mousedown", onClickOutside)
    return () => window.removeEventListener("mousedown", onClickOutside)
  }, [])

  const role = currentUser?.role ?? ""
  const userId = currentUser?.id ?? ""
  const {
    data: searchResults = [],
    isFetching: isFetchingSearch,
    error: searchError,
    isError: isSearchError,
  } = useGlobalSearch(role, userId, debouncedSearchInput)
  const {
    data: notifications = [],
    isLoading: notificationsLoading,
    isError: notificationsError,
    error: notificationsErrorValue,
  } = useNotifications(role, userId)
  const markNotificationRead = useMarkNotificationRead(role, userId)
  const markAllNotificationsRead = useMarkAllNotificationsRead(role, userId)

  const unreadCount = useMemo(() => notifications.filter((item) => !item.isRead).length, [notifications])

  const searchErrorMessage =
    isSearchError && searchError ? getErrorMessage(searchError, "Search request failed.") : ""
  const notificationsErrorMessage =
    notificationsError && notificationsErrorValue
      ? getErrorMessage(notificationsErrorValue, "Failed to load notifications.")
      : ""

  function navigateToProfile() {
    if (!currentUser) return
    router.push(currentUser.role === "manager" ? "/manager/profile" : "/zookeeper/profile")
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = searchInput.trim()
    if (!normalized || !currentUser) return
    const firstResult = searchResults[0]
    if (firstResult?.route) {
      router.push(firstResult.route)
      setSearchPanelOpen(false)
      return
    }
    if (currentUser.role === "manager") {
      router.push(`/manager/tasks?search=${encodeURIComponent(normalized)}`)
      setSearchPanelOpen(false)
      return
    }
    router.push("/zookeeper")
    setSearchPanelOpen(false)
  }

  const initials =
    currentUser?.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "MG"

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border/60 bg-background/80 px-4 backdrop-blur-sm">
      <SidebarTrigger className="text-muted-foreground" />
      <div className="hidden flex-1 md:block">
        <div className="relative max-w-sm" ref={searchContainerRef}>
          <form onSubmit={handleSearchSubmit}>
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks, staff, cages, animals..."
              value={searchInput}
              onFocus={() => setSearchPanelOpen(true)}
              onChange={(event) => {
                setSearchInput(event.target.value)
                setSearchPanelOpen(true)
              }}
              className="h-8 border-transparent bg-muted/60 pl-9 text-[13px] placeholder:text-muted-foreground/60 focus-visible:border-border focus-visible:bg-background"
            />
          </form>

          {searchPanelOpen && searchInput.trim().length >= 2 && (
            <div className="absolute top-10 z-40 w-full rounded-md border border-border bg-popover p-2 shadow-lg">
              {isFetchingSearch ? (
                <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching...
                </div>
              ) : isSearchError ? (
                <p className="px-2 py-3 text-xs text-destructive">{searchErrorMessage}</p>
              ) : searchResults.length === 0 ? (
                <div className="px-2 py-2 text-center">
                  <img
                    src="/assets/illustrations/search-empty.svg"
                    alt="No search results"
                    className="mx-auto h-14 w-auto object-contain"
                    loading="lazy"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">No matching data found.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((item) => (
                    <button
                      key={`${item.type}-${item.id}`}
                      type="button"
                      onClick={() => {
                        router.push(item.route)
                        setSearchPanelOpen(false)
                      }}
                      className="w-full rounded px-2 py-1.5 text-left hover:bg-muted"
                    >
                      <p className="text-xs font-medium text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.type} - {item.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-1 items-center justify-end gap-1 md:flex-none">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-8 w-8 text-muted-foreground hover:text-foreground">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
              ) : null}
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

            {notificationsLoading ? (
              <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading notifications...
              </div>
            ) : notificationsError ? (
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex h-8 items-center gap-2 rounded-lg px-2 hover:bg-muted">
              <Avatar className="h-6 w-6">
                <AvatarFallback className="bg-foreground text-background text-[10px] font-medium">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden text-[13px] font-medium text-foreground md:inline-block">{currentUser?.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-3 py-2">
              <p className="text-[13px] font-medium text-foreground">{currentUser?.name}</p>
              <p className="text-[12px] text-muted-foreground">{currentUser?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-[13px]" onClick={navigateToProfile}>
              <User className="mr-2 h-3.5 w-3.5" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                dispatch(clearSession())
                router.push("/")
              }}
              className="text-[13px]"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
