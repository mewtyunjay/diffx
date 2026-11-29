import { describe, expect, test } from "bun:test"
import type { MergeConflictRegion } from "@pierre/diffs/react"

import { resolveMergeConflictContents } from "@/components/diff/merge-conflict-resolution"

const standardConflictContents = [
  "header\n",
  "<<<<<<< HEAD\n",
  "current line\n",
  "=======\n",
  "incoming line\n",
  ">>>>>>> feature\n",
  "footer\n",
].join("")

const standardConflict: MergeConflictRegion = {
  conflictIndex: 0,
  startLineIndex: 1,
  startLineNumber: 2,
  separatorLineIndex: 3,
  separatorLineNumber: 4,
  endLineIndex: 5,
  endLineNumber: 6,
}

const diff3ConflictContents = [
  "header\n",
  "<<<<<<< HEAD\n",
  "current line\n",
  "||||||| base\n",
  "base line\n",
  "=======\n",
  "incoming line\n",
  ">>>>>>> feature\n",
  "footer\n",
].join("")

const diff3Conflict: MergeConflictRegion = {
  conflictIndex: 0,
  startLineIndex: 1,
  startLineNumber: 2,
  baseMarkerLineIndex: 3,
  baseMarkerLineNumber: 4,
  separatorLineIndex: 5,
  separatorLineNumber: 6,
  endLineIndex: 7,
  endLineNumber: 8,
}

describe("resolveMergeConflictContents", () => {
  test("resolves current, incoming, and both on standard conflicts", () => {
    expect(
      resolveMergeConflictContents(standardConflictContents, standardConflict, "current"),
    ).toBe("header\ncurrent line\nfooter\n")
    expect(
      resolveMergeConflictContents(standardConflictContents, standardConflict, "incoming"),
    ).toBe("header\nincoming line\nfooter\n")
    expect(resolveMergeConflictContents(standardConflictContents, standardConflict, "both")).toBe(
      "header\ncurrent line\nincoming line\nfooter\n",
    )
  })

  test("excludes diff3 base section when resolving current or both", () => {
    expect(resolveMergeConflictContents(diff3ConflictContents, diff3Conflict, "current")).toBe(
      "header\ncurrent line\nfooter\n",
    )
    expect(resolveMergeConflictContents(diff3ConflictContents, diff3Conflict, "both")).toBe(
      "header\ncurrent line\nincoming line\nfooter\n",
    )
  })

  test("throws when conflict markers do not match expected lines", () => {
    expect(() =>
      resolveMergeConflictContents("plain file\nwithout markers\n", standardConflict, "current"),
    ).toThrow("Invalid merge conflict region.")

    expect(() =>
      resolveMergeConflictContents(
        "a\nnot-a-marker\nb\n=======\nc\n>>>>>>> end\n",
        standardConflict,
        "current",
      ),
    ).toThrow("Invalid merge conflict start marker at line index 1.")
  })
})
