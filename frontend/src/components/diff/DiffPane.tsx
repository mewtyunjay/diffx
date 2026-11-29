import { useState, type Ref } from "react"

import {
  createDiffAnnotationIdentityKey,
  type DraftDiffAnnotation,
  type SavedDiffAnnotation,
} from "@/diff-viewer/annotations"
import { DiffPlaceholder } from "@/components/diff/DiffPlaceholder"
import DiffPaneRenderer from "@/components/diff/DiffPaneRenderer"
import { RenderedFilePane, canPreviewFile } from "@/components/diff/RenderedFilePane"
import type { PreparedFileDiffResult } from "@/diffs/create"
import type { HunkActionInput } from "@/git/types"

type DiffPaneProps = {
  diff: PreparedFileDiffResult | null
  hasSelectedFile: boolean
  renderMode: "code" | "preview"
  viewMode: "split" | "unified"
  expandAll: boolean
  scrollContainerRef: Ref<HTMLDivElement>
  savedAnnotations: SavedDiffAnnotation[]
  clearDraftToken: number
  onSaveAnnotation: (
    target: Pick<SavedDiffAnnotation, "side" | "lineNumber">,
    comment: string,
  ) => void
  onDeleteAnnotation: (target: Pick<SavedDiffAnnotation, "side" | "lineNumber">) => void
  enableHunkActions: boolean
  hunkActionPendingKey: string | null
  onAcceptHunk: (input: HunkActionInput) => void
  onRejectHunk: (input: HunkActionInput) => void
}

type RenderablePreparedDiff = PreparedFileDiffResult & {
  parsedDiff: NonNullable<PreparedFileDiffResult["parsedDiff"]>
}

export function DiffPane({
  diff,
  hasSelectedFile,
  renderMode,
  viewMode,
  expandAll,
  scrollContainerRef,
  savedAnnotations,
  clearDraftToken,
  onSaveAnnotation,
  onDeleteAnnotation,
  enableHunkActions,
  hunkActionPendingKey,
  onAcceptHunk,
  onRejectHunk,
}: DiffPaneProps) {
  const [draftsByDiff, setDraftsByDiff] = useState<Record<string, DraftDiffAnnotation | undefined>>(
    {},
  )

  if (!diff) {
    if (hasSelectedFile) {
      return <div className="h-full min-h-0" />
    }

    return <DiffPlaceholder>Select a file to view its diff.</DiffPlaceholder>
  }

  if (renderMode === "preview" && canPreviewFile(diff.path)) {
    return <RenderedFilePane diff={diff} />
  }

  if (diff.binary) {
    return (
      <DiffPlaceholder>
        Binary files are not rendered in the inline diff viewer yet.
      </DiffPlaceholder>
    )
  }

  if (diff.tooLarge) {
    return (
      <DiffPlaceholder>
        This file is too large for the fast inline diff path right now.
      </DiffPlaceholder>
    )
  }

  if (diff.isPureRename) {
    return <DiffPlaceholder>File renamed without textual changes.</DiffPlaceholder>
  }

  if (!diff.parsedDiff) {
    return <DiffPlaceholder>No text diff is available for this file.</DiffPlaceholder>
  }

  const renderableDiff = diff as RenderablePreparedDiff
  const diffIdentityKey = createDiffAnnotationIdentityKey(renderableDiff)

  return (
    <DiffPaneRenderer
      key={`${clearDraftToken}:${diffIdentityKey}`}
      diff={renderableDiff}
      initialDraft={draftsByDiff[diffIdentityKey] ?? null}
      onDraftChange={(nextDraft) => {
        setDraftsByDiff((current) => {
          if (nextDraft == null) {
            if (!(diffIdentityKey in current)) {
              return current
            }

            const nextDrafts = { ...current }
            delete nextDrafts[diffIdentityKey]
            return nextDrafts
          }

          return {
            ...current,
            [diffIdentityKey]: nextDraft,
          }
        })
      }}
      viewMode={viewMode}
      expandAll={expandAll}
      scrollContainerRef={scrollContainerRef}
      savedAnnotations={savedAnnotations}
      onSaveAnnotation={onSaveAnnotation}
      onDeleteAnnotation={onDeleteAnnotation}
      enableHunkActions={enableHunkActions}
      hunkActionPendingKey={hunkActionPendingKey}
      onAcceptHunk={onAcceptHunk}
      onRejectHunk={onRejectHunk}
    />
  )
}
