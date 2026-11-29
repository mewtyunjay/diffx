import { useEffect, useMemo, useRef } from "react"
import { AlertCircle, ChevronDown, ChevronRight, LoaderCircle } from "lucide-react"

import { DiffFileHeaderBody, getDiffFileChangeCounts } from "@/components/diff/DiffFileHeader"
import type { ChangedFileItem } from "@/git/types"
import type { StackedDiffState } from "@/app/diff-viewer/change-set/useStackedChangeSetDiffs"

type StackedDiffFileHeaderProps = {
  file: ChangedFileItem
  state: StackedDiffState | undefined
  collapsed: boolean
  viewed: boolean
  scopePath: string
  onToggle: () => void
  onViewedChange: (viewed: boolean) => void
  onVisible: (file: ChangedFileItem) => void
}

export function StackedDiffFileHeader({
  file,
  state,
  collapsed,
  viewed,
  scopePath,
  onToggle,
  onViewedChange,
  onVisible,
}: StackedDiffFileHeaderProps) {
  const headerRef = useRef<HTMLDivElement>(null)
  const diff = state?.status === "loaded" ? state.diff : null
  const counts = useMemo(() => getDiffFileChangeCounts(diff), [diff])

  useEffect(() => {
    const header = headerRef.current
    if (!header || state || collapsed) {
      return
    }

    // CodeView also mounts headers just outside the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        observer.disconnect()
        onVisible(file)
      }
    })
    observer.observe(header)
    return () => observer.disconnect()
  }, [collapsed, file, onVisible, state])

  return (
    <div
      ref={headerRef}
      className="border-y border-border/60 bg-background px-4 py-2"
      aria-label={file.displayPath || file.path}
    >
      <DiffFileHeaderBody
        file={file}
        counts={counts}
        scopePath={scopePath}
        leadingControl={
          <button
            type="button"
            className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label={collapsed ? "Expand file" : "Collapse file"}
            aria-expanded={!collapsed}
            onClick={onToggle}
          >
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>
        }
        trailingControls={
          <label className="ml-1 inline-flex items-center gap-1.5 type-meta font-medium text-muted-foreground transition-colors hover:text-foreground">
            <input
              type="checkbox"
              className="size-3.5 rounded border-border/70 accent-primary"
              checked={viewed}
              onChange={(event) => onViewedChange(event.currentTarget.checked)}
            />
            <span>Viewed</span>
          </label>
        }
      />
    </div>
  )
}

export function StackedDiffFileStatus({ state }: { state: StackedDiffState | undefined }) {
  if (!state) {
    return (
      <div
        role="status"
        className="flex h-32 items-center justify-center gap-2 bg-background type-meta text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" />
        <span>Loading diff</span>
      </div>
    )
  }

  if (state.status === "error") {
    return (
      <div
        role="status"
        className="flex min-h-24 items-center justify-center gap-2 bg-background px-4 text-center type-meta text-muted-foreground"
      >
        <AlertCircle className="size-4 shrink-0" />
        <span>{state.error}</span>
      </div>
    )
  }

  const { diff } = state
  const message = diff.binary
    ? "Binary files are not rendered in the inline diff viewer yet."
    : diff.tooLarge
      ? "This file is too large for the fast inline diff path right now."
      : diff.isPureRename
        ? "This file was renamed without content changes."
        : "No text diff is available for this file."

  return (
    <div className="flex min-h-24 items-center justify-center bg-background px-4 text-center type-meta text-muted-foreground">
      {message}
    </div>
  )
}
