import { AlertCircle, GitBranch, GitCommitHorizontal, LoaderCircle } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import type { CommitItem } from "@/git/types"
import { SidebarPanelStickyHeader } from "@/components/sidebar/SidebarPanelStickyHeader"
import { cn } from "@/lib/utils"

type CommitsPanelProps = {
  currentRef: string
  commits: CommitItem[]
  isLoading: boolean
  hasMore: boolean
  error: string | null
  selectedCommitHash: string | null
  onSelectCommit: (commit: CommitItem) => void
  onLoadMore: () => void
}

const compactDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
})

function formatCommitDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ""
  }

  return compactDateFormatter.format(date)
}

export function CommitsPanel({
  currentRef,
  commits,
  isLoading,
  hasMore,
  error,
  selectedCommitHash,
  onSelectCommit,
  onLoadMore,
}: CommitsPanelProps) {
  const refLabel = currentRef || "HEAD"
  const loadMoreSentinelRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    const sentinel = loadMoreSentinelRef.current
    if (!sentinel || !hasMore || error) {
      return
    }

    const scrollRoot = sentinel.closest('[data-sidebar="content"]')
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          onLoadMore()
        }
      },
      {
        root: scrollRoot instanceof Element ? scrollRoot : null,
        rootMargin: "160px 0px",
      },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [error, hasMore, onLoadMore])

  return (
    <div className="flex min-h-0 flex-col">
      <SidebarPanelStickyHeader>
        <div className="flex items-center gap-2 px-1 text-muted-foreground">
          <GitBranch className="size-3.5 shrink-0 text-foreground-faint" />
          <p className="min-w-0 truncate type-meta font-medium">Commits on {refLabel}</p>
        </div>
      </SidebarPanelStickyHeader>

      {isLoading && commits.length === 0 ? (
        <div className="flex min-h-32 items-center justify-center gap-2 px-4 py-8 text-foreground-faint">
          <LoaderCircle className="size-4 animate-spin" />
          <p className="type-meta">Loading commits</p>
        </div>
      ) : null}

      {error && commits.length === 0 ? (
        <div className="flex min-h-32 items-center justify-center gap-2 px-4 py-8 text-foreground-faint">
          <AlertCircle className="size-4" />
          <p className="type-meta">{error}</p>
        </div>
      ) : null}

      {!isLoading && !error && commits.length === 0 ? (
        <div className="flex min-h-32 items-center justify-center px-4 py-8">
          <p className="text-center type-meta text-foreground-faint">No commits found</p>
        </div>
      ) : null}

      {commits.length > 0 ? (
        <>
          <ol className="space-y-0.5">
            {commits.map((commit) => {
              const formattedDate = formatCommitDate(commit.authorDate)
              const isActive = selectedCommitHash === commit.hash

              return (
                <li key={commit.hash}>
                  <Button
                    variant="row"
                    size="row"
                    aria-current={isActive ? "true" : undefined}
                    aria-label={`${commit.subject || "No subject"}, ${commit.shortHash}${formattedDate ? `, ${formattedDate}` : ""}`}
                    className="h-11 items-start"
                    data-active={isActive}
                    onClick={() => onSelectCommit(commit)}
                  >
                    <GitCommitHorizontal
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0 text-foreground-faint",
                        isActive && "text-sidebar-primary",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate type-meta font-medium text-foreground-secondary",
                          isActive && "text-sidebar-foreground",
                        )}
                      >
                        {commit.subject || "(no subject)"}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 flex min-w-0 items-center type-mono-meta text-foreground-faint",
                          isActive && "text-muted-foreground",
                        )}
                      >
                        <span className="shrink-0 text-2xs leading-none text-sidebar-primary-muted">
                          {commit.shortHash}
                        </span>
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 pt-0.5 type-mono-meta text-foreground-faint",
                        isActive && "text-muted-foreground",
                      )}
                    >
                      {formattedDate}
                    </span>
                  </Button>
                </li>
              )
            })}
          </ol>
          {hasMore || isLoading || error ? (
            <div
              ref={loadMoreSentinelRef}
              className="mt-2 flex min-h-10 items-center justify-center gap-2 border-t border-sidebar-border/50 pt-2 text-foreground-faint"
            >
              {isLoading ? (
                <>
                  <LoaderCircle className="size-3.5 animate-spin" />
                  <p className="type-meta">Loading more commits</p>
                </>
              ) : error ? (
                <>
                  <AlertCircle className="size-3.5" />
                  <p className="type-meta">{error}</p>
                </>
              ) : (
                <p className="type-meta">{commits.length} commits loaded</p>
              )}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
