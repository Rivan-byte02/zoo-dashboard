"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Pencil, Plus, Search, Trash2 } from "lucide-react"
import { getErrorFieldMap, getErrorMessage } from "@/lib/zoo/api"
import { formatValidationMessage, type FieldValidationError } from "@/lib/zoo/form-validation"
import {
  useAnimals,
  useCages,
  useDeleteAnimal,
  useDeleteCage,
  useUpsertAnimal,
  useUpsertCage,
} from "@/lib/zoo/hooks"
import type { Animal, Cage } from "@/lib/zoo/types"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DesktopTableSkeleton, MobileCardsSkeleton } from "@/components/skeletons/page-loaders"
import { ErrorState } from "@/components/ui/error-state"
import { EmptyState } from "@/components/ui/empty-state"

const emptyCageForm = {
  name: "",
  zone: "",
  capacity: 0,
  currentOccupancy: 0,
  status: "active" as Cage["status"],
}

const emptyAnimalForm = {
  name: "",
  species: "",
  cageId: "",
  age: 0,
  gender: "male" as Animal["gender"],
  healthStatus: "healthy" as Animal["healthStatus"],
}

function healthClass(status: Animal["healthStatus"]) {
  if (status === "healthy") return "border-primary/30 bg-primary/10 text-primary"
  if (status === "critical") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-warning/30 bg-warning/10 text-warning"
}

export default function MasterDataPage() {
  const searchParams = useSearchParams()
  const { data: cages = [], isLoading: loadingCages, isError: cagesError, error: cagesErrorValue } = useCages()
  const { data: animals = [], isLoading: loadingAnimals, isError: animalsError, error: animalsErrorValue } = useAnimals()
  const upsertCage = useUpsertCage()
  const deleteCage = useDeleteCage()
  const upsertAnimal = useUpsertAnimal()
  const deleteAnimal = useDeleteAnimal()

  const [cageSearch, setCageSearch] = useState("")
  const [animalSearch, setAnimalSearch] = useState("")

  const [cageDialogOpen, setCageDialogOpen] = useState(false)
  const [editingCage, setEditingCage] = useState<Cage | null>(null)
  const [cageForm, setCageForm] = useState(emptyCageForm)
  const [cageFormError, setCageFormError] = useState("")

  const [animalDialogOpen, setAnimalDialogOpen] = useState(false)
  const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null)
  const [animalForm, setAnimalForm] = useState(emptyAnimalForm)
  const [animalFormError, setAnimalFormError] = useState("")

  useEffect(() => {
    const querySearch = searchParams.get("search")?.trim() ?? ""
    setCageSearch(querySearch)
    setAnimalSearch(querySearch)
  }, [searchParams])

  const cageNameById = useMemo(() => Object.fromEntries(cages.map((item) => [item.id, item.name])), [cages])

  const filteredCages = useMemo(() => {
    const keyword = cageSearch.trim().toLowerCase()
    if (!keyword) return cages
    return cages.filter(
      (item) => item.name.toLowerCase().includes(keyword) || item.zone.toLowerCase().includes(keyword),
    )
  }, [cages, cageSearch])

  const filteredAnimals = useMemo(() => {
    const keyword = animalSearch.trim().toLowerCase()
    if (!keyword) return animals
    return animals.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.species.toLowerCase().includes(keyword) ||
        cageNameById[item.cageId]?.toLowerCase().includes(keyword),
    )
  }, [animalSearch, animals, cageNameById])
  const hasFetchError = cagesError || animalsError
  const fetchErrorMessage = cagesError
    ? getErrorMessage(cagesErrorValue, "Failed to load cage data.")
    : animalsError
      ? getErrorMessage(animalsErrorValue, "Failed to load animal data.")
      : ""
  const hasCageSearchQuery = cageSearch.trim().length > 0
  const hasAnimalSearchQuery = animalSearch.trim().length > 0
  const emptyCageMessage = hasCageSearchQuery
    ? "No cages match the current search keyword."
    : "No cage data is available yet."
  const emptyAnimalMessage = hasAnimalSearchQuery
    ? "No animals match the current search keyword."
    : "No animal data is available yet."

  function openCreateCage() {
    setEditingCage(null)
    setCageForm(emptyCageForm)
    setCageFormError("")
    setCageDialogOpen(true)
  }

  function openEditCage(cage: Cage) {
    setEditingCage(cage)
    setCageForm({
      name: cage.name,
      zone: cage.zone,
      capacity: cage.capacity,
      currentOccupancy: cage.currentOccupancy,
      status: cage.status,
    })
    setCageFormError("")
    setCageDialogOpen(true)
  }

  async function saveCage() {
    const validationErrors: FieldValidationError[] = []
    if (!cageForm.name.trim()) validationErrors.push({ field: "name", message: "is required" })
    if (!cageForm.zone.trim()) validationErrors.push({ field: "zone", message: "is required" })
    if (cageForm.capacity < 0) validationErrors.push({ field: "capacity", message: "cannot be less than 0" })
    if (cageForm.currentOccupancy < 0) {
      validationErrors.push({ field: "currentOccupancy", message: "cannot be less than 0" })
    }
    if (cageForm.currentOccupancy > cageForm.capacity) {
      validationErrors.push({ field: "currentOccupancy", message: "cannot be greater than capacity" })
    }
    if (validationErrors.length > 0) {
      setCageFormError(formatValidationMessage(validationErrors))
      return
    }

    try {
      await upsertCage.mutateAsync({
        id: editingCage?.id,
        ...cageForm,
      })
      setCageFormError("")
      setCageDialogOpen(false)
    } catch (error) {
      const serverFieldMap = getErrorFieldMap(error)
      const serverValidationErrors: FieldValidationError[] = Object.entries(serverFieldMap).map(([field, message]) => ({
        field,
        message,
      }))
      if (serverValidationErrors.length > 0) {
        setCageFormError(formatValidationMessage(serverValidationErrors))
      } else {
        setCageFormError(getErrorMessage(error, "Cage data could not be saved."))
      }
    }
  }

  function openCreateAnimal() {
    setEditingAnimal(null)
    setAnimalForm((previous) => ({
      ...previous,
      ...emptyAnimalForm,
      cageId: cages[0]?.id ?? "",
    }))
    setAnimalFormError("")
    setAnimalDialogOpen(true)
  }

  function openEditAnimal(animal: Animal) {
    setEditingAnimal(animal)
    setAnimalForm({
      name: animal.name,
      species: animal.species,
      cageId: animal.cageId,
      age: animal.age,
      gender: animal.gender,
      healthStatus: animal.healthStatus,
    })
    setAnimalFormError("")
    setAnimalDialogOpen(true)
  }

  async function saveAnimal() {
    const validationErrors: FieldValidationError[] = []
    if (!animalForm.name.trim()) validationErrors.push({ field: "name", message: "is required" })
    if (!animalForm.species.trim()) validationErrors.push({ field: "species", message: "is required" })
    if (!animalForm.cageId.trim()) validationErrors.push({ field: "cageId", message: "must be selected" })
    if (animalForm.age < 0) validationErrors.push({ field: "age", message: "cannot be less than 0" })
    if (!Number.isInteger(animalForm.age)) validationErrors.push({ field: "age", message: "must be an integer" })

    if (validationErrors.length > 0) {
      setAnimalFormError(formatValidationMessage(validationErrors))
      return
    }

    try {
      await upsertAnimal.mutateAsync({
        id: editingAnimal?.id,
        ...animalForm,
      })
      setAnimalFormError("")
      setAnimalDialogOpen(false)
    } catch (error) {
      const serverFieldMap = getErrorFieldMap(error)
      const serverValidationErrors: FieldValidationError[] = Object.entries(serverFieldMap).map(([field, message]) => ({
        field,
        message,
      }))
      if (serverValidationErrors.length > 0) {
        setAnimalFormError(formatValidationMessage(serverValidationErrors))
      } else {
        setAnimalFormError(getErrorMessage(error, "Animal data could not be saved."))
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Master Data</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage cage and animal data used in task assignment relationships.
        </p>
      </div>

      {hasFetchError && <ErrorState title="Failed to load master data" message={fetchErrorMessage} />}

      <Tabs defaultValue="cages" className="space-y-4">
        <TabsList className="h-9 bg-muted/60">
          <TabsTrigger value="cages">Cages ({cages.length})</TabsTrigger>
          <TabsTrigger value="animals">Animals ({animals.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="cages" className="space-y-4">
          <div className="rounded-xl border border-border/60 bg-card">
            <div className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={cageSearch}
                  onChange={(event) => setCageSearch(event.target.value)}
                  placeholder="Search cage..."
                  className="h-9 pl-9"
                />
              </div>
              <Button onClick={openCreateCage} className="h-9 gap-2 bg-foreground text-background hover:bg-foreground/90">
                <Plus className="h-3.5 w-3.5" />
                Add Cage
              </Button>
            </div>

            {loadingCages ? (
              <>
                <DesktopTableSkeleton columns={6} />
                <MobileCardsSkeleton />
              </>
            ) : cagesError ? null : filteredCages.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No cage data" message={emptyCageMessage} />
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Zone</TableHead>
                        <TableHead>Capacity</TableHead>
                        <TableHead>Occupancy</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCages.map((cage) => (
                        <TableRow key={cage.id}>
                          <TableCell className="font-medium text-foreground">{cage.name}</TableCell>
                          <TableCell>{cage.zone}</TableCell>
                          <TableCell className="tabular-nums">{cage.capacity}</TableCell>
                          <TableCell className="tabular-nums">
                            {cage.currentOccupancy}/{cage.capacity}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                cage.status === "active"
                                  ? "border-primary/30 bg-primary/10 text-primary"
                                  : "border-warning/30 bg-warning/10 text-warning"
                              }
                            >
                              {cage.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditCage(cage)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => deleteCage.mutate(cage.id)}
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
                  {filteredCages.map((cage) => (
                    <article key={cage.id} className="rounded-lg border border-border/60 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">{cage.name}</p>
                          <p className="text-xs text-muted-foreground">{cage.zone}</p>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            cage.status === "active"
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-warning/30 bg-warning/10 text-warning"
                          }
                        >
                          {cage.status}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Occupancy: {cage.currentOccupancy}/{cage.capacity}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openEditCage(cage)}>
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-destructive/30 text-xs text-destructive"
                          onClick={() => deleteCage.mutate(cage.id)}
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
        </TabsContent>

        <TabsContent value="animals" className="space-y-4">
          <div className="rounded-xl border border-border/60 bg-card">
            <div className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={animalSearch}
                  onChange={(event) => setAnimalSearch(event.target.value)}
                  placeholder="Search animal..."
                  className="h-9 pl-9"
                />
              </div>
              <Button onClick={openCreateAnimal} className="h-9 gap-2 bg-foreground text-background hover:bg-foreground/90">
                <Plus className="h-3.5 w-3.5" />
                Add Animal
              </Button>
            </div>

            {loadingAnimals ? (
              <>
                <DesktopTableSkeleton columns={7} />
                <MobileCardsSkeleton />
              </>
            ) : animalsError ? null : filteredAnimals.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No animal data" message={emptyAnimalMessage} />
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Species</TableHead>
                        <TableHead>Cage</TableHead>
                        <TableHead>Age</TableHead>
                        <TableHead>Gender</TableHead>
                        <TableHead>Health</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAnimals.map((animal) => (
                        <TableRow key={animal.id}>
                          <TableCell className="font-medium text-foreground">{animal.name}</TableCell>
                          <TableCell>{animal.species}</TableCell>
                          <TableCell>{cageNameById[animal.cageId]}</TableCell>
                          <TableCell className="tabular-nums">{animal.age}</TableCell>
                          <TableCell>{animal.gender}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={healthClass(animal.healthStatus)}>
                              {animal.healthStatus}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEditAnimal(animal)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => deleteAnimal.mutate(animal.id)}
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
                  {filteredAnimals.map((animal) => (
                    <article key={animal.id} className="rounded-lg border border-border/60 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">{animal.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {animal.species} • {cageNameById[animal.cageId]}
                          </p>
                        </div>
                        <Badge variant="outline" className={healthClass(animal.healthStatus)}>
                          {animal.healthStatus}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {animal.gender} • {animal.age} years
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => openEditAnimal(animal)}>
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-destructive/30 text-xs text-destructive"
                          onClick={() => deleteAnimal.mutate(animal.id)}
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
        </TabsContent>
      </Tabs>

      <Dialog open={cageDialogOpen} onOpenChange={setCageDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingCage ? "Edit Cage" : "Add Cage"}</DialogTitle>
            <DialogDescription>Cage data is used when assigning tasks related to enclosures.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label>Name</Label>
              <Input
                value={cageForm.name}
                onChange={(event) => {
                  setCageForm((prev) => ({ ...prev, name: event.target.value }))
                  if (cageFormError) setCageFormError("")
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Zone</Label>
              <Input
                value={cageForm.zone}
                onChange={(event) => {
                  setCageForm((prev) => ({ ...prev, zone: event.target.value }))
                  if (cageFormError) setCageFormError("")
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  value={cageForm.capacity}
                  onChange={(event) => {
                    setCageForm((prev) => ({ ...prev, capacity: Number(event.target.value) }))
                    if (cageFormError) setCageFormError("")
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Current Occupancy</Label>
                <Input
                  type="number"
                  value={cageForm.currentOccupancy}
                  onChange={(event) => {
                    setCageForm((prev) => ({ ...prev, currentOccupancy: Number(event.target.value) }))
                    if (cageFormError) setCageFormError("")
                  }}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select
                value={cageForm.status}
                onValueChange={(value) => {
                  setCageForm((prev) => ({ ...prev, status: value as Cage["status"] }))
                  if (cageFormError) setCageFormError("")
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">active</SelectItem>
                  <SelectItem value="maintenance">maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {cageFormError && <ErrorState title="Cage form validation" message={cageFormError} />}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCageDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveCage} disabled={upsertCage.isPending} className="bg-foreground text-background">
              {upsertCage.isPending ? "Saving..." : "Save Cage"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={animalDialogOpen} onOpenChange={setAnimalDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingAnimal ? "Edit Animal" : "Add Animal"}</DialogTitle>
            <DialogDescription>Make sure the relationship between animal and cage is correct.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Name</Label>
                <Input
                  value={animalForm.name}
                  onChange={(event) => {
                    setAnimalForm((prev) => ({ ...prev, name: event.target.value }))
                    if (animalFormError) setAnimalFormError("")
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Species</Label>
                <Input
                  value={animalForm.species}
                  onChange={(event) => {
                    setAnimalForm((prev) => ({ ...prev, species: event.target.value }))
                    if (animalFormError) setAnimalFormError("")
                  }}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Cage</Label>
              <Select
                value={animalForm.cageId}
                onValueChange={(value) => {
                  setAnimalForm((prev) => ({ ...prev, cageId: value }))
                  if (animalFormError) setAnimalFormError("")
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select cage" />
                </SelectTrigger>
                <SelectContent>
                  {cages.map((cage) => (
                    <SelectItem key={cage.id} value={cage.id}>
                      {cage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label>Age</Label>
                <Input
                  type="number"
                  value={animalForm.age}
                  onChange={(event) => {
                    setAnimalForm((prev) => ({ ...prev, age: Number(event.target.value) }))
                    if (animalFormError) setAnimalFormError("")
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Gender</Label>
                <Select
                  value={animalForm.gender}
                  onValueChange={(value) => {
                    setAnimalForm((prev) => ({ ...prev, gender: value as Animal["gender"] }))
                    if (animalFormError) setAnimalFormError("")
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">male</SelectItem>
                    <SelectItem value="female">female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Health</Label>
                <Select
                  value={animalForm.healthStatus}
                  onValueChange={(value) =>
                    {
                      setAnimalForm((prev) => ({ ...prev, healthStatus: value as Animal["healthStatus"] }))
                      if (animalFormError) setAnimalFormError("")
                    }
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="healthy">healthy</SelectItem>
                    <SelectItem value="under-observation">under-observation</SelectItem>
                    <SelectItem value="critical">critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {animalFormError && <ErrorState title="Animal form validation" message={animalFormError} />}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnimalDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveAnimal}
              disabled={upsertAnimal.isPending}
              className="bg-foreground text-background"
            >
              {upsertAnimal.isPending ? "Saving..." : "Save Animal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
