import { Folder, FolderOpen, Minus, Plus, Search, X } from "lucide-react"
import * as React from "react"

import type { ChangedFileItem, ComparisonMode } from "@/git/types"
import { SidebarFileTree } from "@/components/file-tree/SidebarFileTree"
import { fileStatusIndicatorClassNames } from "@/components/file-tree/status-indicator"
import type { SidebarTreeFolderNode } from "@/components/file-tree/tree-model"
import { Button } from "@/components/ui/button"
import { SidebarPanelStickyHeader } from "@/components/sidebar/SidebarPanelStickyHeader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

function isPartiallyStaged(file: ChangedFileItem) {
  return file.hasStagedChanges && file.hasUnstagedChanges
}

function PartialStageIcon() {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-4 w-3.5 shrink-0 items-center justify-center"
    >
      <Plus className="absolute left-1/2 top-0 size-2.5 -translate-x-1/2" strokeWidth={2.5} />
      <Minus className="absolute bottom-0 left-1/2 size-2.5 -translate-x-1/2" strokeWidth={2.5} />
    </span>
  )
}

function StageActionIcon({ file }: { file: ChangedFileItem }) {
  if (isPartiallyStaged(file)) {
    return <PartialStageIcon />
  }

  return file.hasStagedChanges ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />
}

function getStageActionLabel(file: ChangedFileItem) {
  if (isPartiallyStaged(file)) {
    return "Partially staged. Unstage file"
  }

  return file.hasStagedChanges ? "Unstage file" : "Stage file"
}

type CurrentFilesPanelProps = {
  files: ChangedFileItem[]
  totalFileCount: number
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  tree: SidebarTreeFolderNode<ChangedFileItem>
  expandedPaths: string[]
  hasExpandableFolders: boolean
  areAllFoldersExpanded: boolean
  onToggleFolder: (path: string) => void
  onToggleAllFolders: () => void
  selectedFile: ChangedFileItem | null
  scopePath: string
  comparisonMode: ComparisonMode
  isMergeInProgress: boolean
  onSelectFile: (path: string) => void
  stagePendingPaths: string[]
  isBulkStagePending: boolean
  onToggleStage: (file: ChangedFileItem) => void
  onStageAll: () => void
  onUnstageAll: () => void
}

type CurrentFilesPanelControlsProps = {
  areAllFoldersExpanded: boolean
  bulkActionDisabled: boolean
  bulkActionLabel: string
  folderToggleLabel: string
  hasExpandableFolders: boolean
  hasScrolledFiles: boolean
  searchInputRef: React.RefObject<HTMLInputElement | null>
  searchQuery: string
  showBulkStageActions: boolean
  visibleFileCountLabel: string
  onBulkAction: () => void
  onSearchQueryChange: (query: string) => void
  onToggleAllFolders: () => void
}

function CurrentFilesPanelControls({
  areAllFoldersExpanded,
  bulkActionDisabled,
  bulkActionLabel,
  folderToggleLabel,
  hasExpandableFolders,
  hasScrolledFiles,
  searchInputRef,
  searchQuery,
  showBulkStageActions,
  visibleFileCountLabel,
  onBulkAction,
  onSearchQueryChange,
  onToggleAllFolders,
}: CurrentFilesPanelControlsProps) {
  return (
    <SidebarPanelStickyHeader showDivider={hasScrolledFiles}>
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="whitespace-nowrap type-meta font-medium text-sidebar-foreground/72">
          {visibleFileCountLabel}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {hasExpandableFolders ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="quiet"
                    aria-label={folderToggleLabel}
                    onClick={onToggleAllFolders}
                  >
                    {areAllFoldersExpanded ? (
                      <Folder className="size-3.5" />
                    ) : (
                      <FolderOpen className="size-3.5" />
                    )}
                  </Button>
                }
              />
              <TooltipContent side="top" sideOffset={6}>
                {folderToggleLabel}
              </TooltipContent>
            </Tooltip>
          ) : null}
          {showBulkStageActions ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="min-w-[5.75rem]"
              disabled={bulkActionDisabled}
              onClick={onBulkAction}
            >
              {bulkActionLabel}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="relative mt-2">
        <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-sidebar-foreground/45" />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") {
              return
            }

            event.preventDefault()
            if (searchQuery) {
              onSearchQueryChange("")
              return
            }

            searchInputRef.current?.blur()
          }}
          placeholder="Search files"
          aria-label="Search changed files"
          className="h-8 w-full rounded-md border border-sidebar-border/70 bg-sidebar/70 pl-7 pr-7 type-meta text-sidebar-foreground outline-none transition-colors placeholder:text-sidebar-foreground/45 focus:border-sidebar-ring/70 focus:bg-sidebar"
        />
        {searchQuery ? (
          <Button
            variant="quiet"
            size="icon-2xs"
            className="absolute right-1.5 top-1/2 -translate-y-1/2"
            aria-label="Clear file search"
            onClick={() => {
              onSearchQueryChange("")
              searchInputRef.current?.focus()
            }}
          >
            <X className="size-3.5" />
          </Button>
        ) : null}
      </div>
    </SidebarPanelStickyHeader>
  )
}

export function CurrentFilesPanel({
  files,
  totalFileCount,
  searchQuery,
  onSearchQueryChange,
  searchInputRef,
  tree,
  expandedPaths,
  hasExpandableFolders,
  areAllFoldersExpanded,
  onToggleFolder,
  onToggleAllFolders,
  selectedFile,
  scopePath,
  comparisonMode,
  isMergeInProgress,
  onSelectFile,
  stagePendingPaths,
  isBulkStagePending,
  onToggleStage,
  onStageAll,
  onUnstageAll,
}: CurrentFilesPanelProps) {
  const stagePendingPathSet = React.useMemo(() => new Set(stagePendingPaths), [stagePendingPaths])
  const canUseGitActions = comparisonMode === "head"
  const showBulkStageActions = scopePath === "."
  const isSearching = searchQuery.trim().length > 0
  const changedFileLabel = totalFileCount === 1 ? "file" : "files"
  const visibleFileCountLabel = isSearching
    ? `${files.length} of ${totalFileCount} changed ${changedFileLabel}`
    : `${totalFileCount} changed ${changedFileLabel}`
  const stageAllCount = React.useMemo(
    () => files.filter((file) => file.hasUnstagedChanges).length,
    [files],
  )
  const unstageAllCount = React.useMemo(
    () => files.filter((file) => file.hasStagedChanges).length,
    [files],
  )
  const showUnstageAll = stageAllCount === 0 && unstageAllCount > 0
  const bulkActionLabel = showUnstageAll ? "Unstage All" : "Stage All"
  const bulkActionDisabled =
    !canUseGitActions ||
    isBulkStagePending ||
    (showUnstageAll ? unstageAllCount === 0 : stageAllCount === 0)
  const folderToggleLabel = areAllFoldersExpanded ? "Collapse all folders" : "Expand all folders"
  const handleBulkAction = showUnstageAll ? onUnstageAll : onStageAll
  const [hasScrolledFiles, setHasScrolledFiles] = React.useState(false)

  React.useEffect(() => {
    const scrollContainer = searchInputRef.current?.closest('[data-sidebar="content"]')
    if (!(scrollContainer instanceof HTMLElement)) {
      return
    }

    const updateScrolledState = () => {
      setHasScrolledFiles(scrollContainer.scrollTop > 0)
    }

    updateScrolledState()
    scrollContainer.addEventListener("scroll", updateScrolledState, { passive: true })

    return () => scrollContainer.removeEventListener("scroll", updateScrolledState)
  }, [searchInputRef])

  return (
    <>
      <CurrentFilesPanelControls
        areAllFoldersExpanded={areAllFoldersExpanded}
        bulkActionDisabled={bulkActionDisabled}
        bulkActionLabel={bulkActionLabel}
        folderToggleLabel={folderToggleLabel}
        hasExpandableFolders={hasExpandableFolders}
        hasScrolledFiles={hasScrolledFiles}
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        showBulkStageActions={showBulkStageActions}
        visibleFileCountLabel={visibleFileCountLabel}
        onBulkAction={handleBulkAction}
        onSearchQueryChange={onSearchQueryChange}
        onToggleAllFolders={onToggleAllFolders}
      />
      <SidebarFileTree
        root={tree}
        expandedPaths={expandedPaths}
        selectedPath={selectedFile?.displayPath ?? null}
        showRoot={false}
        indent={10}
        density="comfortable"
        getFileIndicatorClassName={(file) => fileStatusIndicatorClassNames[file.status]}
        getFileLanguage={(file) => file.language}
        renderFileAction={
          isMergeInProgress || !canUseGitActions
            ? undefined
            : (file) => {
                const isPending = stagePendingPathSet.has(file.path)
                const hasAction = file.hasStagedChanges || file.hasUnstagedChanges
                const isDisabled = !hasAction || isPending
                const actionLabel = getStageActionLabel(file)

                return (
                  <Button
                    variant="quiet"
                    size="icon-2xs"
                    aria-label={`${actionLabel}: ${file.displayPath}`}
                    title={actionLabel}
                    disabled={isDisabled}
                    focusableWhenDisabled
                    onClick={(event) => {
                      event.stopPropagation()
                      if (!isDisabled) {
                        onToggleStage(file)
                      }
                    }}
                  >
                    <StageActionIcon file={file} />
                  </Button>
                )
              }
        }
        onToggleFolder={onToggleFolder}
        onSelectFile={(path, file) => {
          if (file) {
            onSelectFile(file.path)
            return
          }

          onSelectFile(path)
        }}
      />
    </>
  )
}
