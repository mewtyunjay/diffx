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

function statusLabel(pr: PullRequestListItemType) {
  if (pr.state === "MERGED") return "Merged"
  if (pr.state === "CLOSED") return "Closed"
  if (pr.isDraft) {
    return "Draft"
  }
  if (pr.reviewDecision === "APPROVED") {
    return "Approved"
  }
  if (pr.reviewDecision === "CHANGES_REQUESTED") {
    return "Changes"
  }
  if (pr.reviewDecision === "REVIEW_REQUIRED") {
    return "Review"
  }
  if (pr.checkConclusion === "success") {
    return "Checks"
  }
  if (pr.checkConclusion === "failure") {
    return "Failing"
  }
  if (pr.checkConclusion === "pending") {
    return "Pending"
  }

  return "Open"
}

const statusTones: Record<string, StatusTone> = {
  Merged: "merged",
  Closed: "danger",
  Approved: "success",
  Checks: "success",
  Changes: "danger",
  Failing: "danger",
  Review: "warning",
  Pending: "warning",
}

function statusTone(pr: PullRequestListItemType): StatusTone {
  return statusTones[statusLabel(pr)] ?? "neutral"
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

      <span className="mt-2 flex min-w-0 flex-wrap items-center gap-1">
        <StatusPill tone={statusTone(pr)} size="sm">
          {statusLabel(pr)}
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
