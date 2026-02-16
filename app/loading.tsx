import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <div className="hidden bg-foreground lg:block lg:w-[42%]" />
      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-sm sm:p-8">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-2 h-4 w-52" />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-11 w-full rounded-md" />
            <Skeleton className="h-11 w-full rounded-md" />
            <Skeleton className="h-11 w-full rounded-md" />
          </div>
        </div>
      </main>
    </div>
  )
}
