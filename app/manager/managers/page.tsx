"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { getErrorFieldMap, getErrorMessage } from "@/lib/zoo/api"
import { formatValidationMessage, isValidEmail, isValidPhone, type FieldValidationError } from "@/lib/zoo/form-validation"
import { useDeleteManager, useManagers, useUpsertManager } from "@/lib/zoo/hooks"
import type { Manager } from "@/lib/zoo/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DesktopTableSkeleton, MobileCardsSkeleton } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"
import { EmptyState } from "@/components/ui/empty-state"

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  department: "",
  status: "active" as "active" | "inactive",
}

export default function ManagersPage() {
  const searchParams = useSearchParams()
  const { data: managers = [], isLoading, isError, error } = useManagers()
  const upsertManager = useUpsertManager()
  const deleteManager = useDeleteManager()

  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Manager | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState("")

  useEffect(() => {
    const querySearch = searchParams.get("search")?.trim() ?? ""
    setSearch(querySearch)
  }, [searchParams])

  const filteredManagers = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return managers
    return managers.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword) ||
        item.department.toLowerCase().includes(keyword),
    )
  }, [managers, search])
  const fetchErrorMessage = isError ? getErrorMessage(error, "Failed to load manager data.") : ""
  const hasSearchQuery = search.trim().length > 0
  const emptyManagerMessage = hasSearchQuery
    ? "No managers match the current search keyword."
    : "No manager data is available yet."

  function openCreateDialog() {
    setEditing(null)
    setForm(emptyForm)
    setFormError("")
    setDialogOpen(true)
  }

  function openEditDialog(manager: Manager) {
    setEditing(manager)
    setForm({
      name: manager.name,
      email: manager.email,
      phone: manager.phone,
      department: manager.department,
      status: manager.status,
    })
    setFormError("")
    setDialogOpen(true)
  }

  async function handleSave() {
    const validationErrors: FieldValidationError[] = []
    if (!form.name.trim()) validationErrors.push({ field: "name", message: "is required" })
    if (!form.email.trim()) validationErrors.push({ field: "email", message: "is required" })
    else if (!isValidEmail(form.email)) validationErrors.push({ field: "email", message: "has an invalid format" })
    if (!form.phone.trim()) validationErrors.push({ field: "phone", message: "is required" })
    else if (!isValidPhone(form.phone)) validationErrors.push({ field: "phone", message: "has an invalid format" })
    if (!form.department.trim()) validationErrors.push({ field: "department", message: "is required" })

    if (validationErrors.length > 0) {
      setFormError(formatValidationMessage(validationErrors))
      return
    }

    try {
      await upsertManager.mutateAsync({
        id: editing?.id,
        ...form,
      })
      setFormError("")
      setDialogOpen(false)
    } catch (error) {
      const serverFieldMap = getErrorFieldMap(error)
      const serverValidationErrors: FieldValidationError[] = Object.entries(serverFieldMap).map(([field, message]) => ({
        field,
        message,
      }))
      if (serverValidationErrors.length > 0) {
        setFormError(formatValidationMessage(serverValidationErrors))
      } else {
        setFormError(getErrorMessage(error, "Manager data could not be saved."))
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Manager Data</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage manager records used for task assignment and reporting.
          </p>
        </div>
        <Button onClick={openCreateDialog} className="h-9 gap-2 bg-foreground text-background hover:bg-foreground/90">
          <Plus className="h-3.5 w-3.5" />
          Add Manager
        </Button>
      </div>

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-foreground">Manager List</p>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search manager..."
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>

        {isError && (
          <div className="p-4">
            <ErrorState message={fetchErrorMessage} title="Failed to load managers" />
          </div>
        )}

        {isLoading ? (
          <>
            <DesktopTableSkeleton columns={6} />
            <MobileCardsSkeleton />
          </>
        ) : isError ? null : filteredManagers.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No manager data" message={emptyManagerMessage} />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredManagers.map((manager) => (
                    <TableRow key={manager.id}>
                      <TableCell className="font-medium text-foreground">{manager.name}</TableCell>
                      <TableCell>{manager.email}</TableCell>
                      <TableCell>{manager.department}</TableCell>
                      <TableCell>{manager.phone}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            manager.status === "active"
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-muted-foreground/30 bg-muted text-muted-foreground"
                          }
                        >
                          {manager.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(manager)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => deleteManager.mutate(manager.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {filteredManagers.map((manager) => (
                <article key={manager.id} className="rounded-lg border border-border/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{manager.name}</p>
                      <p className="text-xs text-muted-foreground">{manager.email}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        manager.status === "active"
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-muted-foreground/30 bg-muted text-muted-foreground"
                      }
                    >
                      {manager.status}
                    </Badge>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                    <p>{manager.department}</p>
                    <p>{manager.phone}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openEditDialog(manager)}>
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 border-destructive/30 text-xs text-destructive"
                      onClick={() => deleteManager.mutate(manager.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Manager" : "Add Manager"}</DialogTitle>
            <DialogDescription>Ensure manager data is valid for task assignment workflows.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="manager-name">Name</Label>
              <Input
                id="manager-name"
                value={form.name}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                  if (formError) setFormError("")
                }}
                placeholder="Manager full name"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="manager-email">Email</Label>
              <Input
                id="manager-email"
                value={form.email}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, email: event.target.value }))
                  if (formError) setFormError("")
                }}
                type="email"
                placeholder="manager@witleisure.com"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="manager-phone">Phone</Label>
                <Input
                  id="manager-phone"
                  value={form.phone}
                  onChange={(event) => {
                    setForm((prev) => ({ ...prev, phone: event.target.value }))
                    if (formError) setFormError("")
                  }}
                  placeholder="+62 ..."
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => {
                    setForm((prev) => ({ ...prev, status: value as Manager["status"] }))
                    if (formError) setFormError("")
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">active</SelectItem>
                    <SelectItem value="inactive">inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="manager-department">Department</Label>
              <Input
                id="manager-department"
                value={form.department}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, department: event.target.value }))
                  if (formError) setFormError("")
                }}
                placeholder="Mini Zoo Operations"
              />
            </div>

            {formError && <ErrorState title="Manager form validation" message={formError} />}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={upsertManager.isPending}
              className="bg-foreground text-background hover:bg-foreground/90"
            >
              {upsertManager.isPending ? "Saving..." : editing ? "Save Changes" : "Add Manager"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
