import type { ChangedFileStatus } from "@/git/types"

export const fileStatusIndicatorClassNames: Record<ChangedFileStatus, string> = {
  modified: "bg-file-modified",
  added: "bg-file-added",
  deleted: "bg-file-deleted",
  renamed: "bg-file-renamed",
  conflicted: "bg-file-conflicted",
}
