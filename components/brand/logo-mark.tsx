import { cn } from "@/lib/utils"

interface LogoMarkProps {
  className?: string
  imageClassName?: string
  alt?: string
}

export function LogoMark({
  className,
  imageClassName,
  alt = "WIT Leisure Park logo",
}: LogoMarkProps) {
  return (
    <span className={cn("inline-flex items-center justify-center", className)}>
      <img
        src="/assets/brand/logo-mark.svg"
        alt={alt}
        className={cn("h-full w-full object-contain", imageClassName)}
        loading="eager"
      />
    </span>
  )
}
