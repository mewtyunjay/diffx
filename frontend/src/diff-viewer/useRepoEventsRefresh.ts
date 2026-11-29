import { subscribeRepoEvents } from "@/git/api"
import type { RepoChangedEvent } from "@/git/types"
import { useEffect, useRef } from "react"

type RefreshFn = (signal?: AbortSignal) => Promise<unknown>
type RefreshPhase = "files" | "branches" | "commits"

type UseRepoEventsRefreshOptions = {
  refreshChangedFiles: RefreshFn
  refreshBranches: RefreshFn
  refreshCommits?: RefreshFn
  shouldRefreshCommits?: () => boolean
  onError?: (error: Error, phase: RefreshPhase, signal: AbortSignal) => void
}

export function useRepoEventsRefresh({
  refreshChangedFiles,
  refreshBranches,
  refreshCommits,
  shouldRefreshCommits,
  onError,
}: UseRepoEventsRefreshOptions) {
  const refreshChangedFilesRef = useRef(refreshChangedFiles)
  const refreshBranchesRef = useRef(refreshBranches)
  const refreshCommitsRef = useRef(refreshCommits)
  const shouldRefreshCommitsRef = useRef(shouldRefreshCommits)
  const onErrorRef = useRef(onError)
  const queuedKindRef = useRef<RepoChangedEvent["kind"] | null>(null)
  const isRefreshingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    refreshChangedFilesRef.current = refreshChangedFiles
  }, [refreshChangedFiles])

  useEffect(() => {
    refreshBranchesRef.current = refreshBranches
  }, [refreshBranches])

  useEffect(() => {
    refreshCommitsRef.current = refreshCommits
  }, [refreshCommits])

  useEffect(() => {
    shouldRefreshCommitsRef.current = shouldRefreshCommits
  }, [shouldRefreshCommits])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    let cancelled = false

    const flushRefreshQueue = async (initialKind: RepoChangedEvent["kind"]) => {
      if (cancelled) {
        return
      }

      if (isRefreshingRef.current) {
        queuedKindRef.current = mergeRepoChangeKind(queuedKindRef.current, initialKind)
        return
      }

      isRefreshingRef.current = true
      let nextKind: RepoChangedEvent["kind"] | null = initialKind

      try {
        for (; nextKind && !cancelled; nextKind = queuedKindRef.current) {
          const cycleKind = nextKind
          queuedKindRef.current = null

          const controller = new AbortController()
          abortRef.current = controller

          const refreshes = [refreshChangedFilesRef.current(controller.signal)]
          if (cycleKind === "git") {
            refreshes.push(refreshBranchesRef.current(controller.signal))
            if (shouldRefreshCommitsRef.current?.() && refreshCommitsRef.current) {
              refreshes.push(refreshCommitsRef.current(controller.signal))
            }
          }
          const results = await Promise.allSettled(refreshes)

          const filesResult = results[0]
          if (filesResult.status === "rejected") {
            handleRefreshError(
              filesResult.reason,
              "files",
              controller.signal,
              onErrorRef.current,
              cancelled,
            )
            break
          }

          const branchesResult = results[1]
          if (branchesResult?.status === "rejected") {
            handleRefreshError(
              branchesResult.reason,
              "branches",
              controller.signal,
              onErrorRef.current,
              cancelled,
            )
            break
          }

          const commitsResult = results[2]
          if (commitsResult?.status === "rejected") {
            handleRefreshError(
              commitsResult.reason,
              "commits",
              controller.signal,
              onErrorRef.current,
              cancelled,
            )
            break
          }
        }
      } finally {
        abortRef.current = null
        isRefreshingRef.current = false
        if (cancelled) {
          queuedKindRef.current = null
        }
      }
    }

    const unsubscribe = subscribeRepoEvents((event) => {
      void flushRefreshQueue(event.kind)
    })

    return () => {
      cancelled = true
      queuedKindRef.current = null
      abortRef.current?.abort()
      unsubscribe()
    }
  }, [])
}

function mergeRepoChangeKind(
  current: RepoChangedEvent["kind"] | null,
  next: RepoChangedEvent["kind"],
) {
  if (current === "git" || next === "git") {
    return "git"
  }

  return "worktree"
}

function handleRefreshError(
  error: unknown,
  phase: RefreshPhase,
  signal: AbortSignal,
  onError: UseRepoEventsRefreshOptions["onError"],
  cancelled: boolean,
) {
  if (cancelled || isAbortError(error)) {
    return
  }

  onError?.(toError(error), phase, signal)
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError"
}

function toError(error: unknown) {
  if (error instanceof Error) {
    return error
  }

  return new Error("Live refresh failed.")
}
