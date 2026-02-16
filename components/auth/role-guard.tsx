"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import type { UserRole } from "@/lib/zoo/types"
import { useAppSelector } from "@/store/hooks"

interface RoleGuardProps {
  allow: UserRole
  children: ReactNode
}

export function RoleGuard({ allow, children }: RoleGuardProps) {
  const router = useRouter()
  const session = useAppSelector((state) => state.auth.session)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  useEffect(() => {
    if (!isMounted) return

    if (!session) {
      router.replace("/")
      return
    }

    if (session.role !== allow) {
      router.replace(session.role === "manager" ? "/manager" : "/zookeeper")
    }
  }, [allow, isMounted, router, session])

  if (!isMounted || !session || session.role !== allow) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">Checking session...</p>
      </div>
    )
  }

  return <>{children}</>
}
