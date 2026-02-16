"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { getErrorFieldMap, getErrorMessage } from "@/lib/zoo/api"
import { formatValidationMessage, isValidEmail, isValidPhone, type FieldValidationError } from "@/lib/zoo/form-validation"
import { useDeleteZookeeper, useUpsertZookeeper, useZookeepers } from "@/lib/zoo/hooks"
import type { Zookeeper } from "@/lib/zoo/types"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
  specialization: "",
  status: "active" as Zookeeper["status"],
}

export default function ZookeepersPage() {
  const searchParams = useSearchParams()
  const { data: zookeepers = [], isLoading, isError, error } = useZookeepers()
  const upsertZookeeper = useUpsertZookeeper()
  const deleteZookeeper = useDeleteZookeeper()

  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Zookeeper | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState("")

  useEffect(() => {
    const querySearch = searchParams.get("search")?.trim() ?? ""
    setSearch(querySearch)
  }, [searchParams])

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return zookeepers
    return zookeepers.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.specialization.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword),
    )
  }, [zookeepers, search])
  const fetchErrorMessage = isError ? getErrorMessage(error, "Failed to load zookeeper data.") : ""
  const hasSearchQuery = search.trim().length > 0
  const emptyZookeeperMessage = hasSearchQuery
    ? "No zookeepers match the current search keyword."
    : "No zookeeper data is available yet."

  function openCreateDialog() {
    setEditing(null)
    setForm(emptyForm)
    setFormError("")
    setDialogOpen(true)
  }

  function openEditDialog(zookeeper: Zookeeper) {
    setEditing(zookeeper)
    setForm({
      name: zookeeper.name,
      email: zookeeper.email,
      phone: zookeeper.phone,
      specialization: zookeeper.specialization,
      status: zookeeper.status,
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
    if (!form.specialization.trim()) validationErrors.push({ field: "specialization", message: "is required" })

    if (validationErrors.length > 0) {
      setFormError(formatValidationMessage(validationErrors))
      return
    }

    try {
      await upsertZookeeper.mutateAsync({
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
        setFormError(getErrorMessage(error, "Zookeeper data could not be saved."))
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Zookeepers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage zookeeper records including active status, specialization, and contact details.
          </p>
        </div>
        <Button onClick={openCreateDialog} className="h-9 gap-2 bg-foreground text-background hover:bg-foreground/90">
          <Plus className="h-3.5 w-3.5" />
          Add Zookeeper
        </Button>
      </div>

      <div className="rounded-xl border border-border/60 bg-card">
        <div className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-foreground">Team List</p>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search zookeeper..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>

        {isError && (
          <div className="p-4">
            <ErrorState message={fetchErrorMessage} title="Failed to load zookeepers" />
          </div>
        )}

        {isLoading ? (
          <>
            <DesktopTableSkeleton columns={6} />
            <MobileCardsSkeleton />
          </>
        ) : isError ? null : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No zookeeper data" message={emptyZookeeperMessage} />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead>Tasks Done</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-foreground text-[10px] font-medium text-background">
                              {item.name
                                .split(" ")
                                .map((token) => token[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium text-foreground">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Joined {new Date(item.joinDate).toLocaleDateString("en-GB")}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{item.email}</p>
                        <p className="text-xs text-muted-foreground">{item.phone}</p>
                      </TableCell>
                      <TableCell>{item.specialization}</TableCell>
                      <TableCell className="font-medium tabular-nums">{item.tasksCompleted}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            item.status === "active"
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-warning/30 bg-warning/10 text-warning"
                          }
                        >
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => deleteZookeeper.mutate(item.id)}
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
              {filtered.map((item) => (
                <article key={item.id} className="rounded-lg border border-border/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-foreground text-[10px] font-medium text-background">
                          {item.name
                            .split(" ")
                            .map((token) => token[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.specialization}</p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        item.status === "active"
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-warning/30 bg-warning/10 text-warning"
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                    <p>{item.email}</p>
                    <p>{item.phone}</p>
                    <p>Tasks done: {item.tasksCompleted}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openEditDialog(item)}>
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 border-destructive/30 text-xs text-destructive"
                      onClick={() => deleteZookeeper.mutate(item.id)}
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
            <DialogTitle>{editing ? "Edit Zookeeper" : "Add Zookeeper"}</DialogTitle>
            <DialogDescription>Use this data for shift assignment and daily task scheduling.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="zk-name">Name</Label>
              <Input
                id="zk-name"
                value={form.name}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                  if (formError) setFormError("")
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="zk-email">Email</Label>
              <Input
                id="zk-email"
                value={form.email}
                type="email"
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, email: event.target.value }))
                  if (formError) setFormError("")
                }}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="zk-phone">Phone</Label>
                <Input
                  id="zk-phone"
                  value={form.phone}
                  onChange={(event) => {
                    setForm((prev) => ({ ...prev, phone: event.target.value }))
                    if (formError) setFormError("")
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => {
                    setForm((prev) => ({ ...prev, status: value as Zookeeper["status"] }))
                    if (formError) setFormError("")
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">active</SelectItem>
                    <SelectItem value="on-leave">on-leave</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="zk-specialization">Specialization</Label>
              <Input
                id="zk-specialization"
                value={form.specialization}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, specialization: event.target.value }))
                  if (formError) setFormError("")
                }}
              />
            </div>

            {formError && <ErrorState title="Zookeeper form validation" message={formError} />}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={upsertZookeeper.isPending}
              className="bg-foreground text-background hover:bg-foreground/90"
            >
              {upsertZookeeper.isPending ? "Saving..." : editing ? "Save Changes" : "Add Zookeeper"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
