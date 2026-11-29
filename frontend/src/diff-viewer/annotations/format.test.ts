import { describe, expect, test } from "bun:test"

import { formatSavedAnnotationsForCopy } from "@/diff-viewer/annotations/format"
import type { SavedDiffAnnotation } from "@/diff-viewer/annotations/types"

function makeAnnotation(overrides: Partial<SavedDiffAnnotation> = {}): SavedDiffAnnotation {
  return {
    path: "src/app.ts",
    status: "modified",
    side: "additions",
    lineNumber: 12,
    contentKey: "k1",
    baseRef: "HEAD",
    baseCommit: "abc123",
    beforeCacheKey: "b1",
    afterCacheKey: "a1",
    comment: "Handle empty input",
    updatedAt: "2026-11-29T00:00:00Z",
    ...overrides,
  }
}

describe("formatSavedAnnotationsForCopy", () => {
  test("sorts by path, line number, deletions before additions, then updatedAt", () => {
    const formatted = formatSavedAnnotationsForCopy([
      makeAnnotation({ path: "b.ts", lineNumber: 5, comment: "second file" }),
      makeAnnotation({ path: "a.ts", lineNumber: 10, side: "additions", comment: "added line" }),
      makeAnnotation({ path: "a.ts", lineNumber: 10, side: "deletions", comment: "deleted line" }),
      makeAnnotation({ path: "a.ts", lineNumber: 2, comment: "earlier line" }),
    ])

    const blocks = formatted.split("\n\n")
    expect(blocks).toHaveLength(4)
    expect(blocks[0]).toContain("ISSUE 1\nfile: a.ts\nstatus: modified\nfrom: none\nline: +2")
    expect(blocks[1]).toContain("ISSUE 2\nfile: a.ts\nstatus: modified\nfrom: none\nline: -10")
    expect(blocks[2]).toContain("ISSUE 3\nfile: a.ts\nstatus: modified\nfrom: none\nline: +10")
    expect(blocks[3]).toContain("ISSUE 4\nfile: b.ts\nstatus: modified\nfrom: none\nline: +5")
  })

  test("normalizes multiline comments, empty comments, previousPath, and patch blocks", () => {
    const formatted = formatSavedAnnotationsForCopy([
      makeAnnotation({
        path: "src/new.ts",
        previousPath: "src/old.ts",
        status: "renamed",
        comment: "  first line\n   second   line  ",
        patchMetadata: {
          hunkIndex: 0,
          hunkPatch: "@@ -1,2 +1,2 @@\n-old\n+new",
          additionStart: 1,
          additionCount: 2,
          additionLines: 1,
          deletionStart: 1,
          deletionCount: 2,
          deletionLines: 1,
          splitLineStart: 1,
          splitLineCount: 2,
          unifiedLineStart: 1,
          unifiedLineCount: 2,
        },
      }),
      makeAnnotation({
        path: "src/z.ts",
        comment: "   ",
      }),
    ])

    expect(formatted).toContain("from: src/old.ts")
    expect(formatted).toContain("patch:\n```diff\n@@ -1,2 +1,2 @@\n-old\n+new\n```")
    expect(formatted).toContain("message: first line second line")
    expect(formatted).toContain("patch: none\nmessage: (no message provided)")
  })
})
