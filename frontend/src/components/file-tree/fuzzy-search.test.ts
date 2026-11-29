import { describe, expect, test } from "bun:test"

import { fuzzyFilterChangedFiles } from "@/components/file-tree/fuzzy-search"
import type { ChangedFileItem } from "@/git/types"

function makeFile(displayPath: string): ChangedFileItem {
  return {
    id: displayPath,
    path: displayPath,
    displayPath,
    status: "modified",
    isTracked: true,
    hasStagedChanges: false,
    hasUnstagedChanges: true,
    contentKey: displayPath,
  }
}

describe("fuzzyFilterChangedFiles", () => {
  const files = [
    makeFile("cmd/diffx/main.go"),
    makeFile("frontend/src/App.tsx"),
    makeFile("frontend/src/components/file-tree/fuzzy-search.ts"),
    makeFile("internal/server/routes.go"),
  ]

  test("returns original list when query is empty or whitespace", () => {
    expect(fuzzyFilterChangedFiles(files, "")).toBe(files)
    expect(fuzzyFilterChangedFiles(files, "   ")).toBe(files)
  })

  test("ranks exact/earlier substring matches above subsequence matches", () => {
    const ranked = fuzzyFilterChangedFiles(
      [makeFile("a/b/c/main-helper.go"), makeFile("main.go"), makeFile("cmd/diffx/main.go")],
      "main",
    )

    expect(ranked.map((file) => file.displayPath)).toEqual([
      "main.go",
      "a/b/c/main-helper.go",
      "cmd/diffx/main.go",
    ])
  })

  test("matches case-insensitively and across non-contiguous segments", () => {
    const matched = fuzzyFilterChangedFiles(files, "FTFS")

    expect(matched.map((file) => file.displayPath)).toEqual([
      "frontend/src/components/file-tree/fuzzy-search.ts",
    ])
  })

  test("returns empty array when no file matches", () => {
    expect(fuzzyFilterChangedFiles(files, "nonexistent-xyz")).toEqual([])
  })
})
