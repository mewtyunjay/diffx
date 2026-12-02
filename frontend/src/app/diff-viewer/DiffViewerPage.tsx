import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FolderTree, LoaderCircle, Settings2 } from "lucide-react"

import { AISettingsModal } from "@/app/ai/components/AISettingsModal"
import { useCommitMessageSuggestion } from "@/app/ai/hooks/useCommitMessageSuggestion"
import { useAISettings } from "@/app/ai/hooks/useAISettings"
import { CommitDetailPane } from "@/app/diff-viewer/change-set/CommitDetailPane"
import type { ChangeSetSource } from "@/app/diff-viewer/change-set/types"
import { useCommitDetailState } from "@/app/diff-viewer/change-set/useCommitDetailState"
import { PullRequestDetailPane } from "@/app/diff-viewer/pull-request/PullRequestDetailPane"
import { PullRequestListPanel } from "@/app/diff-viewer/pull-request/PullRequestListPanel"
import { usePullRequestActions } from "@/app/diff-viewer/pull-request/usePullRequestActions"
import { usePullRequestDetailState } from "@/app/diff-viewer/pull-request/usePullRequestDetailState"
import { usePullRequestsState } from "@/app/diff-viewer/pull-request/usePullRequestsState"
import { useDiffViewerPreferences } from "@/app/diff-viewer/useDiffViewerPreferences"
import { resolveCommitSuggestionDisabledReason } from "@/app/diff-viewer/commit-suggestion-guard"
import { DiffViewerStatusBanners } from "@/app/diff-viewer/DiffViewerStatusBanners"
import { DiffTotals } from "@/app/diff-viewer/DiffTotals"
import { WorkingTreeSurface } from "@/app/diff-viewer/WorkingTreeSurface"
import { canPreviewFile } from "@/components/diff/RenderedFilePane"
import { useRepoEventsRefresh } from "@/diff-viewer/useRepoEventsRefresh"
import { useAnnotationSession } from "@/diff-viewer/hooks/useAnnotationSession"
import { useBranchesState } from "@/diff-viewer/hooks/useBranchesState"
import { useChangedFilesState } from "@/diff-viewer/hooks/useChangedFilesState"
import { useCommitsState } from "@/diff-viewer/hooks/useCommitsState"
import { useFileTreeNav } from "@/diff-viewer/hooks/useFileTreeNav"
import { useGitActionCommands } from "@/diff-viewer/hooks/useGitActionCommands"
import { useMergeConflictState } from "@/diff-viewer/hooks/useMergeConflictState"
import { useSelectedDiff } from "@/diff-viewer/hooks/useSelectedDiff"
import type {
  ChangedFilesResult,
  CommitItem,
  MergeMethod,
  PullRequestFilter,
  PullRequestListItem,
} from "@/git/types"
import { fuzzyFilterChangedFiles } from "@/components/file-tree/fuzzy-search"
import { AppShell } from "@/components/app-shell"
import { FileTreePanel } from "@/components/sidebar/FileTreePanel"
import type { SidebarPanelTab } from "@/components/sidebar/SidebarPanelTabs"
import { GitActionsPanel } from "@/components/sidebar/GitActionsPanel"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { SidebarHeader } from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useScope, useShortcut } from "@/lib/shortcuts"

export function DiffViewerPage() {
  const diffScrollRef = useRef<HTMLDivElement | null>(null)
  const fileWindowScrollRef = useRef<HTMLDivElement | null>(null)
  const [latestChangedFilesResult, setLatestChangedFilesResult] =
    useState<ChangedFilesResult | null>(null)
  const [isAISettingsModalOpen, setIsAISettingsModalOpen] = useState(false)
  const [fileSearchQuery, setFileSearchQuery] = useState("")
  const [renderMode, setRenderMode] = useState<"code" | "preview">("code")
  const [sidebarTab, setSidebarTab] = useState<SidebarPanelTab>("current")
  const [pullRequestFilter, setPullRequestFilter] = useState<PullRequestFilter>("open")
  const [selectedChangeSet, setSelectedChangeSet] = useState<ChangeSetSource>({
    kind: "working-tree",
  })
  const isPullRequestSurface =
    sidebarTab === "pull-request" || selectedChangeSet.kind === "pull-request"
  const isWorkingTreeSource = selectedChangeSet.kind === "working-tree" && !isPullRequestSurface
  const selectedCommitHash = selectedChangeSet.kind === "commit" ? selectedChangeSet.hash : null
  const selectedPullRequestNumber =
    selectedChangeSet.kind === "pull-request" ? selectedChangeSet.number : null

  const { branches, branchesError, isBranchesLoading, refreshBranches, setBranchesError } =
    useBranchesState()

  const {
    baseCommit,
    branchSync,
    comparisonMode,
    currentRef,
    files,
    filesError,
    handleSelectBaseRef,
    hiddenStagedFileCount,
    isFilesLoading,
    mergeState,
    refreshChangedFiles,
    repoName,
    scopePath,
    selectedBaseRef,
    selectedFilePath,
    setFilesError,
    setSelectedFilePath,
    workspaceName,
  } = useChangedFilesState({
    onApplyResult: setLatestChangedFilesResult,
  })

  const {
    conflictFile,
    conflictFileError,
    getConflictProgressLabel,
    isConflictFileLoading,
    isConflictMode,
    isResolvePending,
    resolveSelectedConflict,
    selectedConflictPath,
    showAllFiles,
    showConflicts,
    showMergeResolvedState,
    visibleFiles,
  } = useMergeConflictState({
    files,
    mergeState,
    selectedFilePath,
    setSelectedFilePath,
    refreshChangedFiles,
  })

  const filteredVisibleFiles = useMemo(
    () => fuzzyFilterChangedFiles(visibleFiles, fileSearchQuery),
    [fileSearchQuery, visibleFiles],
  )
  const selectedFile =
    filteredVisibleFiles.find((file) => file.path === selectedFilePath) ??
    filteredVisibleFiles[0] ??
    null
  const initialDiffPreloads = useMemo(() => {
    if (!latestChangedFilesResult?.diffs) {
      return null
    }

    return latestChangedFilesResult.diffs.flatMap((diff) => {
      const file = latestChangedFilesResult.files.find(
        (candidate) =>
          candidate.path === diff.path &&
          (candidate.previousPath ?? "") === (diff.previousPath ?? "") &&
          candidate.status === diff.status,
      )

      return file ? [{ file, diff }] : []
    })
  }, [latestChangedFilesResult])
  const repoLabel = repoName || workspaceName || "repository"

  const {
    tree,
    expandedPaths,
    hasExpandableFolders,
    areAllFoldersExpanded,
    handleToggleFolder,
    handleToggleAllFolders,
    prevFile,
    nextFile,
    indexOfSelected,
    totalNavigable,
  } = useFileTreeNav({
    files: filteredVisibleFiles,
    selectedFilePath: selectedFile?.path ?? null,
    repoName,
    workspaceName,
    autoExpandFolders: fileSearchQuery.trim().length > 0,
  })

  useScope("diff")

  const goPrevFile = useCallback(() => {
    if (isWorkingTreeSource && prevFile) setSelectedFilePath(prevFile.path)
  }, [isWorkingTreeSource, prevFile, setSelectedFilePath])

  const goNextFile = useCallback(() => {
    if (isWorkingTreeSource && nextFile) setSelectedFilePath(nextFile.path)
  }, [isWorkingTreeSource, nextFile, setSelectedFilePath])

  useShortcut("prevFile", goPrevFile)
  useShortcut("prevFileAlt", goPrevFile)
  useShortcut("nextFile", goNextFile)
  useShortcut("nextFileAlt", goNextFile)

  const scrollFileWindowBy = useCallback((offset: number) => {
    const scroller = diffScrollRef.current ?? fileWindowScrollRef.current
    scroller?.scrollBy({ top: offset, behavior: "auto" })
  }, [])

  useShortcut("scrollFileUp", () => {
    scrollFileWindowBy(-120)
  })
  useShortcut("scrollFileDown", () => {
    scrollFileWindowBy(120)
  })

  const { currentDisplayedDiff, diffError, isDiffLoading } = useSelectedDiff({
    baseCommit,
    initialDiffs: initialDiffPreloads,
    initialDiff: latestChangedFilesResult?.initialDiff ?? null,
    selectedBaseRef,
    selectedFile,
  })

  const {
    canCopyAnnotations,
    canSendAnnotations,
    clearDraftToken,
    copyAnnotations,
    copyState,
    deleteAnnotation,
    pruneForDiff,
    pruneForFiles,
    saveAnnotation,
    sendAnnotations,
    sendState,
    visibleSavedAnnotations,
  } = useAnnotationSession({
    currentDiff: currentDisplayedDiff,
    selectedFile,
  })

  useEffect(() => {
    if (!currentDisplayedDiff) {
      return
    }

    pruneForDiff(currentDisplayedDiff)
  }, [currentDisplayedDiff, pruneForDiff])

  useEffect(() => {
    if (!latestChangedFilesResult) {
      return
    }

    pruneForFiles(latestChangedFilesResult.files)
  }, [latestChangedFilesResult, pruneForFiles])

  const gitActions = useGitActionCommands({
    currentBranch: currentRef,
    files: visibleFiles,
    refreshBranches,
    refreshChangedFiles,
  })
  const { commits, commitsError, hasMoreCommits, isCommitsLoading, loadMoreCommits } =
    useCommitsState({
      enabled: sidebarTab === "commits",
      currentRef,
    })
  const commitChangeSetState = useCommitDetailState({
    hash: selectedCommitHash,
  })
  const showConflictsTab = mergeState.inProgress && mergeState.unresolvedCount > 0
  const activeSidebarTab = sidebarTab === "conflicts" && !showConflictsTab ? "current" : sidebarTab
  const {
    repo: pullRequestRepo,
    prs: pullRequests,
    state: pullRequestsIntegrationState,
    error: pullRequestsError,
    isLoading: isPullRequestsLoading,
    refresh: refreshPullRequests,
  } = usePullRequestsState({
    enabled: activeSidebarTab === "pull-request",
    filter: pullRequestFilter,
  })
  const {
    detail: pullRequestDetail,
    error: pullRequestDetailError,
    isLoading: isPullRequestDetailLoading,
    loadFileDiff: loadPullRequestFileDiff,
    refresh: refreshPullRequestDetail,
  } = usePullRequestDetailState({
    number: selectedPullRequestNumber,
  })
  const refreshPullRequestViews = useCallback(async () => {
    await Promise.all([refreshPullRequests(), refreshPullRequestDetail()])
  }, [refreshPullRequestDetail, refreshPullRequests])
  const {
    approve: approveSelectedPullRequest,
    approvePendingNumber,
    merge: mergeSelectedPullRequest,
    mergePendingNumber,
  } = usePullRequestActions({
    onSuccess: refreshPullRequestViews,
  })
  const aiSettingsState = useAISettings()
  const diffViewerPreferencesState = useDiffViewerPreferences()
  const { preferences: diffViewerPreferences, updateActivePreferences } = diffViewerPreferencesState
  const commitFeatureState = aiSettingsState.featureStateByID.commitMessage
  const commitProviderStatus = commitFeatureState?.provider
    ? aiSettingsState.agentByID[commitFeatureState.provider]
    : undefined

  const commitSuggestion = useCommitMessageSuggestion({
    onApplySuggestion: (message) => {
      gitActions.setCommitMessage(message)
    },
  })

  const handleSidebarTabChange = useCallback(
    (tab: SidebarPanelTab) => {
      if (tab === "conflicts" && !showConflictsTab) {
        return
      }

      setSidebarTab(tab)

      if (tab === "current" || tab === "conflicts") {
        setSelectedChangeSet({ kind: "working-tree" })
      }
    },
    [showConflictsTab],
  )

  const handleSelectCommit = useCallback((commit: CommitItem) => {
    setSidebarTab("commits")
    setSelectedChangeSet({ kind: "commit", hash: commit.hash })
  }, [])

  const handleSelectPullRequest = useCallback((pr: PullRequestListItem) => {
    setSidebarTab("pull-request")
    setSelectedChangeSet({ kind: "pull-request", number: pr.number })
  }, [])

  function handlePullRequestFilterChange(filter: PullRequestFilter) {
    if (filter === pullRequestFilter) return
    setPullRequestFilter(filter)
    setSelectedChangeSet({ kind: "working-tree" })
  }

  const handleApprovePullRequest = useCallback(
    (body?: string) => {
      if (selectedPullRequestNumber == null) {
        return Promise.reject(new Error("No pull request selected."))
      }

      return approveSelectedPullRequest(selectedPullRequestNumber, body)
    },
    [approveSelectedPullRequest, selectedPullRequestNumber],
  )

  const handleMergePullRequest = useCallback(
    (method?: MergeMethod) => {
      if (selectedPullRequestNumber == null) {
        return Promise.reject(new Error("No pull request selected."))
      }

      return mergeSelectedPullRequest(selectedPullRequestNumber, method)
    },
    [mergeSelectedPullRequest, selectedPullRequestNumber],
  )

  const suggestCommitDisabledReason = resolveCommitSuggestionDisabledReason({
    comparisonMode,
    stagedFileCount: visibleFiles.filter((file) => file.hasStagedChanges).length,
    hiddenStagedFileCount,
    isCheckingAgents: aiSettingsState.isCheckingAgents,
    hasProvider: Boolean(commitFeatureState?.provider),
    providerValid: commitFeatureState?.providerValid ?? false,
    providerReason: commitProviderStatus?.reason,
  })

  useShortcut("toggleStage", () => {
    if (isWorkingTreeSource && selectedFile) void gitActions.handleToggleStage(selectedFile)
  })
  useShortcut("discardFile", () => {
    if (isWorkingTreeSource && comparisonMode === "head" && selectedFile) {
      void gitActions.handleDiscardFile(selectedFile)
    }
  })
  useShortcut("copyAnnotations", () => {
    if (canCopyAnnotations) void copyAnnotations()
  })
  useShortcut("sendToAgent", () => {
    if (canSendAnnotations) void sendAnnotations()
  })

  const viewMode = diffViewerPreferences.viewMode
  const isCurrentFileExpanded = diffViewerPreferences.diffDetailMode === "fullFile"
  const canPreviewSelectedFile =
    isWorkingTreeSource &&
    !isConflictMode &&
    selectedFile != null &&
    canPreviewFile(selectedFile.path)

  const toggleRenderMode = useCallback(() => {
    if (canPreviewSelectedFile) {
      setRenderMode((current) => (current === "code" ? "preview" : "code"))
    }
  }, [canPreviewSelectedFile])

  useShortcut("toggleViewMode", () => {
    void updateActivePreferences({
      viewMode: viewMode === "split" ? "unified" : "split",
    })
  })
  useShortcut("toggleRenderMode", toggleRenderMode)

  useEffect(() => {
    document.title = repoName ? `DiffX - ${repoName}` : "DiffX"
  }, [repoName])

  const handleLiveRefreshError = useCallback(
    (error: Error, phase: "files" | "branches" | "commits", signal: AbortSignal) => {
      if (signal.aborted) {
        return
      }

      if (phase === "files") {
        setFilesError(error.message)
        return
      }

      setBranchesError(error.message)
    },
    [setBranchesError, setFilesError],
  )

  useRepoEventsRefresh({
    refreshChangedFiles,
    refreshBranches,
    onError: handleLiveRefreshError,
  })

  const handleToggleCurrentFileExpanded = useCallback(() => {
    void updateActivePreferences({
      diffDetailMode: isCurrentFileExpanded ? "stacked" : "fullFile",
    })
  }, [isCurrentFileExpanded, updateActivePreferences])
  useShortcut("toggleExpandFile", handleToggleCurrentFileExpanded)

  const handleViewModeChange = useCallback(
    (nextViewMode: "split" | "unified") => {
      void updateActivePreferences({ viewMode: nextViewMode })
    },
    [updateActivePreferences],
  )

  const headerError =
    filesError && !isFilesLoading
      ? filesError
      : branchesError && !isBranchesLoading
        ? branchesError
        : isWorkingTreeSource && selectedFile && diffError && !isDiffLoading
          ? diffError
          : null
  const isSelectedFileStagePending =
    selectedFile != null && gitActions.stagePendingPaths.includes(selectedFile.path)
  const isSelectedFileDiscardPending =
    selectedFile != null && gitActions.discardPendingPaths.includes(selectedFile.path)
  const isBranchCompareLoading = isFilesLoading && selectedBaseRef !== "HEAD"
  const shouldUseCodeScroller =
    isWorkingTreeSource &&
    !isBranchCompareLoading &&
    !isConflictMode &&
    Boolean(currentDisplayedDiff?.parsedDiff) &&
    (renderMode === "code" || !canPreviewSelectedFile)
  const commitDetail = commitChangeSetState.detail
  const pullRequestDiffFiles =
    !isPullRequestDetailLoading &&
    !pullRequestDetail?.localDiff &&
    pullRequestDetail?.pr.number === selectedPullRequestNumber
      ? pullRequestDetail?.files
      : undefined
  const diffFiles = isPullRequestSurface
    ? pullRequestDiffFiles
    : isWorkingTreeSource
      ? !isFilesLoading && !filesError
        ? filteredVisibleFiles
        : undefined
      : !commitChangeSetState.isLoading && commitDetail?.commit.hash === selectedCommitHash
        ? commitDetail?.files
        : undefined
  const mergeModeSummary =
    mergeState.unresolvedCount === 1
      ? "1 conflicted file remaining"
      : `${mergeState.unresolvedCount} conflicted files remaining`
  const selectedConflictProgressLabel =
    selectedFile && selectedFile.status === "conflicted"
      ? getConflictProgressLabel(selectedFile.path)
      : null

  return (
    <AppShell
      sidebarContent={
        <>
          <SidebarHeader className="relative h-(--header-height) justify-center gap-0 px-0 py-0">
            <div className="flex h-full items-center px-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-sidebar-border/70 bg-[var(--surface-sidebar-accent)] p-1.5 text-sidebar-primary">
                  <FolderTree className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate type-title text-sidebar-foreground">{repoLabel}</p>
                </div>
              </div>
            </div>
          </SidebarHeader>

          <div className="flex min-h-0 flex-1 flex-col">
            <FileTreePanel
              activeTab={activeSidebarTab}
              onActiveTabChange={handleSidebarTabChange}
              files={filteredVisibleFiles}
              totalFileCount={visibleFiles.length}
              searchQuery={fileSearchQuery}
              onSearchQueryChange={setFileSearchQuery}
              tree={tree}
              expandedPaths={expandedPaths}
              hasExpandableFolders={hasExpandableFolders}
              areAllFoldersExpanded={areAllFoldersExpanded}
              onToggleFolder={handleToggleFolder}
              onToggleAllFolders={handleToggleAllFolders}
              selectedFile={selectedFile}
              scopePath={scopePath}
              comparisonMode={comparisonMode}
              isMergeInProgress={mergeState.inProgress}
              onSelectFile={setSelectedFilePath}
              stagePendingPaths={gitActions.stagePendingPaths}
              isBulkStagePending={gitActions.isBulkStagePending}
              onToggleStage={gitActions.handleToggleStage}
              onStageAll={gitActions.handleStageAll}
              onUnstageAll={gitActions.handleUnstageAll}
              currentRef={currentRef}
              commits={commits}
              isCommitsLoading={isCommitsLoading}
              hasMoreCommits={hasMoreCommits}
              commitsError={commitsError}
              selectedCommitHash={selectedCommitHash}
              showConflictsTab={showConflictsTab}
              onSelectCommit={handleSelectCommit}
              onLoadMoreCommits={loadMoreCommits}
              pullRequestPanel={
                <PullRequestListPanel
                  repo={pullRequestRepo}
                  prs={pullRequests}
                  state={pullRequestsIntegrationState}
                  error={pullRequestsError}
                  filter={pullRequestFilter}
                  isLoading={isPullRequestsLoading}
                  selectedNumber={selectedPullRequestNumber}
                  onFilterChange={handlePullRequestFilterChange}
                  onRefresh={() => void refreshPullRequests()}
                  onSelectPullRequest={handleSelectPullRequest}
                />
              }
              gitActionsPanel={
                <GitActionsPanel
                  branchName={currentRef}
                  branches={branches}
                  isBranchesLoading={isBranchesLoading}
                  comparisonMode={comparisonMode}
                  files={visibleFiles}
                  hasUpstream={branchSync.hasUpstream}
                  aheadCount={branchSync.aheadCount}
                  hiddenStagedFileCount={hiddenStagedFileCount}
                  commitMessage={gitActions.commitMessage}
                  isCommitPending={gitActions.isCommitPending}
                  onCommitMessageChange={gitActions.setCommitMessage}
                  isSuggestCommitPending={commitSuggestion.isPending}
                  onSuggestCommitMessage={commitSuggestion.suggest}
                  isCommitMessageProviderValid={commitFeatureState?.providerValid ?? false}
                  isCheckingAIProviders={aiSettingsState.isCheckingAgents}
                  suggestCommitDisabledReason={suggestCommitDisabledReason}
                  onCommit={gitActions.handleCommit}
                  isPushPending={gitActions.isPushPending}
                  onPush={gitActions.handlePush}
                  isFetchPending={gitActions.isFetchPending}
                  onFetch={gitActions.handleFetch}
                  isPullPending={gitActions.isPullPending}
                  onPull={gitActions.handlePull}
                  isCheckoutPending={gitActions.isCheckoutPending}
                  onCheckoutBranch={gitActions.handleCheckoutBranch}
                  isVisible={sidebarTab === "current"}
                />
              }
            />
          </div>
        </>
      }
      header={
        <SiteHeader
          branches={branches}
          currentRef={currentRef}
          selectedBaseRef={selectedBaseRef}
          isBranchesLoading={isBranchesLoading}
          branchesError={branchesError}
          copyState={copyState}
          sendState={sendState}
          canCopyAnnotations={canCopyAnnotations}
          canSendAnnotations={canSendAnnotations}
          onSelectBaseRef={handleSelectBaseRef}
          onCopyAnnotations={copyAnnotations}
          onSendAnnotations={sendAnnotations}
          diffTotals={diffFiles && <DiffTotals files={diffFiles} />}
          settingsControl={
            <>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      aria-label="Settings"
                      onClick={() => setIsAISettingsModalOpen(true)}
                    >
                      {aiSettingsState.isCheckingAgents || diffViewerPreferencesState.isLoading ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Settings2 />
                      )}
                      <span className="sr-only">Settings</span>
                    </Button>
                  }
                />
                <TooltipContent side="bottom" sideOffset={6}>
                  Settings
                </TooltipContent>
              </Tooltip>
              <AISettingsModal
                open={isAISettingsModalOpen}
                onOpenChange={setIsAISettingsModalOpen}
                settingsState={aiSettingsState}
                diffViewerPreferencesState={diffViewerPreferencesState}
              />
            </>
          }
        />
      }
    >
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <DiffViewerStatusBanners
          headerError={headerError}
          isMergeInProgress={mergeState.inProgress}
          isConflictMode={isConflictMode}
          mergeModeSummary={mergeModeSummary}
          showMergeResolvedState={showMergeResolvedState}
          onShowConflicts={showConflicts}
          onShowAllFiles={showAllFiles}
        />

        <div
          ref={fileWindowScrollRef}
          className={
            shouldUseCodeScroller
              ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-[2px]"
              : isWorkingTreeSource
                ? "min-h-0 min-w-0 flex-1 overflow-auto overscroll-none px-[2px]"
                : "min-h-0 min-w-0 flex-1 overflow-hidden overscroll-none"
          }
        >
          {isPullRequestSurface ? (
            <PullRequestDetailPane
              scrollContainerRef={diffScrollRef}
              selectedNumber={selectedPullRequestNumber}
              detail={pullRequestDetail}
              detailMode={diffViewerPreferences.diffDetailMode}
              error={pullRequestDetailError}
              isApprovePending={
                selectedPullRequestNumber != null &&
                approvePendingNumber === selectedPullRequestNumber
              }
              isLoading={isPullRequestDetailLoading}
              isMergePending={
                selectedPullRequestNumber != null &&
                mergePendingNumber === selectedPullRequestNumber
              }
              isRefreshPending={isPullRequestDetailLoading || isPullRequestsLoading}
              loadFileDiff={loadPullRequestFileDiff}
              scopePath={pullRequestDetail?.scopePath ?? scopePath}
              sourceKey={
                selectedPullRequestNumber
                  ? `pull-request:${selectedPullRequestNumber}:${pullRequestDetail?.head.sha ?? "pending"}`
                  : "pull-request"
              }
              viewMode={viewMode}
              onApprove={handleApprovePullRequest}
              onMerge={handleMergePullRequest}
              onRefresh={() => void refreshPullRequestViews()}
            />
          ) : !isWorkingTreeSource ? (
            selectedChangeSet.kind === "commit" ? (
              <CommitDetailPane
                scrollContainerRef={diffScrollRef}
                detail={commitChangeSetState.detail}
                detailMode={diffViewerPreferences.diffDetailMode}
                error={commitChangeSetState.error}
                isLoading={commitChangeSetState.isLoading}
                loadFileDiff={commitChangeSetState.loadFileDiff}
                scopePath={scopePath}
                sourceKey={selectedCommitHash ? `commit:${selectedCommitHash}` : "commit"}
                viewMode={viewMode}
                onToggleExpandAll={handleToggleCurrentFileExpanded}
                onViewModeChange={handleViewModeChange}
              />
            ) : null
          ) : (
            <WorkingTreeSurface
              scrollContainerRef={diffScrollRef}
              isBranchCompareLoading={isBranchCompareLoading}
              selectedBaseRef={selectedBaseRef}
              selectedFile={selectedFile}
              currentDiff={currentDisplayedDiff}
              comparisonMode={comparisonMode}
              isMergeInProgress={mergeState.inProgress}
              scopePath={scopePath}
              canPreview={canPreviewSelectedFile}
              renderMode={canPreviewSelectedFile ? renderMode : "code"}
              viewMode={viewMode}
              isExpanded={isCurrentFileExpanded}
              isDiffLoading={isDiffLoading}
              conflictProgressLabel={selectedConflictProgressLabel}
              isStagePending={isSelectedFileStagePending}
              isDiscardPending={isSelectedFileDiscardPending}
              canGoPrev={prevFile != null}
              canGoNext={nextFile != null}
              fileIndex={indexOfSelected}
              totalFiles={totalNavigable}
              onToggleExpandAll={handleToggleCurrentFileExpanded}
              onToggleStage={gitActions.handleToggleStage}
              onDiscardFile={gitActions.handleDiscardFile}
              onToggleRenderMode={toggleRenderMode}
              onViewModeChange={handleViewModeChange}
              onGoPrev={goPrevFile}
              onGoNext={goNextFile}
              isConflictMode={isConflictMode}
              selectedConflictPath={selectedConflictPath}
              conflictFile={conflictFile}
              conflictFileError={conflictFileError}
              isConflictFileLoading={isConflictFileLoading}
              isResolvePending={isResolvePending}
              onResolveConflict={resolveSelectedConflict}
              clearDraftToken={clearDraftToken}
              savedAnnotations={visibleSavedAnnotations}
              onSaveAnnotation={saveAnnotation}
              onDeleteAnnotation={deleteAnnotation}
              hunkActionPendingKey={gitActions.hunkActionPendingKey}
              onAcceptHunk={gitActions.handleAcceptHunk}
              onRejectHunk={gitActions.handleRejectHunk}
            />
          )}
        </div>
      </section>
    </AppShell>
  )
}
