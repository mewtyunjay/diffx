import { describe, expect, test } from "bun:test"

import { resolveCommitSuggestionDisabledReason } from "@/app/diff-viewer/commit-suggestion-guard"

const readyInput = {
  comparisonMode: "head" as const,
  stagedFileCount: 2,
  hiddenStagedFileCount: 0,
  isCheckingAgents: false,
  hasProvider: true,
  providerValid: true,
}

describe("resolveCommitSuggestionDisabledReason", () => {
  test("returns null when all preconditions are met", () => {
    expect(resolveCommitSuggestionDisabledReason(readyInput)).toBeNull()
  })

  test("blocks in priority order for mode, staged files, scope, loading, and provider", () => {
    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        comparisonMode: "branch",
        stagedFileCount: 0,
      }),
    ).toBe("Switch to HEAD to generate commit messages.")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        stagedFileCount: 0,
        hiddenStagedFileCount: 1,
      }),
    ).toBe("Stage at least one file to generate a commit message.")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        hiddenStagedFileCount: 1,
      }),
    ).toBe("Unscope hidden staged files before generation.")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        isCheckingAgents: true,
      }),
    ).toBe("Checking provider availability...")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        hasProvider: false,
      }),
    ).toBe("Select a provider for Commit Message in settings.")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        providerValid: false,
        providerReason: "CLI binary not found",
      }),
    ).toBe("CLI binary not found")

    expect(
      resolveCommitSuggestionDisabledReason({
        ...readyInput,
        providerValid: false,
      }),
    ).toBe("Configured provider is not selectable.")
  })
})
