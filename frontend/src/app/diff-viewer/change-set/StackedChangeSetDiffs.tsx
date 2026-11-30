import { useCallback, useMemo, useState, type ReactNode, type Ref } from "react"
import { parseDiffFromFile, type CodeViewItem, type DiffLineAnnotation } from "@pierre/diffs"
import { CodeView } from "@pierre/diffs/react"

import type { ChangedFileItem } from "@/git/types"
import type { ChangeSetFileDiffLoader } from "@/app/diff-viewer/change-set/types"
import { useStackedChangeSetDiffs } from "@/app/diff-viewer/change-set/useStackedChangeSetDiffs"
import {
  StackedDiffFileHeader,
  StackedDiffFileStatus,
} from "@/app/diff-viewer/change-set/StackedDiffFileSection"
import { Button } from "@/components/ui/button"
import "@/components/diff/diff-pane-theme.css"

type StackedChangeSetDiffsProps = {
  expandAll: boolean
  files: ChangedFileItem[]
  header: ReactNode
  loadFileDiff: ChangeSetFileDiffLoader
  scopePath: string
  scrollContainerRef?: Ref<HTMLDivElement>
  sourceKey: string
  viewMode: "split" | "unified"
}

type FileReviewState = { viewed: boolean; collapsed: boolean }

const EMPTY_DIFF = parseDiffFromFile(null, { name: "", contents: "", lang: "text" })
const FILE_STATUS_ANNOTATION: DiffLineAnnotation[] = [{ lineNumber: 0, side: "additions" }]
const INITIAL_REVIEW_STATE: FileReviewState = { viewed: false, collapsed: false }

export function StackedChangeSetDiffs({ sourceKey, ...props }: StackedChangeSetDiffsProps) {
  return <StackedDiffViewer key={sourceKey} {...props} />
}

function StackedDiffViewer({
  expandAll,
  files,
  header,
  loadFileDiff,
  scopePath,
  scrollContainerRef,
  viewMode,
}: Omit<StackedChangeSetDiffsProps, "sourceKey">) {
  const [reviewedFiles, setReviewedFiles] = useState(new Map<string, FileReviewState>())
  const { diffStates, ensureDiff } = useStackedChangeSetDiffs(loadFileDiff)
  const filesByPath = useMemo(() => new Map(files.map((file) => [file.path, file])), [files])

  const updateReviewState = useCallback((path: string, updates: Partial<FileReviewState>) => {
    setReviewedFiles((current) =>
      new Map(current).set(path, {
        ...(current.get(path) ?? INITIAL_REVIEW_STATE),
        ...updates,
      }),
    )
  }, [])

  const collapseAllFiles = useCallback(() => {
    setReviewedFiles((current) => {
      const next = new Map(current)
      for (const { path } of files) {
        const state = current.get(path) ?? INITIAL_REVIEW_STATE
        if (!state.collapsed) {
          next.set(path, { ...state, collapsed: true })
        }
      }
      return next
    })
  }, [files])

  const items = useMemo<CodeViewItem<undefined>[]>(
    () =>
      files.map((file) => {
        const state = diffStates.get(file.path)
        const diff = state?.status === "loaded" ? state.diff.parsedDiff : null
        const collapsed = reviewedFiles.get(file.path)?.collapsed ?? false

        return {
          id: file.path,
          type: "diff",
          fileDiff: diff ?? EMPTY_DIFF,
          annotations: diff ? undefined : FILE_STATUS_ANNOTATION,
          collapsed,
          version: (diff ? 2 : 0) + Number(collapsed),
        }
      }),
    [files, diffStates, reviewedFiles],
  )

  const canCollapseFiles = items.some((item) => !item.collapsed)

  const options = useMemo(
    () => ({
      stickyHeaders: true,
      diffStyle: viewMode,
      diffIndicators: "bars" as const,
      overflow: "wrap" as const,
      hunkSeparators: "line-info" as const,
      expandUnchanged: expandAll,
      expansionLineCount: 20,
      maxLineDiffLength: 300,
      layout: { paddingTop: 0, paddingBottom: 0, gap: 0 },
      // The file header is a 20px control, 16px padding, and two borders.
      itemMetrics: { lineHeight: 21, diffHeaderHeight: 38 },
    }),
    [expandAll, viewMode],
  )

  const renderReviewHeader = useCallback(
    () => (
      <>
        {header}
        {files.length === 0 ? (
          <div className="flex min-h-64 items-center justify-center px-6 text-center type-meta text-muted-foreground">
            No changed files.
          </div>
        ) : (
          <div className="flex justify-end border-b border-border/60 px-4 py-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!canCollapseFiles}
              onClick={collapseAllFiles}
            >
              Collapse all files
            </Button>
          </div>
        )}
      </>
    ),
    [canCollapseFiles, collapseAllFiles, files.length, header],
  )

  const renderFileHeader = useCallback(
    (item: CodeViewItem<undefined>) => {
      const file = filesByPath.get(item.id)
      if (!file) {
        return null
      }

      const { collapsed, viewed } = reviewedFiles.get(item.id) ?? INITIAL_REVIEW_STATE
      return (
        <StackedDiffFileHeader
          file={file}
          state={diffStates.get(item.id)}
          collapsed={collapsed}
          viewed={viewed}
          scopePath={scopePath}
          onToggle={() => updateReviewState(item.id, { collapsed: !collapsed })}
          onViewedChange={(viewed) => updateReviewState(item.id, { viewed, collapsed: viewed })}
          onVisible={ensureDiff}
        />
      )
    },
    [diffStates, ensureDiff, filesByPath, reviewedFiles, scopePath, updateReviewState],
  )

  return (
    <CodeView
      containerRef={scrollContainerRef}
      className="diff-pane-theme no-scrollbar h-full min-h-0 min-w-0 overflow-auto overscroll-none bg-background"
      items={items}
      options={options}
      renderCodeViewHeader={renderReviewHeader}
      renderCustomHeader={renderFileHeader}
      renderAnnotation={(_annotation, _file, item) => (
        <StackedDiffFileStatus state={diffStates.get(item.id)} />
      )}
    />
  )
}
