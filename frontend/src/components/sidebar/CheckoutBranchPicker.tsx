import { ChevronDown, GitBranch, LoaderCircle } from "lucide-react"

import { BranchCombobox } from "@/components/BranchCombobox"
import { Button } from "@/components/ui/button"
import type { BranchOption } from "@/git/types"

type CheckoutBranchPickerProps = {
  branchName: string
  branches: BranchOption[]
  disabled?: boolean
  isSwitchPending?: boolean
  onSelectBranch: (branch: string) => void
}

export function CheckoutBranchPicker({
  branchName,
  branches,
  disabled = false,
  isSwitchPending = false,
  onSelectBranch,
}: CheckoutBranchPickerProps) {
  return (
    <BranchCombobox
      branches={branches}
      value={branchName}
      onSelect={onSelectBranch}
      placeholder="Switch branch..."
      disabled={disabled}
      variant="sidebar"
      side="top"
      trigger={
        <Button
          type="button"
          variant="ghost"
          className="surface-sidebar-field interactive-sidebar h-7 min-w-0 w-full max-w-full justify-between gap-2 px-2 text-sidebar-foreground"
          aria-label="Switch current branch"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <GitBranch className="size-3.5 shrink-0 text-sidebar-foreground/60" />
            <span className="min-w-0 truncate type-meta font-medium text-sidebar-foreground type-data">
              {branchName}
            </span>
          </span>
          {isSwitchPending ? (
            <LoaderCircle className="size-3.5 shrink-0 animate-spin text-sidebar-foreground/60" />
          ) : (
            <ChevronDown className="size-3.5 shrink-0 text-sidebar-foreground/50 transition-transform duration-200 ease-in-out motion-reduce:transition-none group-data-popup-open/button:rotate-180" />
          )}
        </Button>
      }
    />
  )
}
