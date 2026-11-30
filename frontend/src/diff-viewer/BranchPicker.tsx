import { ChevronDown, GitBranch } from "lucide-react"

import { BranchCombobox } from "@/components/BranchCombobox"
import { Button } from "@/components/ui/button"
import type { BranchOption } from "@/git/types"
import { cn } from "@/lib/utils"

type BranchPickerProps = {
  branches: BranchOption[]
  currentRef: string
  selectedBaseRef: string
  onSelectBaseRef: (baseRef: string) => void
  disabled?: boolean
  variant?: "header" | "sidebar"
}

export function BranchPicker({
  branches,
  currentRef,
  selectedBaseRef,
  onSelectBaseRef,
  disabled = false,
  variant = "sidebar",
}: BranchPickerProps) {
  const isHeader = variant === "header"
  const currentBranchName = currentRef.trim()
  const remoteCurrentBranch = currentBranchName ? `origin/${currentBranchName}` : undefined
  const remoteShortcut = branches.find(
    (branch) => branch.kind === "remote" && branch.name === remoteCurrentBranch,
  )
  const comparisonBranches = branches.filter((branch) =>
    branch.kind === "local" ? !branch.isCurrent : branch.name !== remoteCurrentBranch,
  )

  return (
    <BranchCombobox
      branches={comparisonBranches}
      shortcuts={remoteShortcut ? ["HEAD", remoteShortcut.name] : ["HEAD"]}
      value={selectedBaseRef}
      onSelect={onSelectBaseRef}
      placeholder={isHeader ? "Compare with..." : "Search branches..."}
      disabled={disabled}
      variant={variant}
      side="bottom"
      trigger={
        <Button
          type="button"
          variant="ghost"
          className={cn(
            "interactive-soft justify-between gap-2 px-3 text-left shadow-none",
            isHeader
              ? "surface-field-quiet h-8 min-w-0 max-w-56 text-foreground hover:bg-muted/80"
              : "surface-sidebar-field interactive-sidebar h-7 w-full text-sidebar-foreground",
          )}
          aria-label="Select diff base branch"
        >
          <span className="flex min-w-0 items-center gap-2">
            <GitBranch
              className={cn(
                "size-3.5 shrink-0",
                isHeader ? "text-muted-foreground" : "text-sidebar-foreground/42",
              )}
            />
            <span
              className={cn(
                "min-w-0 truncate type-meta font-medium",
                isHeader ? "text-foreground" : "text-sidebar-foreground",
              )}
            >
              {selectedBaseRef}
            </span>
          </span>
          <ChevronDown
            data-icon="inline-end"
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-200 ease-in-out motion-reduce:transition-none group-data-popup-open/button:rotate-180",
              isHeader ? "text-muted-foreground" : "text-sidebar-foreground/42",
            )}
          />
        </Button>
      }
    />
  )
}
