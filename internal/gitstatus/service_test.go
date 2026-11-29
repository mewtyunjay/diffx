package gitstatus

import (
	"bytes"
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestParsePorcelainStatus(t *testing.T) {
	output := []byte(" M frontend/src/App.tsx\x00?? frontend/src/app/changed-files/api.ts\x00R  frontend/src/new.tsx\x00frontend/src/old.tsx\x00")

	files, err := parsePorcelainStatus(output, t.TempDir())
	if err != nil {
		t.Fatalf("parsePorcelainStatus returned error: %v", err)
	}

	if len(files) != 3 {
		t.Fatalf("expected 3 files, got %d", len(files))
	}

	if files[0].Path != "frontend/src/App.tsx" || files[0].Status != StatusModified {
		t.Fatalf("unexpected first file: %#v", files[0])
	}

	if files[1].Path != "frontend/src/app/changed-files/api.ts" || files[1].Status != StatusAdded || files[1].IsTracked {
		t.Fatalf("unexpected second file: %#v", files[1])
	}

	if files[2].Path != "frontend/src/new.tsx" || files[2].Status != StatusRenamed || !files[2].HasStagedChanges {
		t.Fatalf("unexpected renamed file: %#v", files[2])
	}

	if files[2].PreviousPath != "frontend/src/old.tsx" {
		t.Fatalf("expected previous path to be captured, got %#v", files[2])
	}
}

func TestParsePorcelainStatusSkipsUntrackedDirectories(t *testing.T) {
	repoRoot := t.TempDir()
	if err := os.Mkdir(filepath.Join(repoRoot, "nested-repo"), 0o755); err != nil {
		t.Fatalf("mkdir nested repo: %v", err)
	}

	files, err := parsePorcelainStatus([]byte("?? nested-repo/\x00"), repoRoot)
	if err != nil {
		t.Fatalf("parsePorcelainStatus returned error: %v", err)
	}
	if len(files) != 0 {
		t.Fatalf("expected untracked directory to be skipped, got %#v", files)
	}
}

func TestListCommitsReturnsRecentHeadCommits(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\nsecond\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "second commit")
	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\nsecond\nthird\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "third commit")

	result, err := service.ListCommits(context.Background(), 2, 0)
	if err != nil {
		t.Fatalf("ListCommits returned error: %v", err)
	}

	if result.CurrentRef != "main" {
		t.Fatalf("expected current ref main, got %q", result.CurrentRef)
	}
	if len(result.Commits) != 2 {
		t.Fatalf("expected 2 commits, got %#v", result.Commits)
	}
	if result.Commits[0].Subject != "third commit" || result.Commits[1].Subject != "second commit" {
		t.Fatalf("expected newest commits first, got %#v", result.Commits)
	}
	if !result.HasMore || result.NextOffset != 2 {
		t.Fatalf("expected pagination metadata for another page, got %#v", result)
	}
	if result.Commits[0].Hash == "" || result.Commits[0].ShortHash == "" {
		t.Fatalf("expected hashes to be populated, got %#v", result.Commits[0])
	}
	if result.Commits[0].AuthorName != "Diffx Tests" || result.Commits[0].AuthorDate == "" {
		t.Fatalf("expected author fields to be populated, got %#v", result.Commits[0])
	}
}

func TestListCommitsUsesDefaultLimitForInvalidLimit(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	result, err := service.ListCommits(context.Background(), 0, 0)
	if err != nil {
		t.Fatalf("ListCommits returned error: %v", err)
	}

	if len(result.Commits) != 1 {
		t.Fatalf("expected default limit to return existing commit, got %#v", result.Commits)
	}
}

func TestListCommitsUsesOffset(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\nsecond\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "second commit")
	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\nsecond\nthird\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "third commit")

	result, err := service.ListCommits(context.Background(), 1, 1)
	if err != nil {
		t.Fatalf("ListCommits returned error: %v", err)
	}

	if len(result.Commits) != 1 {
		t.Fatalf("expected one commit, got %#v", result.Commits)
	}
	if result.Commits[0].Subject != "second commit" {
		t.Fatalf("expected offset page to start at second commit, got %#v", result.Commits[0])
	}
	if result.Offset != 1 || result.NextOffset != 2 || !result.HasMore {
		t.Fatalf("unexpected pagination metadata: %#v", result)
	}
}

func TestParseCommitLogRejectsMalformedRecords(t *testing.T) {
	_, err := parseCommitLog([]byte("hash\x1fshort\x1fsubject\x1e"))
	if err == nil {
		t.Fatal("expected malformed commit log to return an error")
	}
}

func TestReadCommitDetailListsChangedFiles(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	writeFile(t, filepath.Join(repoRoot, "mod.txt"), "modify me\n")
	writeFile(t, filepath.Join(repoRoot, "remove-me.txt"), "remove\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "setup mixed files")

	writeFile(t, filepath.Join(repoRoot, "mod.txt"), "modified\n")
	runGit(t, repoRoot, "mv", "notes.txt", "renamed.txt")
	writeFile(t, filepath.Join(repoRoot, "added.txt"), "added\n")
	if err := os.Remove(filepath.Join(repoRoot, "remove-me.txt")); err != nil {
		t.Fatalf("remove file: %v", err)
	}
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "mixed commit")

	mixedHash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))
	result, err := service.ReadCommitDetail(context.Background(), mixedHash)
	if err != nil {
		t.Fatalf("ReadCommitDetail returned error: %v", err)
	}

	if result.Kind != "commit" {
		t.Fatalf("expected commit kind, got %q", result.Kind)
	}
	if result.Commit.Subject != "mixed commit" {
		t.Fatalf("expected mixed commit metadata, got %#v", result.Commit)
	}

	filesByPath := make(map[string]ChangedFileItem, len(result.Files))
	for _, file := range result.Files {
		filesByPath[file.Path] = file
	}

	if filesByPath["renamed.txt"].Status != StatusRenamed {
		t.Fatalf("expected renamed.txt rename, got %#v", filesByPath["renamed.txt"])
	}
	if filesByPath["renamed.txt"].PreviousPath != "notes.txt" {
		t.Fatalf("expected previous path notes.txt, got %#v", filesByPath["renamed.txt"])
	}
	if filesByPath["added.txt"].Status != StatusAdded {
		t.Fatalf("expected added.txt add, got %#v", filesByPath["added.txt"])
	}
	if filesByPath["mod.txt"].Status != StatusModified {
		t.Fatalf("expected mod.txt modified, got %#v", filesByPath["mod.txt"])
	}
	if filesByPath["remove-me.txt"].Status != StatusDeleted {
		t.Fatalf("expected remove-me.txt deleted, got %#v", filesByPath["remove-me.txt"])
	}
	for path, want := range map[string]LineChanges{
		"added.txt":     {Additions: 1},
		"mod.txt":       {Additions: 1, Deletions: 1},
		"remove-me.txt": {Deletions: 1},
		"renamed.txt":   {},
	} {
		if got := filesByPath[path].LineChanges; got != want {
			t.Errorf("%s line changes = %+v, want %+v", path, got, want)
		}
	}
}

func TestReadCommitDetailRootCommitUsesEmptyTree(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")
	rootHash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-list", "--max-parents=0", "HEAD"))

	result, err := service.ReadCommitDetail(context.Background(), rootHash)
	if err != nil {
		t.Fatalf("ReadCommitDetail returned error: %v", err)
	}

	if result.ParentHash != emptyTreeHash {
		t.Fatalf("expected empty tree parent, got %q", result.ParentHash)
	}
	if len(result.Files) != 1 || result.Files[0].Path != "notes.txt" || result.Files[0].Status != StatusAdded {
		t.Fatalf("expected root commit to add notes.txt, got %#v", result.Files)
	}

	diff, err := service.ReadCommitFileDiff(context.Background(), rootHash, "notes.txt", StatusAdded, "")
	if err != nil {
		t.Fatalf("ReadCommitFileDiff returned error: %v", err)
	}
	if diff.Before.Contents != "" || diff.After.Contents != "base\n" {
		t.Fatalf("unexpected root commit diff: %#v", diff)
	}
}

func TestReadCommitDetailMergeUsesFirstParent(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	runGit(t, repoRoot, "checkout", "-b", "side")
	writeFile(t, filepath.Join(repoRoot, "side.txt"), "side\n")
	runGit(t, repoRoot, "add", "side.txt")
	runGit(t, repoRoot, "commit", "-m", "side commit")

	runGit(t, repoRoot, "checkout", "main")
	writeFile(t, filepath.Join(repoRoot, "main.txt"), "main\n")
	runGit(t, repoRoot, "add", "main.txt")
	runGit(t, repoRoot, "commit", "-m", "main commit")
	firstParent := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))
	runGit(t, repoRoot, "merge", "--no-ff", "side", "-m", "merge side")
	mergeHash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))

	result, err := service.ReadCommitDetail(context.Background(), mergeHash)
	if err != nil {
		t.Fatalf("ReadCommitDetail returned error: %v", err)
	}

	if result.ParentHash != firstParent {
		t.Fatalf("expected first parent %q, got %q", firstParent, result.ParentHash)
	}
	if len(result.Files) != 1 || result.Files[0].Path != "side.txt" || result.Files[0].Status != StatusAdded {
		t.Fatalf("expected first-parent diff to include only side.txt, got %#v", result.Files)
	}
}

func TestReadCommitDetailRespectsScope(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	if err := os.Mkdir(filepath.Join(repoRoot, "src"), 0o755); err != nil {
		t.Fatalf("mkdir src: %v", err)
	}
	writeFile(t, filepath.Join(repoRoot, "src", "app.txt"), "app\n")
	writeFile(t, filepath.Join(repoRoot, "outside.txt"), "outside\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "scoped commit")
	hash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))

	service := NewService(repoRoot, "src")
	result, err := service.ReadCommitDetail(context.Background(), hash)
	if err != nil {
		t.Fatalf("ReadCommitDetail returned error: %v", err)
	}

	if len(result.Files) != 1 || result.Files[0].Path != "src/app.txt" {
		t.Fatalf("expected only scoped file, got %#v", result.Files)
	}
	if result.Files[0].DisplayPath != "app.txt" {
		t.Fatalf("expected scoped display path, got %#v", result.Files[0])
	}
}

func TestReadCommitFileDiffReturnsCommitVersions(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\ncommit\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "change notes")
	hash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))
	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "worktree should not appear\n")

	diff, err := service.ReadCommitFileDiff(context.Background(), hash, "notes.txt", StatusModified, "")
	if err != nil {
		t.Fatalf("ReadCommitFileDiff returned error: %v", err)
	}

	if diff.Before.Contents != "base\n" {
		t.Fatalf("expected parent contents, got %q", diff.Before.Contents)
	}
	if diff.After.Contents != "base\ncommit\n" {
		t.Fatalf("expected commit contents, got %q", diff.After.Contents)
	}
	if diff.StagedAfter != nil {
		t.Fatalf("expected commit diff to omit staged version, got %#v", diff.StagedAfter)
	}
}

func TestReadCommitFileDiffRejectsConflictedStatus(t *testing.T) {
	repoRoot := createServiceTestRepo(t)
	service := NewService(repoRoot, ".")
	hash := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))

	_, err := service.ReadCommitFileDiff(context.Background(), hash, "notes.txt", StatusConflicted, "")
	if err == nil {
		t.Fatal("expected conflicted status to be rejected")
	}
}

func TestReadPullRequestDiffUsesMergeBaseAndScope(t *testing.T) {
	t.Parallel()

	repoRoot, refs := createPullRequestObjectRepo(t)
	service := NewService(repoRoot, "frontend")
	expectedMergeBase := strings.TrimSpace(runGitOutput(
		t,
		repoRoot,
		"merge-base",
		"refs/diffx/pr/42/base",
		"refs/diffx/pr/42/head",
	))

	result, err := service.ReadPullRequestDiff(context.Background(), refs)
	if err != nil {
		t.Fatalf("ReadPullRequestDiff returned error: %v", err)
	}

	if result.MergeBase != expectedMergeBase {
		t.Fatalf("expected merge base %q, got %q", expectedMergeBase, result.MergeBase)
	}
	if result.BaseCommit != refs.BaseSHA || result.BaseCommit == result.MergeBase {
		t.Fatalf("expected base ref commit to be base tip and newer than merge base, got %#v", result)
	}
	if result.HeadCommit != refs.HeadSHA {
		t.Fatalf("expected head commit %q, got %q", refs.HeadSHA, result.HeadCommit)
	}
	if result.ScopePath != "frontend" {
		t.Fatalf("expected frontend scope, got %q", result.ScopePath)
	}
	if result.OutsideScopeCount != 1 {
		t.Fatalf("expected one outside-scope PR file, got %#v", result)
	}
	if len(result.Files) != 1 {
		t.Fatalf("expected one scoped file, got %#v", result.Files)
	}

	file := result.Files[0]
	if file.Path != "frontend/app.tsx" || file.DisplayPath != "app.tsx" || file.Status != StatusModified {
		t.Fatalf("unexpected scoped PR file: %#v", file)
	}
	if file.HasStagedChanges || file.HasUnstagedChanges {
		t.Fatalf("expected PR object file to ignore local stage/worktree state, got %#v", file)
	}
	if want := (LineChanges{Additions: 1, Deletions: 1}); file.LineChanges != want {
		t.Errorf("PR line changes = %+v, want %+v", file.LineChanges, want)
	}
}

func TestReadPreparedPullRequestFileDiffDoesNotUseUnstagedLocalChanges(t *testing.T) {
	t.Parallel()

	repoRoot, refs := createPullRequestObjectRepo(t)
	service := NewService(repoRoot, ".")
	expectedMergeBase := strings.TrimSpace(runGitOutput(
		t,
		repoRoot,
		"merge-base",
		"refs/diffx/pr/42/base",
		"refs/diffx/pr/42/head",
	))

	writeFile(t, filepath.Join(repoRoot, "frontend", "app.tsx"), "local worktree should not appear\n")

	prepared, err := service.ReadPullRequestDiff(context.Background(), refs)
	if err != nil {
		t.Fatalf("ReadPullRequestDiff returned error: %v", err)
	}

	diff, err := service.ReadPreparedPullRequestFileDiff(
		context.Background(),
		prepared.PullRequestDiffContext,
		"frontend/app.tsx",
		StatusModified,
		"",
	)
	if err != nil {
		t.Fatalf("ReadPreparedPullRequestFileDiff returned error: %v", err)
	}

	if diff.BaseCommit != expectedMergeBase {
		t.Fatalf("expected before side to use merge base %q, got %q", expectedMergeBase, diff.BaseCommit)
	}
	if diff.CurrentCommit != refs.HeadSHA {
		t.Fatalf("expected current commit to use PR head %q, got %q", refs.HeadSHA, diff.CurrentCommit)
	}
	if diff.Before.Contents != "export const app = 'base'\n" {
		t.Fatalf("expected merge-base contents, got %q", diff.Before.Contents)
	}
	if diff.After.Contents != "export const app = 'feature'\n" {
		t.Fatalf("expected PR head contents, got %q", diff.After.Contents)
	}
	if strings.Contains(diff.After.Contents, "local worktree") {
		t.Fatalf("unstaged local changes leaked into PR diff: %#v", diff)
	}
	if diff.StagedAfter != nil {
		t.Fatalf("expected PR object diff to omit staged version, got %#v", diff.StagedAfter)
	}
}

func TestReadPreparedPullRequestFileDiffUsesResolvedHeadCommit(t *testing.T) {
	t.Parallel()

	repoRoot, refs := createPullRequestObjectRepo(t)
	service := NewService(repoRoot, ".")

	preparedRefs, err := service.ReadPullRequestDiff(context.Background(), refs)
	if err != nil {
		t.Fatalf("ReadPullRequestDiff returned error: %v", err)
	}

	runGit(t, repoRoot, "checkout", "feature/pr")
	writeFile(t, filepath.Join(repoRoot, "frontend", "app.tsx"), "export const app = 'newer feature'\n")
	runGit(t, repoRoot, "add", "frontend/app.tsx")
	runGit(t, repoRoot, "commit", "-m", "newer feature")
	newHeadSHA := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))
	runGit(t, repoRoot, "update-ref", "refs/diffx/pr/42/head", newHeadSHA)

	diff, err := service.ReadPreparedPullRequestFileDiff(
		context.Background(),
		preparedRefs.PullRequestDiffContext,
		"frontend/app.tsx",
		StatusModified,
		"",
	)
	if err != nil {
		t.Fatalf("ReadPreparedPullRequestFileDiff returned error: %v", err)
	}

	if diff.CurrentCommit != refs.HeadSHA {
		t.Fatalf("expected prepared diff to keep original head commit %q, got %q", refs.HeadSHA, diff.CurrentCommit)
	}
	if diff.After.Contents != "export const app = 'feature'\n" {
		t.Fatalf("expected prepared diff to read original head contents, got %q", diff.After.Contents)
	}
	if strings.Contains(diff.After.Contents, "newer feature") {
		t.Fatalf("prepared diff read through mutable PR ref: %#v", diff)
	}
}

func TestParsePorcelainStatusUnmergedFiles(t *testing.T) {
	repoRoot := t.TempDir()
	writeFile(t, filepath.Join(repoRoot, "conflicted.txt"), "<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> branch\n")

	output := []byte("UU conflicted.txt\x00DU removed.txt\x00")
	files, err := parsePorcelainStatus(output, repoRoot)
	if err != nil {
		t.Fatalf("parsePorcelainStatus returned error: %v", err)
	}
	if len(files) != 2 {
		t.Fatalf("expected 2 files, got %#v", files)
	}

	for _, file := range files {
		if file.Status != StatusConflicted {
			t.Fatalf("expected conflicted status, got %#v", file)
		}
		if file.HasStagedChanges {
			t.Fatalf("expected unmerged file to not report staged state, got %#v", file)
		}
		if !file.HasUnstagedChanges {
			t.Fatalf("expected unmerged file to report unstaged state, got %#v", file)
		}
	}

	filesByPath := make(map[string]ChangedFileItem, len(files))
	for _, file := range files {
		filesByPath[file.Path] = file
	}

	if filesByPath["conflicted.txt"].ConflictBlocksRemaining != 1 {
		t.Fatalf("expected conflict block count 1, got %#v", filesByPath["conflicted.txt"])
	}
	if filesByPath["removed.txt"].ConflictBlocksRemaining != 0 {
		t.Fatalf("expected removed.txt to report zero conflict blocks, got %#v", filesByPath["removed.txt"])
	}
}

func TestReadMergeState(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	service := NewService(repoRoot, ".")

	files := []ChangedFileItem{
		{Path: "conflicted.txt", Status: StatusConflicted},
	}

	mergeHeadPath, err := service.resolveGitPath(context.Background(), "MERGE_HEAD")
	if err != nil {
		t.Fatalf("resolveGitPath returned error: %v", err)
	}
	if err := os.WriteFile(mergeHeadPath, []byte("deadbeef\n"), 0o644); err != nil {
		t.Fatalf("write merge head: %v", err)
	}

	state, err := service.ReadMergeState(context.Background(), files)
	if err != nil {
		t.Fatalf("ReadMergeState returned error: %v", err)
	}
	if !state.InProgress {
		t.Fatalf("expected in-progress merge state, got %#v", state)
	}
	if state.UnresolvedCount != 1 {
		t.Fatalf("expected unresolved count 1, got %#v", state)
	}

	if err := os.Remove(mergeHeadPath); err != nil {
		t.Fatalf("remove merge head: %v", err)
	}

	state, err = service.ReadMergeState(context.Background(), files)
	if err != nil {
		t.Fatalf("ReadMergeState returned error: %v", err)
	}
	if state.InProgress {
		t.Fatalf("expected merge state to be inactive, got %#v", state)
	}
	if state.UnresolvedCount != 0 {
		t.Fatalf("expected unresolved count to reset, got %#v", state)
	}
}

func TestConflictFileReadAndResolve(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	service := NewService(repoRoot, ".")

	missing, err := service.ReadConflictFile("missing.txt")
	if err != nil {
		t.Fatalf("ReadConflictFile missing returned error: %v", err)
	}
	if missing.Exists {
		t.Fatalf("expected missing file to report exists=false, got %#v", missing)
	}
	if missing.ContentKey != "missing" {
		t.Fatalf("expected missing content key, got %#v", missing)
	}

	result, err := service.ResolveConflictFile("conflicted.txt", "<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> branch\n")
	if err != nil {
		t.Fatalf("ResolveConflictFile returned error: %v", err)
	}
	if result.Path != "conflicted.txt" || result.ContentKey == "" {
		t.Fatalf("unexpected resolve result %#v", result)
	}

	read, err := service.ReadConflictFile("conflicted.txt")
	if err != nil {
		t.Fatalf("ReadConflictFile returned error: %v", err)
	}
	if !read.Exists {
		t.Fatalf("expected file to exist after resolve, got %#v", read)
	}
	if !strings.Contains(read.Contents, "<<<<<<< HEAD") {
		t.Fatalf("expected written conflict contents, got %#v", read)
	}
}

func TestResolveRepoPathRejectsEscape(t *testing.T) {
	repoRoot := t.TempDir()

	if _, err := ResolveRepoPath(repoRoot, "../outside.txt"); err == nil {
		t.Fatal("expected path traversal to be rejected")
	}
}

func TestBuildCachedFileVersionMarksBinary(t *testing.T) {
	result := buildCachedFileVersion("image.png", []byte{0, 1, 2})

	if !result.binary {
		t.Fatal("expected binary content to be marked")
	}
	if result.version.Contents != "" {
		t.Fatalf("expected binary contents to stay empty, got %q", result.version.Contents)
	}
}

func TestBuildCachedFileVersionMarksLargeFiles(t *testing.T) {
	contents := bytes.Repeat([]byte("a"), maxDiffFileBytes+1)
	result := buildCachedFileVersion("large.ts", contents)

	if !result.tooLarge {
		t.Fatal("expected large content to be marked")
	}
	if result.version.Contents != "" {
		t.Fatalf("expected large contents to stay empty, got %q", result.version.Contents)
	}
}

func TestMatchesScope(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		path      string
		scopePath string
		want      bool
	}{
		{name: "repo root", path: "frontend/src/App.tsx", scopePath: ".", want: true},
		{name: "nested match", path: "frontend/src/App.tsx", scopePath: "frontend/src", want: true},
		{name: "exact match", path: "frontend/src", scopePath: "frontend/src", want: true},
		{name: "outside scope", path: "frontend/package.json", scopePath: "frontend/src", want: false},
		{name: "empty path", path: "", scopePath: ".", want: false},
	}

	for _, tt := range tests {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := matchesScope(tt.path, tt.scopePath); got != tt.want {
				t.Fatalf("matchesScope(%q, %q) = %v, want %v", tt.path, tt.scopePath, got, tt.want)
			}
		})
	}
}

func TestWorkspaceNameForScope(t *testing.T) {
	t.Parallel()

	repoRoot := filepath.Join(string(filepath.Separator), "tmp", "diffx-v2")

	if got := workspaceNameForScope(repoRoot, "."); got != "diffx-v2" {
		t.Fatalf("expected repo root name diffx-v2, got %q", got)
	}

	if got := workspaceNameForScope(repoRoot, "frontend/src"); got != "src" {
		t.Fatalf("expected nested workspace name src, got %q", got)
	}
}

func TestDisplayPathForScope(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		path         string
		previousPath string
		scopePath    string
		want         string
	}{
		{name: "repo root path stays unchanged", path: "frontend/src/App.tsx", scopePath: ".", want: "frontend/src/App.tsx"},
		{name: "nested scope trims prefix", path: "frontend/src/App.tsx", scopePath: "frontend/src", want: "App.tsx"},
		{name: "nested scope keeps subfolders", path: "frontend/src/app/api.ts", scopePath: "frontend/src", want: "app/api.ts"},
		{name: "rename out of scope uses previous path", path: "docs/App.tsx", previousPath: "frontend/src/App.tsx", scopePath: "frontend/src", want: "App.tsx"},
	}

	for _, tt := range tests {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := displayPathForScope(tt.path, tt.previousPath, tt.scopePath); got != tt.want {
				t.Fatalf("displayPathForScope(%q, %q, %q) = %q, want %q", tt.path, tt.previousPath, tt.scopePath, got, tt.want)
			}
		})
	}
}

func TestAllowsDiffUsesPreviousPath(t *testing.T) {
	t.Parallel()

	service := NewService("/tmp/repo", "frontend/src")
	if !service.AllowsDiff("docs/new-name.tsx", "frontend/src/old-name.tsx") {
		t.Fatal("expected rename crossing scope boundary to be allowed")
	}
}

func TestResolveWorkspaceTarget(t *testing.T) {
	t.Parallel()

	repoRoot := t.TempDir()
	runGit(t, repoRoot, "init")

	nestedDir := filepath.Join(repoRoot, "frontend", "src")
	if err := os.MkdirAll(nestedDir, 0o755); err != nil {
		t.Fatalf("create nested dir: %v", err)
	}

	target, err := ResolveWorkspaceTarget(nestedDir)
	if err != nil {
		t.Fatalf("ResolveWorkspaceTarget returned error: %v", err)
	}

	resolvedRepoRoot, err := filepath.EvalSymlinks(repoRoot)
	if err != nil {
		t.Fatalf("EvalSymlinks(repoRoot): %v", err)
	}

	if target.RepoRoot != resolvedRepoRoot {
		t.Fatalf("expected repo root %q, got %q", resolvedRepoRoot, target.RepoRoot)
	}
	if target.ScopePath != "frontend/src" {
		t.Fatalf("expected scope path frontend/src, got %q", target.ScopePath)
	}
}

func TestResolveWorkspaceTargetRejectsNonGitDirectories(t *testing.T) {
	t.Parallel()

	_, err := ResolveWorkspaceTarget(t.TempDir())
	if err == nil {
		t.Fatal("expected non-git directory to be rejected")
	}
	if !strings.Contains(err.Error(), ErrNotGitRepo.Error()) {
		t.Fatalf("expected not-git error, got %v", err)
	}
}

func TestListBranchesDedupesMatchingRemote(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	runGit(t, repoRoot, "update-ref", "refs/remotes/origin/main", "main")
	runGit(t, repoRoot, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main")

	service := NewService(repoRoot, ".")
	result, err := service.ListBranches(context.Background())
	if err != nil {
		t.Fatalf("ListBranches returned error: %v", err)
	}

	if result.CurrentRef != "feature" {
		t.Fatalf("expected current ref feature, got %q", result.CurrentRef)
	}

	if len(result.Branches) != 2 {
		t.Fatalf("expected 2 branches, got %#v", result.Branches)
	}

	names := []string{result.Branches[0].Name, result.Branches[1].Name}
	if !slices.Equal(names, []string{"feature", "main"}) {
		t.Fatalf("unexpected branch order: %#v", names)
	}

	for _, branch := range result.Branches {
		if branch.Name == "origin/main" || branch.Name == "origin/HEAD" {
			t.Fatalf("expected remote duplicates to be filtered, got %#v", result.Branches)
		}
	}
}

func TestListBranchesSortsBranchesByNewestCommitTime(t *testing.T) {
	t.Parallel()

	repoRoot := createServiceTestRepo(t)
	runGitWithEnv(
		t,
		repoRoot,
		[]string{
			"GIT_AUTHOR_DATE=2026-01-01T00:00:00Z",
			"GIT_COMMITTER_DATE=2026-01-01T00:00:00Z",
		},
		"commit",
		"--amend",
		"--no-edit",
	)

	runGit(t, repoRoot, "checkout", "-b", "a-older")
	writeFile(t, filepath.Join(repoRoot, "older.txt"), "older branch\n")
	runGit(t, repoRoot, "add", "older.txt")
	runGitWithEnv(
		t,
		repoRoot,
		[]string{
			"GIT_AUTHOR_DATE=2026-01-02T00:00:00Z",
			"GIT_COMMITTER_DATE=2026-01-02T00:00:00Z",
		},
		"commit",
		"-m",
		"older branch",
	)

	runGit(t, repoRoot, "checkout", "main")
	runGit(t, repoRoot, "checkout", "-b", "z-newer")
	writeFile(t, filepath.Join(repoRoot, "newer.txt"), "newer branch\n")
	runGit(t, repoRoot, "add", "newer.txt")
	runGitWithEnv(
		t,
		repoRoot,
		[]string{
			"GIT_AUTHOR_DATE=2026-01-03T00:00:00Z",
			"GIT_COMMITTER_DATE=2026-01-03T00:00:00Z",
		},
		"commit",
		"-m",
		"newer branch",
	)

	service := NewService(repoRoot, ".")
	result, err := service.ListBranches(context.Background())
	if err != nil {
		t.Fatalf("ListBranches returned error: %v", err)
	}

	names := []string{result.Branches[0].Name, result.Branches[1].Name, result.Branches[2].Name}
	if !slices.Equal(names, []string{"z-newer", "a-older", "main"}) {
		t.Fatalf("unexpected branch order: %#v", names)
	}
}

func TestListChangedFilesAgainstBaseIncludesBranchAndUntrackedChanges(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	writeFile(t, filepath.Join(repoRoot, "scratch.txt"), "untracked file\nunterminated last line")
	service := NewService(repoRoot, ".")

	result, err := service.ListChangedFiles(context.Background(), "main")
	if err != nil {
		t.Fatalf("ListChangedFiles returned error: %v", err)
	}

	if result.Mode != ComparisonModeBranch {
		t.Fatalf("expected branch mode, got %q", result.Mode)
	}
	if result.BaseRef != "main" {
		t.Fatalf("expected base ref main, got %q", result.BaseRef)
	}
	if result.CurrentRef != "feature" {
		t.Fatalf("expected current ref feature, got %q", result.CurrentRef)
	}
	if result.RepoName != filepath.Base(repoRoot) {
		t.Fatalf("expected repo name %q, got %q", filepath.Base(repoRoot), result.RepoName)
	}
	if len(result.Files) != 5 {
		t.Fatalf("expected 5 files, got %#v", result.Files)
	}

	filesByPath := make(map[string]ChangedFileItem, len(result.Files))
	for _, file := range result.Files {
		filesByPath[file.Path] = file
	}

	if file := filesByPath["alpha.txt"]; file.Status != StatusModified || !file.HasUnstagedChanges {
		t.Fatalf("expected alpha.txt to be modified with unstaged changes, got %#v", file)
	}
	if file := filesByPath["tracked.txt"]; file.Status != StatusAdded || !file.IsTracked {
		t.Fatalf("expected tracked.txt to be a tracked add, got %#v", file)
	}
	if file := filesByPath["scratch.txt"]; file.Status != StatusAdded || file.IsTracked || !file.HasUnstagedChanges {
		t.Fatalf("expected scratch.txt to be an untracked add, got %#v", file)
	}
	if file := filesByPath["keep.txt"]; file.Status != StatusDeleted {
		t.Fatalf("expected keep.txt to be deleted, got %#v", file)
	}
	if file := filesByPath["new.txt"]; file.Status != StatusRenamed || file.PreviousPath != "old.txt" {
		t.Fatalf("expected new.txt to be a rename from old.txt, got %#v", file)
	}
	for path, want := range map[string]LineChanges{
		"alpha.txt":   {Additions: 1, Deletions: 1},
		"tracked.txt": {Additions: 1},
		"scratch.txt": {Additions: 2},
		"keep.txt":    {Deletions: 1},
		"new.txt":     {},
	} {
		if got := filesByPath[path].LineChanges; got != want {
			t.Errorf("%s line changes = %+v, want %+v", path, got, want)
		}
	}
}

func TestReadFileDiffUsesSelectedBaseRef(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	service := NewService(repoRoot, ".")

	diff, err := service.ReadFileDiff(context.Background(), "alpha.txt", StatusModified, "", "main")
	if err != nil {
		t.Fatalf("ReadFileDiff returned error: %v", err)
	}

	if diff.Mode != ComparisonModeBranch {
		t.Fatalf("expected branch mode, got %q", diff.Mode)
	}
	if diff.BaseRef != "main" {
		t.Fatalf("expected base ref main, got %q", diff.BaseRef)
	}
	if !strings.Contains(diff.Before.Contents, "alpha base") {
		t.Fatalf("expected before contents from main, got %q", diff.Before.Contents)
	}
	if !strings.Contains(diff.After.Contents, "alpha worktree") {
		t.Fatalf("expected after contents from worktree, got %q", diff.After.Contents)
	}
}

func TestReadFileDiffHandlesUntrackedAddedFileWithoutIndexVersion(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	service := NewService(repoRoot, ".")

	diff, err := service.ReadFileDiff(context.Background(), "scratch.txt", StatusAdded, "", "HEAD")
	if err != nil {
		t.Fatalf("ReadFileDiff returned error: %v", err)
	}

	if diff.StagedAfter != nil {
		t.Fatalf("expected no staged index version for untracked file, got %#v", diff.StagedAfter)
	}
	if diff.Before.Contents != "" {
		t.Fatalf("expected empty before contents for added file, got %q", diff.Before.Contents)
	}
	if !strings.Contains(diff.After.Contents, "untracked file") {
		t.Fatalf("expected worktree contents for untracked file, got %q", diff.After.Contents)
	}
}

func TestReadFileDiffIncludesStagedIndexVersion(t *testing.T) {
	t.Parallel()

	repoRoot := t.TempDir()
	runGit(t, repoRoot, "init")
	runGit(t, repoRoot, "checkout", "-b", "main")
	runGit(t, repoRoot, "config", "user.email", "diffx@example.com")
	runGit(t, repoRoot, "config", "user.name", "Diffx Tests")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "one\ntwo\nthree\nfour\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "base commit")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "one\nTWO\nthree\nFOUR\n")
	writeFile(
		t,
		filepath.Join(repoRoot, "stage.patch"),
		"diff --git a/notes.txt b/notes.txt\n"+
			"--- a/notes.txt\n"+
			"+++ b/notes.txt\n"+
			"@@ -2 +2 @@\n"+
			"-two\n"+
			"+TWO\n",
	)
	runGit(t, repoRoot, "apply", "--cached", "--unidiff-zero", "stage.patch")

	service := NewService(repoRoot, ".")
	diff, err := service.ReadFileDiff(context.Background(), "notes.txt", StatusModified, "", "HEAD")
	if err != nil {
		t.Fatalf("ReadFileDiff returned error: %v", err)
	}

	if diff.StagedAfter == nil {
		t.Fatal("expected staged index version")
	}
	if !strings.Contains(diff.StagedAfter.Contents, "TWO") {
		t.Fatalf("expected staged version to include staged hunk, got %q", diff.StagedAfter.Contents)
	}
	if strings.Contains(diff.StagedAfter.Contents, "FOUR") {
		t.Fatalf("expected staged version to exclude unstaged hunk, got %q", diff.StagedAfter.Contents)
	}
	if !strings.Contains(diff.After.Contents, "FOUR") {
		t.Fatalf("expected worktree version to include unstaged hunk, got %q", diff.After.Contents)
	}
}

func TestListChangedFilesIncludesInitialDiffForFirstVisibleFile(t *testing.T) {
	t.Parallel()

	repoRoot := createComparisonRepo(t)
	service := NewService(repoRoot, ".")

	result, err := service.ListChangedFiles(context.Background(), "HEAD")
	if err != nil {
		t.Fatalf("ListChangedFiles returned error: %v", err)
	}

	if len(result.Files) == 0 {
		t.Fatal("expected changed files")
	}
	if result.InitialDiff == nil {
		t.Fatal("expected initial diff to be populated")
	}
	if len(result.Diffs) != len(result.Files) {
		t.Fatalf("expected one diff per changed file, got %d diffs for %d files", len(result.Diffs), len(result.Files))
	}
	if result.InitialDiff.Path != result.Files[0].Path {
		t.Fatalf("expected initial diff for %q, got %q", result.Files[0].Path, result.InitialDiff.Path)
	}
	if result.Diffs[0].Path != result.Files[0].Path {
		t.Fatalf("expected first eager diff for %q, got %q", result.Files[0].Path, result.Diffs[0].Path)
	}
	if result.InitialDiff.Status != result.Files[0].Status {
		t.Fatalf("expected initial diff status %q, got %q", result.Files[0].Status, result.InitialDiff.Status)
	}
}

func createComparisonRepo(t *testing.T) string {
	t.Helper()

	repoRoot := t.TempDir()
	runGit(t, repoRoot, "init")
	runGit(t, repoRoot, "checkout", "-b", "main")
	runGit(t, repoRoot, "config", "user.email", "diffx@example.com")
	runGit(t, repoRoot, "config", "user.name", "Diffx Tests")

	writeFile(t, filepath.Join(repoRoot, "alpha.txt"), "alpha base\n")
	writeFile(t, filepath.Join(repoRoot, "old.txt"), "rename me\n")
	writeFile(t, filepath.Join(repoRoot, "keep.txt"), "delete me\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "base commit")

	runGit(t, repoRoot, "checkout", "-b", "feature")

	writeFile(t, filepath.Join(repoRoot, "alpha.txt"), "alpha branch\n")
	runGit(t, repoRoot, "mv", "old.txt", "new.txt")
	if err := os.Remove(filepath.Join(repoRoot, "keep.txt")); err != nil {
		t.Fatalf("remove keep.txt: %v", err)
	}
	writeFile(t, filepath.Join(repoRoot, "tracked.txt"), "tracked branch file\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "feature commit")

	writeFile(t, filepath.Join(repoRoot, "alpha.txt"), "alpha worktree\n")
	writeFile(t, filepath.Join(repoRoot, "scratch.txt"), "untracked file\n")

	return repoRoot
}

func createServiceTestRepo(t *testing.T) string {
	t.Helper()

	repoRoot := t.TempDir()
	runGit(t, repoRoot, "init")
	runGit(t, repoRoot, "checkout", "-b", "main")
	runGit(t, repoRoot, "config", "user.email", "diffx@example.com")
	runGit(t, repoRoot, "config", "user.name", "Diffx Tests")

	writeFile(t, filepath.Join(repoRoot, "notes.txt"), "base\n")
	runGit(t, repoRoot, "add", "notes.txt")
	runGit(t, repoRoot, "commit", "-m", "initial commit")

	return repoRoot
}

func createPullRequestObjectRepo(t *testing.T) (string, PullRequestRefs) {
	t.Helper()

	repoRoot := t.TempDir()
	runGit(t, repoRoot, "init")
	runGit(t, repoRoot, "checkout", "-b", "main")
	runGit(t, repoRoot, "config", "user.email", "diffx@example.com")
	runGit(t, repoRoot, "config", "user.name", "Diffx Tests")

	if err := os.MkdirAll(filepath.Join(repoRoot, "frontend"), 0o755); err != nil {
		t.Fatalf("mkdir frontend: %v", err)
	}
	writeFile(t, filepath.Join(repoRoot, "frontend", "app.tsx"), "export const app = 'base'\n")
	writeFile(t, filepath.Join(repoRoot, "outside.txt"), "outside base\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "base")

	runGit(t, repoRoot, "checkout", "-b", "feature/pr")
	writeFile(t, filepath.Join(repoRoot, "frontend", "app.tsx"), "export const app = 'feature'\n")
	writeFile(t, filepath.Join(repoRoot, "outside.txt"), "outside feature\n")
	runGit(t, repoRoot, "add", ".")
	runGit(t, repoRoot, "commit", "-m", "feature")
	headSHA := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))

	runGit(t, repoRoot, "checkout", "main")
	writeFile(t, filepath.Join(repoRoot, "base-only.txt"), "base tip only\n")
	runGit(t, repoRoot, "add", "base-only.txt")
	runGit(t, repoRoot, "commit", "-m", "base tip")
	baseSHA := strings.TrimSpace(runGitOutput(t, repoRoot, "rev-parse", "HEAD"))

	runGit(t, repoRoot, "update-ref", "refs/diffx/pr/42/base", baseSHA)
	runGit(t, repoRoot, "update-ref", "refs/diffx/pr/42/head", headSHA)

	return repoRoot, PullRequestRefs{
		Number:      42,
		BaseRefName: "main",
		BaseSHA:     baseSHA,
		HeadRefName: "feature/pr",
		HeadSHA:     headSHA,
	}
}

func writeFile(t *testing.T, path string, contents string) {
	t.Helper()

	if err := os.WriteFile(path, []byte(contents), 0o644); err != nil {
		t.Fatalf("write %s: %v", path, err)
	}
}

func runGit(t *testing.T, dir string, args ...string) {
	t.Helper()

	runGitWithEnv(t, dir, nil, args...)
}

func runGitWithEnv(t *testing.T, dir string, env []string, args ...string) {
	t.Helper()

	cmd := exec.Command("git", args...)
	cmd.Dir = dir
	if len(env) > 0 {
		cmd.Env = append(os.Environ(), env...)
	}
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("git %v failed: %v\n%s", args, err, string(output))
	}
}
