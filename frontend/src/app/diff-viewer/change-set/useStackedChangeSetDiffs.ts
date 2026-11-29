import { useCallback, useEffect, useRef, useState } from "react"

import type { ChangeSetFileDiffLoader } from "@/app/diff-viewer/change-set/types"
import type { PreparedFileDiffResult } from "@/diffs/create"
import { prepareFileDiffAsync } from "@/diffs/createAsync"
import type { ChangedFileItem } from "@/git/types"

export type StackedDiffState =
  { status: "loaded"; diff: PreparedFileDiffResult } | { status: "error"; error: string }

export function useStackedChangeSetDiffs(loadFileDiff: ChangeSetFileDiffLoader) {
  const [diffStates, setDiffStates] = useState(new Map<string, StackedDiffState>())
  const requestsRef = useRef(new Map<string, AbortController | null>())

  useEffect(() => {
    const requests = requestsRef.current
    return () => {
      for (const controller of requests.values()) {
        controller?.abort()
      }
      requests.clear()
    }
  }, [])

  const ensureDiff = useCallback(
    (file: ChangedFileItem) => {
      const requests = requestsRef.current
      const path = file.path
      if (requests.has(path)) {
        return
      }

      const controller = new AbortController()
      requests.set(path, controller)

      void loadFileDiff(file, controller.signal)
        .then((result) => (controller.signal.aborted ? null : prepareFileDiffAsync(result)))
        .then((diff) => {
          if (diff && !controller.signal.aborted) {
            setDiffStates((current) => new Map(current).set(path, { status: "loaded", diff }))
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            const message = error instanceof Error ? error.message : "Unable to load diff."
            setDiffStates((current) =>
              new Map(current).set(path, { status: "error", error: message }),
            )
          }
        })
        .finally(() => {
          if (requests.get(path) === controller) {
            requests.set(path, null)
          }
        })
    },
    [loadFileDiff],
  )

  return { diffStates, ensureDiff }
}
