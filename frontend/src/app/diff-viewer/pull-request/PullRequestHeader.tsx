import { Copy, GitPullRequest } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PullRequestActions } from "@/app/diff-viewer/pull-request/PullRequestActions"
import { toast } from "@/components/ui/sonner"
import { StatusPill, type StatusTone } from "@/components/ui/status-pill"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { MergeMethod, PullRequestDetailResult } from "@/git/types"
import { cn } from "@/lib/utils"

type PullRequestHeaderProps = {
  detail: PullRequestDetailResult
  isApprovePending: boolean
  isMergePending: boolean
  isRefreshPending: boolean
  onApprove: (body?: string) => Promise<void>
  onMerge: (method?: MergeMethod) => Promise<void>
  onRefresh: () => void
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ""
  }

  return dateFormatter.format(date)
}

function stateLabel(detail: PullRequestDetailResult) {
  if (detail.pr.isDraft) {
    return "Draft"
  }
  if (detail.pr.state === "MERGED") {
    return "Merged"
  }
  if (detail.pr.state === "CLOSED") {
    return "Closed"
  }

  return "Open"
}

function stateTone(detail: PullRequestDetailResult): StatusTone {
  if (detail.pr.isDraft) return "neutral"
  if (detail.pr.state === "MERGED") return "merged"
  if (detail.pr.state === "CLOSED") return "danger"
  return "success"
}

async function copyBranchName(branchName: string) {
  try {
    await navigator.clipboard.writeText(branchName)
    toast.success(`Copied ${branchName}.`)
  } catch {
    toast.error("Couldn’t copy branch name.")
  }
}

function BranchBadge({
  children,
  branchName,
  className,
  copyLabel,
}: {
  children: string
  branchName?: string
  className?: string
  copyLabel?: string
}) {
  const badgeClassName =
    "inline-flex h-6 max-w-full items-center gap-1.5 rounded-sm border border-border/70 bg-muted/35 px-2 align-baseline type-mono-meta font-medium text-foreground/86"

  if (!branchName) {
    return (
      <span className={cn(badgeClassName, className)} title={children}>
        <span className="min-w-0 truncate">{children}</span>
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="chip"
            size="chip"
            className={cn("max-w-full align-baseline", className)}
            aria-label={copyLabel ?? `Copy branch name ${branchName}`}
            onClick={() => void copyBranchName(branchName)}
          >
            <span className="min-w-0 truncate">{children}</span>
            <Copy className="size-3 shrink-0" />
          </Button>
        }
      />
      <TooltipContent side="bottom" sideOffset={6}>
        {copyLabel ?? "Copy branch name"}
      </TooltipContent>
    </Tooltip>
  )
}

export function PullRequestHeader({
  detail,
  isApprovePending,
  isMergePending,
  isRefreshPending,
  onApprove,
  onMerge,
  onRefresh,
}: PullRequestHeaderProps) {
  const updatedDate = formatDate(detail.pr.updatedAt)
  const createdDate = formatDate(detail.pr.createdAt)
  const commitCount = detail.pr.commitsCount ?? detail.commits.length
  const changedFilesCount = detail.pr.changedFilesCount ?? detail.files.length
  const metaParts = [
    `${changedFilesCount} ${changedFilesCount === 1 ? "file" : "files"}`,
    updatedDate ? `updated ${updatedDate}` : createdDate ? `opened ${createdDate}` : "",
  ].filter(Boolean)
  const authorLabel = detail.pr.author || "Someone"
  const commitsLabel = `${commitCount} ${commitCount === 1 ? "commit" : "commits"}`

  return (
    <header className="border-b border-border/70 bg-background px-5 py-4">
      <div className="flex min-w-0 items-start gap-3">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary-soft text-primary">
          <GitPullRequest className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <h1 className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 type-title text-foreground">
              <span className="min-w-0 text-balance">{detail.pr.title}</span>
              <span className="shrink-0 type-mono-meta text-muted-foreground">
                #{detail.pr.number}
              </span>
              <StatusPill tone={stateTone(detail)}>{stateLabel(detail)}</StatusPill>
            </h1>

            <PullRequestActions
              detail={detail}
              isApprovePending={isApprovePending}
              isMergePending={isMergePending}
              isRefreshPending={isRefreshPending}
              onApprove={onApprove}
              onMerge={onMerge}
              onRefresh={onRefresh}
            />
          </div>

          <div className="mt-2 flex min-w-0 max-w-full items-center gap-x-1.5 overflow-hidden whitespace-nowrap type-meta leading-6 text-muted-foreground">
            <span className="shrink-0">
              <span className="font-medium text-foreground/88">{authorLabel}</span> wants to merge{" "}
              {commitsLabel} into
            </span>
            <BranchBadge className="shrink-0">{detail.base.refName}</BranchBadge>
            <span className="shrink-0">from</span>
            <BranchBadge
              branchName={detail.head.refName}
              className="min-w-0 max-w-[min(34rem,100%)] shrink"
              copyLabel="Copy source branch name"
            >
              {detail.head.refName}
            </BranchBadge>
          </div>

          {metaParts.length > 0 ? (
            <p className="mt-2 type-meta leading-6 text-muted-foreground/72">
              {metaParts.join(" · ")}
            </p>
          ) : null}

          <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
            {detail.outsideScopeCount ? (
              <StatusPill tone="warning" emphasis="meta">
                {detail.outsideScopeCount} outside scope
              </StatusPill>
            ) : null}
            {detail.merge.blockedReason ? (
              <StatusPill tone="warning" emphasis="meta">
                {detail.merge.blockedReason}
              </StatusPill>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  )
}
