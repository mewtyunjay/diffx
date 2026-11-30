import { GitMerge, GitPullRequest, GitPullRequestClosed } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { PullRequestListItem as PullRequestListItemType } from "@/git/types"
import { StatusPill, type StatusTone } from "@/components/ui/status-pill"
import { cn } from "@/lib/utils"

type PullRequestListItemProps = {
  pr: PullRequestListItemType
  isActive: boolean
  onSelectPullRequest: (pr: PullRequestListItemType) => void
}

const compactDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
})

function formatUpdatedDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ""
  }

  return compactDateFormatter.format(date)
}

function pullRequestStatus(pr: PullRequestListItemType): { label: string; tone: StatusTone } {
  if (pr.state === "MERGED") return { label: "Merged", tone: "merged" }
  if (pr.state === "CLOSED") return { label: "Closed", tone: "danger" }
  if (pr.isDraft) return { label: "Draft", tone: "neutral" }
  if (pr.reviewDecision === "APPROVED") return { label: "Approved", tone: "success" }
  if (pr.reviewDecision === "CHANGES_REQUESTED") return { label: "Changes", tone: "danger" }
  if (pr.reviewDecision === "REVIEW_REQUIRED") return { label: "Review", tone: "warning" }
  if (pr.checkConclusion === "success") return { label: "Checks", tone: "success" }
  if (pr.checkConclusion === "failure") return { label: "Failing", tone: "danger" }
  if (pr.checkConclusion === "pending") return { label: "Pending", tone: "warning" }
  return { label: "Open", tone: "neutral" }
}

export function PullRequestListItem({
  pr,
  isActive,
  onSelectPullRequest,
}: PullRequestListItemProps) {
  const formattedDate = formatUpdatedDate(pr.updatedAt)
  const fileCountLabel =
    pr.changedFilesCount == null
      ? null
      : `${pr.changedFilesCount} ${pr.changedFilesCount === 1 ? "file" : "files"}`
  const branchLabel = `${pr.headRefName} -> ${pr.baseRefName}`
  const status = pullRequestStatus(pr)
  const StatusIcon =
    pr.state === "MERGED" ? GitMerge : pr.state === "CLOSED" ? GitPullRequestClosed : GitPullRequest

  return (
    <Button
      variant="row"
      size="row"
      aria-current={isActive ? "true" : undefined}
      className="flex-col items-stretch"
      onClick={() => onSelectPullRequest(pr)}
    >
      <span className="flex min-w-0 items-start gap-2">
        <StatusIcon
          className={cn(
            "mt-0.5 size-3.5 shrink-0 text-sidebar-primary/70",
            isActive && "text-sidebar-primary",
          )}
        />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate type-meta font-medium text-sidebar-foreground/88",
              isActive && "text-sidebar-foreground",
            )}
            title={pr.title}
          >
            {pr.title}
          </span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5 type-mono-meta text-sidebar-foreground/45">
            <span className="shrink-0 text-sidebar-primary/70">#{pr.number}</span>
            <span className="truncate" title={branchLabel}>
              {branchLabel}
            </span>
          </span>
        </span>
        {formattedDate ? (
          <span className="shrink-0 pt-0.5 type-mono-meta text-sidebar-foreground/38">
            {formattedDate}
          </span>
        ) : null}
      </span>

      <span className="flex min-w-0 flex-wrap items-center gap-1">
        <StatusPill tone={status.tone} size="sm">
          {status.label}
        </StatusPill>
        {fileCountLabel ? (
          <StatusPill size="sm" emphasis="meta">
            {fileCountLabel}
          </StatusPill>
        ) : null}
        {pr.labels.slice(0, 2).map((label) => (
          <StatusPill key={label} size="sm" emphasis="meta" className="max-w-24" title={label}>
            {label}
          </StatusPill>
        ))}
      </span>
    </Button>
  )
}
