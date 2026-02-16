"use client"

import { AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"

interface ErrorStateProps {
  message: string
  title?: string
  className?: string
  illustrationSrc?: string
  illustrationAlt?: string
}

export function ErrorState({
  message,
  title = "Something went wrong",
  className,
  illustrationSrc = "/assets/illustrations/error-zoo.svg",
  illustrationAlt = "Error state illustration",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive",
        className,
      )}
    >
      <img
        src={illustrationSrc}
        alt={illustrationAlt}
        className="mx-auto mb-3 h-20 w-auto max-w-[160px] object-contain"
        loading="lazy"
      />
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{title}</p>
          <p className="whitespace-pre-line text-xs leading-relaxed">{message}</p>
        </div>
      </div>
    </div>
  )
}
