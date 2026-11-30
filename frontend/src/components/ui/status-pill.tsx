import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

const statusPillVariants = cva(
  "inline-flex max-w-full shrink-0 items-center rounded-sm border type-meta",
  {
    variants: {
      tone: {
        neutral: "border-border bg-muted/45 text-muted-foreground",
        success: "border-success-border bg-success-soft text-success",
        warning: "border-warning-border bg-warning-soft text-warning",
        danger: "border-danger-border bg-danger-soft text-danger",
        merged: "border-merged-border bg-merged-soft text-merged",
      },
      size: {
        sm: "h-5 px-1.5",
        default: "h-6 px-2",
      },
      emphasis: {
        status: "font-medium",
        meta: "",
      },
    },
    defaultVariants: { tone: "neutral", size: "default", emphasis: "status" },
  },
)

type StatusTone = NonNullable<VariantProps<typeof statusPillVariants>["tone"]>

function StatusPill({
  className,
  tone,
  size,
  emphasis,
  children,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof statusPillVariants>) {
  return (
    <span
      data-slot="status-pill"
      className={cn(statusPillVariants({ tone, size, emphasis }), className)}
      {...props}
    >
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}

export { StatusPill, type StatusTone }
