"use client"

import { useEffect, useMemo, useState } from "react"
import { Save } from "lucide-react"
import { getErrorFieldMap, getErrorMessage } from "@/lib/zoo/api"
import { formatValidationMessage, isValidPhone, type FieldValidationError } from "@/lib/zoo/form-validation"
import { useProfile, useUpdateProfile } from "@/lib/zoo/hooks"
import type { UserRole } from "@/lib/zoo/types"
import { setSession } from "@/store/auth-slice"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/error-state"

interface ProfilePageProps {
  role: UserRole
}

export function ProfilePage({ role }: ProfilePageProps) {
  const dispatch = useAppDispatch()
  const session = useAppSelector((state) => state.auth.session)

  const { data: profile, isLoading, isError, error } = useProfile(session?.role ?? "", session?.id ?? "")
  const updateProfile = useUpdateProfile(session?.role ?? "", session?.id ?? "")
  const [formError, setFormError] = useState("")
  const [saveMessage, setSaveMessage] = useState("")
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
    specialization: "",
    status: "",
  })

  useEffect(() => {
    if (!profile) return
    setForm({
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      department: profile.department ?? "",
      specialization: profile.specialization ?? "",
      status: profile.status,
    })
    setFormError("")
    setSaveMessage("")
  }, [profile])

  const pageTitle = useMemo(() => (role === "manager" ? "Manager Profile" : "Zookeeper Profile"), [role])
  const pageSubtitle = useMemo(
    () =>
      role === "manager"
        ? "Update your personal manager account details."
        : "Update your personal zookeeper account details.",
    [role],
  )

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaveMessage("")

    const validationErrors: FieldValidationError[] = []
    if (!form.name.trim()) validationErrors.push({ field: "name", message: "is required" })
    if (!form.phone.trim()) validationErrors.push({ field: "phone", message: "is required" })
    else if (!isValidPhone(form.phone)) validationErrors.push({ field: "phone", message: "has an invalid format" })
    if (role === "manager") {
      if (!form.department.trim()) validationErrors.push({ field: "department", message: "is required" })
    } else if (!form.specialization.trim()) {
      validationErrors.push({ field: "specialization", message: "is required" })
    }

    if (validationErrors.length > 0) {
      setFormError(formatValidationMessage(validationErrors))
      return
    }

    try {
      const updated = await updateProfile.mutateAsync({
        name: form.name.trim(),
        phone: form.phone.trim(),
        department: role === "manager" ? form.department.trim() : undefined,
        specialization: role === "zookeeper" ? form.specialization.trim() : undefined,
      })
      setFormError("")
      setSaveMessage("Profile has been updated successfully.")

      if (session) {
        dispatch(
          setSession({
            ...session,
            name: updated.name,
            email: updated.email,
          }),
        )
      }
    } catch (error) {
      const serverFieldMap = getErrorFieldMap(error)
      const serverValidationErrors: FieldValidationError[] = Object.entries(serverFieldMap).map(([field, message]) => ({
        field,
        message,
      }))
      if (serverValidationErrors.length > 0) {
        setFormError(formatValidationMessage(serverValidationErrors))
      } else {
        setFormError(getErrorMessage(error, "Profile could not be saved."))
      }
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-5">
          <div className="grid gap-4">
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
            <Skeleton className="h-10 rounded-md" />
          </div>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState title="Failed to load profile" message={getErrorMessage(error, "Profile data could not be loaded.")} />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{pageTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{pageSubtitle}</p>
      </div>

      <div className="rounded-xl border border-border/60 bg-card p-5">
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
          <div className="grid gap-1.5">
            <Label htmlFor="profile-name">Name</Label>
            <Input
              id="profile-name"
              value={form.name}
              onChange={(event) => {
                setForm((previous) => ({ ...previous, name: event.target.value }))
                if (formError) setFormError("")
              }}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="profile-email">Email</Label>
            <Input id="profile-email" value={form.email} disabled />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="profile-phone">Phone</Label>
            <Input
              id="profile-phone"
              value={form.phone}
              onChange={(event) => {
                setForm((previous) => ({ ...previous, phone: event.target.value }))
                if (formError) setFormError("")
              }}
            />
          </div>

          {role === "manager" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="profile-department">Department</Label>
              <Input
                id="profile-department"
                value={form.department}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, department: event.target.value }))
                  if (formError) setFormError("")
                }}
              />
            </div>
          ) : (
            <div className="grid gap-1.5">
              <Label htmlFor="profile-specialization">Specialization</Label>
              <Input
                id="profile-specialization"
                value={form.specialization}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, specialization: event.target.value }))
                  if (formError) setFormError("")
                }}
              />
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="profile-status">Status</Label>
            <Input id="profile-status" value={form.status} disabled />
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" className="h-9 gap-2" disabled={updateProfile.isPending}>
              <Save className="h-3.5 w-3.5" />
              {updateProfile.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>

        {formError ? (
          <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive whitespace-pre-line">
            {formError}
          </div>
        ) : null}

        {saveMessage ? (
          <div className="mt-4 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
            {saveMessage}
          </div>
        ) : null}
      </div>
    </div>
  )
}
