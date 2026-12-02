import { CodeView, type CodeViewProps } from "@pierre/diffs/react"
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type Ref,
} from "react"

import {
  useAnnotationDraftState,
  type DraftDiffAnnotation,
  type DraftTarget,
  type RenderedAnnotationMetadata,
  type SavedDiffAnnotation,
} from "@/diff-viewer/annotations"
import { DiffCommentDraft } from "@/components/diff/DiffCommentDraft"
import { DiffSavedComment } from "@/components/diff/DiffSavedComment"
import {
  syncHunkActionOverlays,
  type RenderablePreparedDiff,
} from "@/components/diff/hunk-action-overlays"
import type { HunkActionInput } from "@/git/types"
import { diffHighlighterOptions } from "@/components/diff/highlighter-options"
import "@/components/diff/diff-pane-theme.css"

const DIFF_EXPANSION_LINE_COUNT = 20
const FAST_INLINE_DIFF_MAX_LINE_LENGTH = 300
const LARGE_DIFF_INLINE_DIFF_MAX_LINE_LENGTH = 120

type DiffCodeViewProps = CodeViewProps<RenderedAnnotationMetadata, undefined>
type GetHoveredLine = Parameters<NonNullable<DiffCodeViewProps["renderGutterUtility"]>>[0]

type DiffPaneRendererProps = {
  diff: RenderablePreparedDiff
  initialDraft: DraftDiffAnnotation | null
  onDraftChange: (draft: DraftDiffAnnotation | null) => void
  viewMode: "split" | "unified"
  expandAll: boolean
  savedAnnotations: SavedDiffAnnotation[]
  onSaveAnnotation: (
    target: Pick<SavedDiffAnnotation, "side" | "lineNumber">,
    comment: string,
  ) => void
  onDeleteAnnotation: (target: Pick<SavedDiffAnnotation, "side" | "lineNumber">) => void
  scrollContainerRef: Ref<HTMLDivElement>
  enableHunkActions: boolean
  hunkActionPendingKey: string | null
  onAcceptHunk: (input: HunkActionInput) => void
  onRejectHunk: (input: HunkActionInput) => void
}

function GutterPlusIcon() {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16">
      <path
        fill="currentColor"
        d="M8 3a.75.75 0 0 1 .75.75v3.5h3.5a.75.75 0 0 1 0 1.5h-3.5v3.5a.75.75 0 0 1-1.5 0v-3.5h-3.5a.75.75 0 0 1 0-1.5h3.5v-3.5A.75.75 0 0 1 8 3"
      />
    </svg>
  )
}

function DiffPaneRenderer({
  diff,
  initialDraft,
  onDraftChange,
  viewMode,
  expandAll,
  savedAnnotations,
  onSaveAnnotation,
  onDeleteAnnotation,
  scrollContainerRef,
  enableHunkActions,
  hunkActionPendingKey,
  onAcceptHunk,
  onRejectHunk,
}: DiffPaneRendererProps) {
  const lastHoveredTargetRef = useRef<DraftTarget | null>(null)
  const focusRequested = useRef(false)

  const {
    draftTarget,
    draftText,
    lineAnnotations,
    canSaveDraft,
    isEditingExisting,
    focusKey,
    openDraft,
    closeDraft,
    changeDraft,
    saveDraft,
    deleteDraft,
  } = useAnnotationDraftState({
    diff,
    savedAnnotations,
    onSaveAnnotation,
    onDeleteAnnotation,
    initialDraft,
    onDraftChange,
  })

  const requestDraft = useCallback(
    (target: DraftTarget) => {
      focusRequested.current =
        draftTarget?.lineNumber !== target.lineNumber || draftTarget.side !== target.side
      openDraft(target)
    },
    [draftTarget, openDraft],
  )

  const consumeFocusRequest = useCallback(() => {
    // Scrolling can remount an existing draft without opening it again.
    const requested = focusRequested.current
    focusRequested.current = false
    return requested
  }, [])

  const handleUtilityOpenDraft = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>, getHoveredLine: GetHoveredLine) => {
      event.preventDefault()
      event.stopPropagation()

      const hovered = getHoveredLine()
      const side = hovered && "side" in hovered ? hovered.side : undefined
      const hoveredLine: DraftTarget | null =
        hovered && (side === "additions" || side === "deletions")
          ? { lineNumber: hovered.lineNumber, side }
          : lastHoveredTargetRef.current
      if (!hoveredLine) {
        return
      }

      requestDraft(hoveredLine)
    },
    [requestDraft],
  )

  const [item, setItem] = useState(() => ({
    id: diff.path,
    type: "diff" as const,
    fileDiff: diff.parsedDiff,
    annotations: lineAnnotations,
    version: 0,
  }))
  if (item.fileDiff !== diff.parsedDiff || item.annotations !== lineAnnotations) {
    setItem({
      ...item,
      fileDiff: diff.parsedDiff,
      annotations: lineAnnotations,
      version: item.version + 1,
    })
  }
  const items = useMemo(() => [item], [item])

  const options = useMemo<NonNullable<DiffCodeViewProps["options"]>>(
    () => ({
      ...diffHighlighterOptions,
      diffStyle: viewMode,
      diffIndicators: "bars" as const,
      enableGutterUtility: true,
      disableFileHeader: true,
      overflow: "wrap" as const,
      hunkSeparators: "line-info" as const,
      layout: { paddingTop: 0, paddingBottom: 0, gap: 0 },
      itemMetrics: { lineHeight: 21 },
      onPostRender: (node, _instance, phase) => {
        syncHunkActionOverlays({
          node,
          diff,
          viewMode,
          enableHunkActions: enableHunkActions && phase !== "unmount",
          hunkActionPendingKey,
          onAcceptHunk,
          onRejectHunk,
        })
      },
      expandUnchanged: expandAll,
      expansionLineCount: DIFF_EXPANSION_LINE_COUNT,
      maxLineDiffLength: diff.isLargeDiff
        ? LARGE_DIFF_INLINE_DIFF_MAX_LINE_LENGTH
        : FAST_INLINE_DIFF_MAX_LINE_LENGTH,
      onLineNumberClick: (line) => {
        if (line.type !== "diff-line") {
          return
        }

        line.event.preventDefault()
        line.event.stopPropagation()
        requestDraft({
          lineNumber: line.lineNumber,
          side: line.annotationSide,
        })
      },
      onLineEnter: (line) => {
        if (line.type !== "diff-line") {
          return
        }

        lastHoveredTargetRef.current = {
          lineNumber: line.lineNumber,
          side: line.annotationSide,
        }
      },
    }),
    [
      diff,
      enableHunkActions,
      expandAll,
      requestDraft,
      hunkActionPendingKey,
      onAcceptHunk,
      onRejectHunk,
      viewMode,
    ],
  )

  return (
    <CodeView<RenderedAnnotationMetadata>
      containerRef={scrollContainerRef}
      items={items}
      options={options}
      renderAnnotation={(...[annotation]) => {
        if (!("side" in annotation)) {
          return null
        }
        if (annotation.metadata.kind === "saved") {
          return (
            <DiffSavedComment
              comment={annotation.metadata.comment}
              onOpen={() => requestDraft(annotation)}
            />
          )
        }

        return (
          <DiffCommentDraft
            focusKey={focusKey}
            consumeFocusRequest={consumeFocusRequest}
            value={draftText}
            canSave={canSaveDraft}
            isEditingExisting={isEditingExisting}
            onChange={changeDraft}
            onDelete={isEditingExisting ? deleteDraft : undefined}
            onSave={saveDraft}
            onEscape={closeDraft}
          />
        )
      }}
      renderGutterUtility={(getHoveredLine) => (
        <button
          type="button"
          className="diff-gutter-comment-button"
          aria-label="Comment on line"
          title="Comment on line"
          onClick={(event) => handleUtilityOpenDraft(event, getHoveredLine)}
        >
          <GutterPlusIcon />
        </button>
      )}
      className="diff-pane-theme min-h-0 min-w-0 flex-1 overflow-auto overscroll-none"
    />
  )
}

export default DiffPaneRenderer
