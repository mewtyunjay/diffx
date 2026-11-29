import { expect, test } from "bun:test"
import { Glob } from "bun"
import { join } from "node:path"

// ponytail: regex scan, not AST; move to @shadcn/lint (Oxlint) if per-component restyle contracts are needed.

type RuleId = "raw-color" | "palette-class" | "arbitrary-value" | "raw-button"

type Rule = {
  id: RuleId
  pattern: RegExp
  fix: string
  skipPrimitives?: boolean
}

const PALETTE =
  "slate|gray|zinc|neutral|stone|taupe|mauve|olive|mist|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const COLOR_UTILS =
  "bg|text|border|ring|outline|fill|stroke|shadow|decoration|divide|from|via|to|accent|caret|placeholder"
const SCALE_UTILS = `p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|leading|tracking|font|rounded(?:-[a-z]{1,2})?|${COLOR_UTILS}`

const rules: Rule[] = [
  {
    id: "raw-color",
    pattern: /#[0-9a-fA-F]{3,8}\b|\b(?:oklch|oklab|rgba?|hsla?)\(/g,
    fix: "Use a role token from DESIGN.md (text-success, bg-primary-soft, border-border). Add a new role in src/index.css if none fits.",
  },
  {
    id: "palette-class",
    pattern: new RegExp(
      `(?<![\\w-])(?:${COLOR_UTILS})-(?:(?:${PALETTE})-\\d{2,3}|white|black)\\b`,
      "g",
    ),
    fix: "Use a role instead of a palette color: emerald → success, amber → warning, rose → danger, violet → merged, black overlay → overlay. See DESIGN.md.",
  },
  {
    id: "arbitrary-value",
    pattern: new RegExp(`(?<![\\w-])-?(?:${SCALE_UTILS})-\\[[^\\]]+\\]`, "g"),
    fix: "Use the scale: Tailwind spacing (gap-1, px-2), a type-* class or text-2xs, rounded-sm/md/lg, or a registered role color (bg-surface-sidebar-hover, not bg-[var(--x)]).",
    skipPrimitives: true,
  },
  {
    id: "raw-button",
    pattern: /<button\b/g,
    fix: 'Use Button from "@/components/ui/button" with a variant and size.',
    skipPrimitives: true,
  },
]

// Existing drift to migrate (see DESIGN.md). Counts may only go down; never add entries.
const knownDrift: Record<string, Partial<Record<RuleId, number>>> = {
  "app/diff-viewer/DiffViewerPage.tsx": { "arbitrary-value": 2 },
  "app/diff-viewer/change-set/CommitDetailPane.tsx": { "raw-button": 1 },
  "app/diff-viewer/change-set/StackedDiffFileSection.tsx": { "raw-button": 1 },
  "app/diff-viewer/pull-request/PullRequestHeader.tsx": { "raw-button": 1 },
  "app/diff-viewer/pull-request/PullRequestListItem.tsx": { "raw-button": 1 },
  "components/diff/DiffPaneRenderer.tsx": { "raw-button": 1 },
  "components/diff/DiffSavedComment.tsx": { "raw-button": 1 },
  "components/diff/MergeConflictPane.tsx": { "raw-button": 3 },
  "components/diff/RenderedFilePane.tsx": { "palette-class": 1 },
  "components/sidebar/CommitsPanel.tsx": { "raw-button": 1, "arbitrary-value": 1 },
  "components/sidebar/CurrentFilesPanel.tsx": { "raw-button": 2 },
  "components/sidebar/GitActionsPanel.tsx": { "raw-button": 2 },
  "components/sidebar/SidebarPanelTabs.tsx": { "raw-button": 1, "arbitrary-value": 1 },
}

const srcDir = import.meta.dir

function lineOf(source: string, index: number) {
  return source.slice(0, index).split("\n").length
}

test("rules catch violations and ignore allowed classes", () => {
  const violations: Record<RuleId, string> = {
    "raw-color": 'color: "#21201c"',
    "palette-class": '"hover:bg-amber-500/10"',
    "arbitrary-value": '"data-active:p-[13px]"',
    "raw-button": "<button onClick={onClick}>",
  }
  const allowed =
    '"bg-success-soft p-2 data-[state=open]:p-2 group-data-[collapsible=icon]:p-2 max-h-[calc(100vh-2rem)] text-sidebar-primary/70 <Button"'

  for (const rule of rules) {
    expect([...violations[rule.id].matchAll(rule.pattern)]).toHaveLength(1)
    expect([...allowed.matchAll(rule.pattern)]).toHaveLength(0)
  }
})

test("UI code follows DESIGN.md", async () => {
  const problems: string[] = []

  for await (const file of new Glob("**/*.{ts,tsx}").scan(srcDir)) {
    if (/\.test\.tsx?$/.test(file)) continue
    const source = await Bun.file(join(srcDir, file)).text()
    const isPrimitive = file.startsWith("components/ui/")

    for (const rule of rules) {
      if (rule.skipPrimitives && isPrimitive) continue
      const hits = [...source.matchAll(rule.pattern)]
      const allowed = knownDrift[file]?.[rule.id] ?? 0

      if (hits.length > allowed) {
        for (const hit of hits) {
          problems.push(
            `${file}:${lineOf(source, hit.index)} ${rule.id} "${hit[0]}"\n  fix: ${rule.fix}`,
          )
        }
      } else if (hits.length < allowed) {
        problems.push(
          `${file} ${rule.id}: known drift dropped from ${allowed} to ${hits.length}. Lower it in knownDrift.`,
        )
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(`${problems.length} DESIGN.md violations:\n\n${problems.join("\n\n")}`)
  }
  expect(problems).toEqual([])
})
