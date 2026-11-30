import { Input as InputPrimitive } from "@base-ui/react/input"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const fieldVariants = cva(
  "w-full min-w-0 type-body text-foreground placeholder:text-foreground-faint focus-ring-default disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
  {
    variants: {
      surface: {
        default: "surface-field",
        sidebar: "surface-sidebar-field",
      },
    },
    defaultVariants: { surface: "default" },
  },
)

function Input({
  className,
  surface,
  ...props
}: Omit<InputPrimitive.Props, "className"> &
  VariantProps<typeof fieldVariants> & { className?: string }) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(fieldVariants({ surface }), "h-8 px-2.5 py-1", className)}
      {...props}
    />
  )
}

export { fieldVariants, Input }
