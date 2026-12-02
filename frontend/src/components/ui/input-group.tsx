import { Input as InputPrimitive } from "@base-ui/react/input"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { fieldVariants } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function InputGroup({
  className,
  surface,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof fieldVariants>) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        fieldVariants({ surface }),
        "group/input-group relative flex h-8 items-center has-[>textarea]:h-auto has-[>textarea]:items-start has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:shadow-[0_0_0_3px_var(--focus-ring-soft)] has-[>[data-align=inline-start]]:[&>input]:pl-1.5 has-[>[data-align=inline-end]]:[&>input]:pr-1",
        className,
      )}
      {...props}
    />
  )
}

const inputGroupAddonVariants = cva(
  "flex shrink-0 items-center gap-1 text-foreground-faint group-has-[>textarea]/input-group:pt-1.5 [&>svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      align: {
        "inline-start": "order-first pl-2",
        "inline-end": "order-last pr-1.5",
      },
    },
    defaultVariants: { align: "inline-start" },
  },
)

function InputGroupAddon({
  className,
  align,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    // Mouse shortcut to focus the field; keyboard users tab to the control itself.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      data-slot="input-group-addon"
      data-align={align ?? "inline-start"}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) return
        event.currentTarget.parentElement
          ?.querySelector<HTMLElement>("[data-slot=input-group-control]")
          ?.focus()
      }}
      {...props}
    />
  )
}

const controlClassName =
  "min-w-0 flex-1 bg-transparent px-2.5 type-body text-foreground outline-none placeholder:text-foreground-faint"

function InputGroupInput({
  className,
  ...props
}: Omit<InputPrimitive.Props, "className"> & { className?: string }) {
  return (
    <InputPrimitive
      data-slot="input-group-control"
      className={cn(controlClassName, "h-full", className)}
      {...props}
    />
  )
}

function InputGroupTextarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="input-group-control"
      className={cn(controlClassName, "min-h-16 resize-y py-1.5", className)}
      {...props}
    />
  )
}

export { InputGroup, InputGroupAddon, InputGroupInput, InputGroupTextarea }
