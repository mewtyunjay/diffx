import { canUseWASM } from "@pierre/diffs"

// Highlights performs best on the main thread (diffs.com/docs#worker-pool), so no worker pool.
export const diffHighlighterOptions = {
  preferredHighlighter: canUseWASM() ? "highlights" : "shiki-js",
  theme: "gruvbox-dark-hard",
  lineDiffType: "word",
  tokenizeMaxLineLength: 500,
} as const
