import { Combobox } from "@base-ui/react/combobox"
import { Check, GitBranch, Search } from "lucide-react"
import { Fragment, useMemo, useRef, type KeyboardEvent, type ReactElement } from "react"

import type { BranchOption } from "@/git/types"
import { cn } from "@/lib/utils"

type BranchGroup = { label?: string; items: string[] }

type BranchComboboxProps = {
  branches: BranchOption[]
  shortcuts?: string[]
  value: string
  onSelect: (branch: string) => void
  trigger: ReactElement
  placeholder: string
  disabled?: boolean
  variant: "header" | "sidebar"
  side: "top" | "bottom"
}

const noShortcuts: string[] = []

function branchLabel(branch: string) {
  return branch === "HEAD" ? "HEAD (current)" : branch
}

function matchesBranch(branch: string, query: string) {
  return branchLabel(branch).toLowerCase().includes(query.trim().toLowerCase())
}

const searchNavigation: Record<string, string> = {
  n: "ArrowDown",
  j: "ArrowDown",
  p: "ArrowUp",
  k: "ArrowUp",
}

function handleSearchNavigation(event: KeyboardEvent<HTMLInputElement>) {
  if (!event.ctrlKey || event.nativeEvent.isComposing) return
  const key = searchNavigation[event.key]
  if (!key) return

  event.preventDefault()
  event.currentTarget.dispatchEvent(
    new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  )
}

export function BranchCombobox({
  branches,
  shortcuts = noShortcuts,
  value,
  onSelect,
  trigger,
  placeholder,
  disabled,
  variant,
  side,
}: BranchComboboxProps) {
  const searchRef = useRef<HTMLInputElement>(null)
  const groups = useMemo(() => {
    const local: string[] = []
    const remote: string[] = []
    for (const branch of branches) {
      const group = branch.kind === "local" ? local : remote
      group.push(branch.name)
    }

    return [
      { items: shortcuts },
      { label: "Local branches", items: local },
      { label: "Remote branches", items: remote },
    ].filter((group) => group.items.length > 0)
  }, [branches, shortcuts])
  const isHeader = variant === "header"

  return (
    <Combobox.Root<string>
      items={groups}
      value={value}
      disabled={disabled}
      filter={matchesBranch}
      itemToStringLabel={branchLabel}
      autoHighlight
      loopFocus={false}
      onOpenChange={(open, details) => {
        if (
          !open &&
          details.reason === "none" &&
          details.event instanceof window.KeyboardEvent &&
          details.event.key === "Enter"
        ) {
          details.cancel()
        }
      }}
      onValueChange={(branch, details) => {
        // Checking out a branch requires an explicit selection from the popup.
        if (details.reason !== "item-press" || branch === null) {
          details.cancel()
          return
        }
        onSelect(branch)
      }}
    >
      <Combobox.Trigger
        render={trigger}
        onKeyDown={(event) => {
          // Closed-trigger typeahead can consume Space after a printable key.
          if (event.key.length === 1 && event.key !== " ") event.preventBaseUIHandler()
        }}
      />
      <Combobox.Portal>
        <Combobox.Positioner side={side} align="start" sideOffset={8} className="isolate z-50">
          <Combobox.Popup
            data-slot="branch-picker-popup"
            initialFocus={searchRef}
            className={cn(
              "flex min-h-0 max-h-popover min-w-(--anchor-width) w-popover flex-col overflow-hidden p-0 origin-(--transform-origin) outline-none transition duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:data-[side=bottom]:-translate-y-2 data-starting-style:data-[side=top]:translate-y-2 motion-reduce:transition-none",
              isHeader
                ? "surface-elevated text-foreground"
                : "surface-sidebar-elevated text-sidebar-foreground",
            )}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-3 py-2.5">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <Combobox.Input
                ref={searchRef}
                aria-label="Search branches"
                placeholder={placeholder}
                onKeyDown={handleSearchNavigation}
                className={cn(
                  "flex h-6 w-full min-w-0 bg-transparent type-meta outline-none",
                  isHeader
                    ? "text-foreground placeholder:text-muted-foreground"
                    : "text-sidebar-foreground placeholder:text-foreground-faint",
                )}
              />
            </div>
            <Combobox.Empty>
              <div className="px-3 py-6 text-center type-meta text-muted-foreground">
                No matching branches.
              </div>
            </Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-1.5 data-empty:p-0">
              {(group: BranchGroup, index) => (
                <Fragment key={group.label ?? "shortcuts"}>
                  {index > 0 ? <Combobox.Separator className="my-1 h-px bg-border/55" /> : null}
                  <Combobox.Group
                    items={group.items}
                    className={group.label ? "overflow-hidden p-1" : undefined}
                    aria-label={group.label ? undefined : "Branch shortcuts"}
                  >
                    {group.label ? (
                      <Combobox.GroupLabel
                        className={cn(
                          "type-section-label px-2 pb-1 pt-1",
                          isHeader ? "text-foreground-faint" : "text-foreground-faint",
                        )}
                      >
                        {group.label}
                      </Combobox.GroupLabel>
                    ) : null}
                    <Combobox.Collection>
                      {(branch: string) => (
                        <Combobox.Item
                          key={branch}
                          value={branch}
                          className={cn(
                            "flex cursor-default items-center justify-between gap-2.5 rounded-md px-2.5 py-1.5 type-meta outline-none select-none",
                            isHeader
                              ? "data-highlighted:bg-muted"
                              : "data-highlighted:bg-sidebar-accent/55",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <GitBranch
                              className={cn(
                                "size-3.5 shrink-0",
                                isHeader ? "text-muted-foreground" : "text-foreground-faint",
                              )}
                            />
                            <span className="truncate">{branchLabel(branch)}</span>
                          </div>
                          <Combobox.ItemIndicator
                            aria-hidden="true"
                            className={
                              isHeader ? "text-foreground-secondary" : "text-foreground-secondary"
                            }
                          >
                            <Check className="size-3.5" />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                </Fragment>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
