import { useCallback, useRef, useState, type KeyboardEvent } from "react"
import { ChevronDown, LoaderCircle, Sparkles } from "lucide-react"

import type { BranchOption, ChangedFileItem, ComparisonMode } from "@/git/types"
import { CheckoutBranchPicker } from "@/components/sidebar/CheckoutBranchPicker"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SidebarFooter, useSidebar } from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { SHORTCUTS, useShortcut } from "@/lib/shortcuts"

type GitActionsPanelProps = {
  branchName: string
  branches: BranchOption[]
  isBranchesLoading: boolean
  comparisonMode: ComparisonMode
  files: ChangedFileItem[]
  hasUpstream: boolean
  aheadCount: number
  hiddenStagedFileCount: number
  commitMessage: string
  isCommitPending: boolean
  onCommitMessageChange: (value: string) => void
  isSuggestCommitPending: boolean
  onSuggestCommitMessage: () => void
  isCommitMessageProviderValid: boolean
  isCheckingAIProviders: boolean
  suggestCommitDisabledReason: string | null
  onCommit: () => void
  isPushPending: boolean
  onPush: () => void
  isFetchPending: boolean
  onFetch: () => void
  isPullPending: boolean
  onPull: () => void
  isCheckoutPending: boolean
  onCheckoutBranch: (branch: string) => void
  isVisible?: boolean
}

export function GitActionsPanel({
  branchName,
  branches,
  isBranchesLoading,
  comparisonMode,
  files,
  hasUpstream,
  aheadCount,
  hiddenStagedFileCount,
  commitMessage,
  isCommitPending,
  onCommitMessageChange,
  isSuggestCommitPending,
  onSuggestCommitMessage,
  isCommitMessageProviderValid,
  isCheckingAIProviders,
  suggestCommitDisabledReason,
  onCommit,
  isPushPending,
  onPush,
  isFetchPending,
  onFetch,
  isPullPending,
  onPull,
  isCheckoutPending,
  onCheckoutBranch,
  isVisible = true,
}: GitActionsPanelProps) {
  const { open, setOpen } = useSidebar()
  const commitMessageRef = useRef<HTMLTextAreaElement>(null)
  const [isPushMenuOpen, setIsPushMenuOpen] = useState(false)
  const stagedVisibleCount = files.filter((file) => file.hasStagedChanges).length
  const totalStagedCount = stagedVisibleCount + hiddenStagedFileCount

  const canUseGitActions = comparisonMode === "head"
  const hasCommitMessage = commitMessage.trim().length > 0
  const canCommit =
    canUseGitActions && stagedVisibleCount > 0 && hiddenStagedFileCount === 0 && hasCommitMessage
  const canPush = canUseGitActions && (!hasUpstream || aheadCount > 0)
  const canTriggerCommit = !isCommitPending && !isPushPending && canCommit
  const canTriggerPush = !isCommitPending && !isPushPending && canPush
  const canTriggerSuggestCommit =
    canUseGitActions &&
    stagedVisibleCount > 0 &&
    hiddenStagedFileCount === 0 &&
    isCommitMessageProviderValid &&
    !isCheckingAIProviders &&
    !isCommitPending &&
    !isSuggestCommitPending
  const commitSuggestionUnavailable = canTriggerSuggestCommit
    ? undefined
    : (suggestCommitDisabledReason ?? "Commit message generation unavailable.")
  const canTriggerFetch =
    canUseGitActions && !isFetchPending && !isPullPending && !isCheckoutPending
  const canTriggerPull = canUseGitActions && !isFetchPending && !isPullPending && !isCheckoutPending
  const canTriggerBranchSwitch = canUseGitActions && !isCheckoutPending && !isPullPending

  const focusCommitMessage = useCallback(() => {
    if (!isVisible) {
      return
    }

    if (open) {
      commitMessageRef.current?.focus()
      return
    }

    setOpen(true)
    requestAnimationFrame(() => {
      commitMessageRef.current?.focus()
    })
  }, [isVisible, open, setOpen])

  useShortcut("focusCommitMessage", focusCommitMessage)
  useShortcut("blurCommitMessage", () => {
    if (!isVisible) {
      return
    }

    if (document.activeElement === commitMessageRef.current) {
      commitMessageRef.current?.blur()
    }
  })
  useShortcut("pushBranch", () => {
    if (isVisible && canTriggerPush) {
      onPush()
    }
  })

  const handleCommitMessageKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      const isShiftPushShortcut =
        event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key.toLowerCase() === "p"

      if (isShiftPushShortcut) {
        event.preventDefault()
        if (canTriggerPush) {
          onPush()
        }
        return
      }

      if (event.key === "Escape") {
        event.preventDefault()
        commitMessageRef.current?.blur()
        return
      }

      const isCommitEnter =
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey

      if (!isCommitEnter) {
        return
      }

      event.preventDefault()
      if (canTriggerCommit) {
        onCommit()
      }
    },
    [canTriggerCommit, canTriggerPush, onCommit, onPush],
  )

  return (
    <SidebarFooter className="border-t border-sidebar-border/70 p-2.5">
      <div className="space-y-2">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex min-w-0 flex-1 basis-0 items-center gap-1.5">
              <CheckoutBranchPicker
                branchName={branchName}
                branches={branches}
                disabled={!canTriggerBranchSwitch || isBranchesLoading}
                isSwitchPending={isCheckoutPending}
                onSelectBranch={onCheckoutBranch}
              />
            </div>
            <p className="shrink-0 text-right type-meta font-medium text-sidebar-foreground type-data">
              {canUseGitActions ? `${totalStagedCount} staged` : "In comparison mode"}
            </p>
          </div>
          {!canUseGitActions ? (
            <p className="mt-1 truncate type-meta text-sidebar-foreground/65">
              Switch to HEAD to commit or push.
            </p>
          ) : null}
        </div>

        {canUseGitActions ? (
          <div className="space-y-2">
            <div className="relative">
              <textarea
                ref={commitMessageRef}
                value={commitMessage}
                onChange={(event) => onCommitMessageChange(event.target.value)}
                onKeyDown={handleCommitMessageKeyDown}
                placeholder="Commit message..."
                className="surface-sidebar-field focus-ring-default min-h-14 w-full resize-y px-2.5 py-1.5 pr-8 type-meta text-sidebar-foreground placeholder:text-sidebar-foreground/40"
              />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="absolute top-1.5 right-1.5 inline-flex">
                      <Button
                        type="button"
                        size="icon-sm"
                        className="h-6 w-6 p-0"
                        variant="outline"
                        aria-label="Generate commit message"
                        aria-description={commitSuggestionUnavailable}
                        disabled={!canTriggerSuggestCommit}
                        onClick={onSuggestCommitMessage}
                      >
                        {isSuggestCommitPending ? (
                          <LoaderCircle className="size-3 animate-spin" />
                        ) : (
                          <Sparkles className="size-3" />
                        )}
                        <span className="sr-only">Generate commit message</span>
                      </Button>
                    </span>
                  }
                />
                <TooltipContent side="top" sideOffset={6}>
                  {commitSuggestionUnavailable ?? "Generate commit message"}
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      disabled={!canTriggerCommit}
                      onClick={onCommit}
                    >
                      {isCommitPending ? <LoaderCircle className="animate-spin" /> : null}
                      Commit
                    </Button>
                  }
                />
                <TooltipContent side="top" sideOffset={6}>
                  Commit staged changes
                  <Kbd keys={SHORTCUTS.focusCommitMessage.keys} />
                  <Kbd keys={["Enter"]} />
                </TooltipContent>
              </Tooltip>
              <div className="flex flex-1 items-stretch">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1 rounded-r-none"
                        disabled={!canTriggerPush}
                        onClick={onPush}
                      >
                        {isPushPending ? <LoaderCircle className="animate-spin" /> : null}
                        Push
                      </Button>
                    }
                  />
                  <TooltipContent side="top" sideOffset={6}>
                    Push current branch
                    <Kbd keys={SHORTCUTS.pushBranch.keys} />
                  </TooltipContent>
                </Tooltip>
                <Popover open={isPushMenuOpen} onOpenChange={setIsPushMenuOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="More push actions"
                        className="w-6 rounded-l-none border-l-0 px-0"
                        disabled={!canTriggerFetch && !canTriggerPull}
                      >
                        <ChevronDown className="size-3" />
                      </Button>
                    }
                  />
                  <PopoverContent side="top" align="end" sideOffset={6} className="w-40 p-1">
                    <button
                      type="button"
                      disabled={!canTriggerFetch}
                      onClick={() => {
                        setIsPushMenuOpen(false)
                        onFetch()
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 type-meta text-left text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                    >
                      <span>Fetch</span>
                      {isFetchPending ? <LoaderCircle className="size-3 animate-spin" /> : null}
                    </button>
                    <button
                      type="button"
                      disabled={!canTriggerPull}
                      onClick={() => {
                        setIsPushMenuOpen(false)
                        onPull()
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 type-meta text-left text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                    >
                      <span>Pull</span>
                      {isPullPending ? <LoaderCircle className="size-3 animate-spin" /> : null}
                    </button>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </SidebarFooter>
  )
}
