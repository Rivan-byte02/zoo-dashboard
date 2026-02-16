"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Eye, EyeOff } from "lucide-react"
import { getErrorFieldMap, getErrorMessage, signInWithCredentials } from "@/lib/zoo/api"
import { formatValidationMessage, isValidEmail, type FieldValidationError } from "@/lib/zoo/form-validation"
import { LogoMark } from "@/components/brand/logo-mark"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { prefetchManagerQueries, prefetchZookeeperQueries } from "@/lib/zoo/prefetch"
import { setSession } from "@/store/auth-slice"
import { useAppDispatch, useAppSelector } from "@/store/hooks"

export default function LoginPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()
  const currentSession = useAppSelector((state) => state.auth.session)

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState("")

  const signInMutation = useMutation({
    mutationFn: ({ emailValue, passwordValue }: { emailValue: string; passwordValue: string }) =>
      signInWithCredentials(emailValue, passwordValue),
    onSuccess: (session) => {
      setFormError("")
      dispatch(setSession(session))
      if (session.role === "manager") {
        void prefetchManagerQueries(queryClient, session.id)
        router.push("/manager")
        return
      }

      void prefetchZookeeperQueries(queryClient, session.id)
      router.push("/zookeeper")
    },
  })

  useEffect(() => {
    if (!currentSession) return
    router.replace(currentSession.role === "manager" ? "/manager" : "/zookeeper")
  }, [currentSession, router])

  const loginFieldMap = signInMutation.isError ? getErrorFieldMap(signInMutation.error) : {}
  const loginFieldErrors: FieldValidationError[] = Object.entries(loginFieldMap).map(([field, message]) => ({
    field,
    message,
  }))
  const loginServerMessage =
    signInMutation.isError && loginFieldErrors.length > 0
      ? formatValidationMessage(loginFieldErrors)
    : signInMutation.isError
        ? getErrorMessage(signInMutation.error, "Sign-in failed. Please try again.")
        : ""

  function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validationErrors: FieldValidationError[] = []
    const emailValue = email.trim()
    const passwordValue = password.trim()

    if (!emailValue) {
      validationErrors.push({ field: "email", message: "is required" })
    } else if (!isValidEmail(emailValue)) {
      validationErrors.push({ field: "email", message: "has an invalid format" })
    }

    if (!passwordValue) {
      validationErrors.push({ field: "password", message: "is required" })
    }

    if (validationErrors.length > 0) {
      setFormError(formatValidationMessage(validationErrors))
      return
    }

    setFormError("")
    signInMutation.mutate({ emailValue, passwordValue })
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="relative hidden overflow-hidden bg-foreground px-10 py-12 text-background lg:flex lg:w-[42%] lg:flex-col lg:justify-between">
        <img
          src="/assets/patterns/auth-jungle-grid.svg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60"
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(52,211,153,0.35),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(34,197,94,0.35),transparent_50%)]" />
        <div className="relative z-10 flex items-center gap-3">
          <LogoMark className="h-10 w-10 overflow-hidden rounded-lg bg-primary p-1" />
          <span className="font-display text-lg font-semibold tracking-tight">WIT Leisure Park</span>
        </div>
        <div className="relative z-10 space-y-4">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            Zoo Operations Dashboard for Manager and Zookeeper teams.
          </h1>
          <p className="max-w-md text-sm text-background/80">
            Manage shifts, assign repetitive or non-repetitive tasks, monitor completion reports, and maintain cage and
            animal master data.
          </p>
        </div>
        <p className="relative z-10 text-xs text-background/70">Practical Test Fullstack</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-sm sm:p-8">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="h-9 w-9 overflow-hidden rounded-lg bg-primary p-1" />
            <span className="font-display text-base font-semibold tracking-tight text-foreground">WIT Leisure Park</span>
          </div>

          <header className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign In</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in as Manager or Zookeeper to access the dashboard.
            </p>
          </header>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (formError) setFormError("")
                }}
                placeholder="you@witleisure.com"
                required
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (formError) setFormError("")
                  }}
                  placeholder="••••••••"
                  required
                  className="h-11 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={signInMutation.isPending}
              className="h-11 w-full gap-2 bg-foreground text-sm text-background hover:bg-foreground/90"
            >
              {signInMutation.isPending ? "Signing in..." : "Continue"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {(formError || signInMutation.isError) && (
            <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              <p>{formError || loginServerMessage}</p>
            </div>
          )}

          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
            Demo credentials from seed data:
            <br />
            Manager: <span className="font-semibold">sarah.mitchell@witleisure.com</span> /
            <span className="font-semibold"> Manager@123</span>
            <br />
            Zookeeper: <span className="font-semibold">james.w@witleisure.com</span> /
            <span className="font-semibold"> Zookeeper@123</span>
          </p>
        </div>
      </main>
    </div>
  )
}
