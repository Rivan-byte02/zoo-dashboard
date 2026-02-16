import { Inbox } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  title?: string
  message?: string
  className?: string
  illustrationSrc?: string
  illustrationAlt?: string
}

export function EmptyState({
  title = "No Data",
  message = "No data is currently available.",
  className,
  illustrationSrc = "/assets/illustrations/empty-zoo.svg",
  illustrationAlt = "Empty state illustration",
}: EmptyStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-lg border border-border/60 bg-muted/20 px-4 py-6 text-center",
        className,
      )}
    >
      <img
        src={illustrationSrc}
        alt={illustrationAlt}
        className="mx-auto mb-3 h-20 w-auto max-w-[160px] object-contain"
        loading="lazy"
      />
      <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-background shadow-sm">
        <Inbox className="h-4 w-4 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{message}</p>
    </div>
  )
}
