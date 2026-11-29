import type { ChangedFileItem, FileDiffResult } from "@/git/types"

export type ChangeSetSource =
  | { kind: "working-tree" }
  | { kind: "commit"; hash: string }
  | { kind: "pull-request"; number: number }

export type ChangeSetFileDiffLoader = (
  file: Pick<ChangedFileItem, "path" | "previousPath" | "status">,
  signal?: AbortSignal,
) => Promise<FileDiffResult>
