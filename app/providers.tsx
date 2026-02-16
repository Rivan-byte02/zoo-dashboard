"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Provider } from "react-redux"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { makeStore, type AppStore } from "@/store"
import { clearSession, setSession } from "@/store/auth-slice"
import type { AuthSession } from "@/lib/zoo/types"
import { Toaster } from "@/components/ui/toaster"

const AUTH_STORAGE_KEY = "wit-zoo-auth-session"

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  const storeRef = useRef<AppStore | null>(null)
  if (!storeRef.current) {
    storeRef.current = makeStore()
  }
  const store = storeRef.current!

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  )

  useEffect(() => {
    const persistedSession = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (persistedSession) {
      try {
        store.dispatch(setSession(JSON.parse(persistedSession) as AuthSession))
      } catch {
        store.dispatch(clearSession())
      }
    }

    const unsubscribe = store.subscribe(() => {
      const session = store.getState().auth.session
      if (session) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
      } else {
        window.localStorage.removeItem(AUTH_STORAGE_KEY)
      }
    })

    return () => {
      unsubscribe()
    }
  }, [store])

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster />
      </QueryClientProvider>
    </Provider>
  )
}
