import { describe, expect, test } from "bun:test"

import {
  buildSidebarTree,
  collectFolderPaths,
  flattenVisibleTree,
  getAncestorFolderPaths,
} from "@/components/file-tree/tree-model"

describe("sidebar tree model", () => {
  const leaves = [
    { path: "README.md", data: "readme" },
    { path: "src/b.ts", data: "b" },
    { path: "src/a.ts", data: "a" },
    { path: "src/nested/deep.ts", data: "deep" },
    { path: "cmd/main.go", data: "main" },
  ]

  test("builds sorted folder-first hierarchy", () => {
    const root = buildSidebarTree(leaves, { rootName: "diffx" })

    expect(root.children.map((child) => `${child.kind}:${child.name}`)).toEqual([
      "folder:cmd",
      "folder:src",
      "file:README.md",
    ])

    const srcFolder = root.children[1]
    expect(srcFolder?.kind).toBe("folder")
    if (srcFolder?.kind === "folder") {
      expect(srcFolder.children.map((child) => `${child.kind}:${child.name}`)).toEqual([
        "folder:nested",
        "file:a.ts",
        "file:b.ts",
      ])
    }
  })

  test("collects all folder paths in preorder", () => {
    const root = buildSidebarTree(leaves, { rootName: "diffx" })

    expect(collectFolderPaths(root)).toEqual([".", "cmd", "src", "src/nested"])
  })

  test("flattens only expanded folders with accurate depth", () => {
    const root = buildSidebarTree(leaves, { rootName: "diffx" })
    const rows = flattenVisibleTree(root, new Set([".", "src"]))

    expect(rows.map((row) => `${row.depth}:${row.kind}:${row.path}`)).toEqual([
      "0:folder:.",
      "1:folder:cmd",
      "1:folder:src",
      "2:folder:src/nested",
      "2:file:src/a.ts",
      "2:file:src/b.ts",
      "1:file:README.md",
    ])
  })

  test("computes ancestor folder paths for a nested file", () => {
    expect(getAncestorFolderPaths("src/nested/deep.ts")).toEqual([".", "src", "src/nested"])
    expect(getAncestorFolderPaths("README.md", "root")).toEqual(["root"])
  })
})
