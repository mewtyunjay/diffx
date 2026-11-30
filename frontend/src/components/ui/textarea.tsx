import type { ComponentProps } from "react"
import type { VariantProps } from "class-variance-authority"

import { fieldVariants } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function Textarea({
  className,
  surface,
  ...props
}: ComponentProps<"textarea"> & VariantProps<typeof fieldVariants>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldVariants({ surface }), "min-h-16 resize-y px-2.5 py-1.5", className)}
      {...props}
    />
  )
}

export { Textarea }
