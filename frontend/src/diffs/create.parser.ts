import { parseDiffFromFile, type FileContents, type SupportedLanguages } from "@pierre/diffs"

import type { FileDiffResult } from "@/git/types"

import {
  finalizePreparedFileDiff,
  isPureRenameDiff,
  type PreparedFileDiffResult,
} from "@/diffs/create"

const DIFF_CONTEXT_LINES = 3

function toSupportedLanguage(language?: string) {
  return (language ?? "text") as SupportedLanguages
}

function createFileVersion(
  name: string,
  contents: string,
  cacheKey: string,
  language: SupportedLanguages,
): FileContents {
  return {
    name,
    contents,
    cacheKey,
    lang: language,
  }
}

export function prepareFileDiff(diff: FileDiffResult): PreparedFileDiffResult {
  let parsedDiff = null
  let stagedParsedDiff = null

  if (!diff.binary && !diff.tooLarge && !isPureRenameDiff(diff)) {
    const language = toSupportedLanguage(diff.language)

    try {
      parsedDiff = parseDiffFromFile(
        createFileVersion(diff.before.name, diff.before.contents, diff.before.cacheKey, language),
        createFileVersion(diff.after.name, diff.after.contents, diff.after.cacheKey, language),
        {
          context: DIFF_CONTEXT_LINES,
        },
      )
    } catch {
      parsedDiff = null
    }

    if (diff.stagedAfter) {
      try {
        stagedParsedDiff = parseDiffFromFile(
          createFileVersion(diff.before.name, diff.before.contents, diff.before.cacheKey, language),
          createFileVersion(
            diff.stagedAfter.name,
            diff.stagedAfter.contents,
            diff.stagedAfter.cacheKey,
            language,
          ),
          {
            context: DIFF_CONTEXT_LINES,
          },
        )
      } catch {
        stagedParsedDiff = null
      }
    }
  }

  return finalizePreparedFileDiff(diff, parsedDiff, stagedParsedDiff)
}
