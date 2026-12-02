import type { ComponentProps } from "react"
import type { VariantProps } from "class-variance-authority"
import { ChevronDown } from "lucide-react"

import { fieldVariants } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function NativeSelect({
  className,
  surface,
  ...props
}: ComponentProps<"select"> & VariantProps<typeof fieldVariants>) {
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn("relative w-full has-[select:disabled]:opacity-50", className)}
    >
      <select
        data-slot="native-select"
        className={cn(
          fieldVariants({ surface }),
          "h-8 appearance-none py-1 pr-8 pl-2.5 disabled:opacity-100",
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}

function NativeSelectOption(props: ComponentProps<"option">) {
  return <option data-slot="native-select-option" {...props} />
}

export { NativeSelect, NativeSelectOption }
