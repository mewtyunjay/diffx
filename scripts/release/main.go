package main

import (
	"bufio"
	"bytes"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const releaseUsageText = "Usage: go run ./scripts/release <patch|minor|major|x.y.z> [--yes] [--dry-run] [--no-watch] [--remote origin] [--skip-checks] [--allow-dirty] [--allow-non-main] [--allow-unsynced] [--skip-fetch-tags]"

const maxPreviewCommits = 20

func main() {
	if err := runRelease(os.Args[1:], os.Stdout, os.Stderr); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			return
		}
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

type releaseConfig struct {
	yes           bool
	dryRun        bool
	noWatch       bool
	remote        string
	skipChecks    bool
	allowDirty    bool
	allowNonMain  bool
	allowUnsynced bool
	skipFetchTags bool
}

func runRelease(args []string, stdout, stderr io.Writer) error {
	cfg, versionArg, err := parseReleaseConfig(args, stderr)
	if err != nil {
		return err
	}

	if _, err := exec.LookPath("git"); err != nil {
		return fmt.Errorf("git is required: %w", err)
	}

	repoRoot, err := runGit("rev-parse", "--show-toplevel")
	if err != nil {
		return fmt.Errorf("not inside a git repository: %w", err)
	}

	branch, err := runGit("rev-parse", "--abbrev-ref", "HEAD")
	if err != nil {
		return err
	}
	if !cfg.dryRun && branch != "main" && !cfg.allowNonMain {
		return fmt.Errorf("release must run from branch main (current: %s). Use --allow-non-main to override", branch)
	}

	if !cfg.dryRun && !cfg.allowDirty {
		status, err := runGit("status", "--porcelain")
		if err != nil {
			return err
		}
		if strings.TrimSpace(status) != "" {
			return errors.New("working tree is not clean. Commit or stash changes, or use --allow-dirty")
		}
	}

	if !cfg.dryRun && !cfg.skipFetchTags {
		fmt.Fprintf(stdout, "release: fetching tags and %s from %s...\n", branch, cfg.remote)
		if _, err := runGit("fetch", "--tags", cfg.remote, branch); err != nil {
			return err
		}
	}

	if !cfg.dryRun && !cfg.allowUnsynced && !cfg.skipFetchTags {
		if err := verifySyncedWithRemote(cfg.remote, branch); err != nil {
			return err
		}
	}

	tags, err := listSemverTags()
	if err != nil {
		return err
	}
	prevTag, err := latestTag(tags)
	if err != nil {
		return err
	}

	tag, err := resolveReleaseTag(versionArg, tags)
	if err != nil {
		return err
	}

	exists, err := gitTagExists(tag)
	if err != nil {
		return err
	}
	if exists {
		return fmt.Errorf("tag %s already exists", tag)
	}

	fmt.Fprintf(stdout, "release: repository: %s\n", repoRoot)
	fmt.Fprintf(stdout, "release: branch: %s\n", branch)
	if prevTag != "" {
		fmt.Fprintf(stdout, "release: previous tag: %s\n", prevTag)
	}
	fmt.Fprintf(stdout, "release: next tag: %s\n", tag)
	fmt.Fprintf(stdout, "release: remote: %s\n", cfg.remote)

	printCommitPreview(stdout, prevTag)

	if cfg.dryRun {
		fmt.Fprintf(stdout, "\nrelease: dry-run, would execute:\n")
		if !cfg.skipChecks {
			fmt.Fprintf(stdout, "  bash scripts/check.sh\n")
		}
		fmt.Fprintf(stdout, "  git tag -a %s -m \"Release %s\"\n", tag, tag)
		fmt.Fprintf(stdout, "  git push %s %s\n", cfg.remote, tag)
		return nil
	}

	if !cfg.skipChecks {
		fmt.Fprintln(stdout, "\nrelease: running scripts/check.sh before tagging...")
		if err := runPreReleaseChecks(repoRoot, stdout, stderr); err != nil {
			return fmt.Errorf("pre-release checks failed (pass --skip-checks to override): %w", err)
		}
	}

	if !cfg.yes {
		confirmed, err := confirmRelease(stdout, tag)
		if err != nil {
			return err
		}
		if !confirmed {
			return errors.New("release cancelled")
		}
	}

	if _, err := runGit("tag", "-a", tag, "-m", "Release "+tag); err != nil {
		return err
	}
	if _, err := runGit("push", cfg.remote, tag); err != nil {
		return err
	}

	fmt.Fprintf(stdout, "release: created and pushed %s\n", tag)
	if cfg.noWatch {
		fmt.Fprintln(stdout, "release: GitHub Actions will run CI and publish release assets.")
		return nil
	}

	return watchReleaseWorkflow(repoRoot, tag, stdout, stderr)
}

func parseReleaseConfig(args []string, stderr io.Writer) (releaseConfig, string, error) {
	cfg := releaseConfig{
		remote: "origin",
	}

	versionArgs := make([]string, 0, 1)

	for index := 0; index < len(args); index++ {
		arg := args[index]

		switch {
		case arg == "--yes" || arg == "-y":
			cfg.yes = true
		case arg == "--dry-run":
			cfg.dryRun = true
		case arg == "--no-watch":
			cfg.noWatch = true
		case arg == "--skip-checks":
			cfg.skipChecks = true
		case arg == "--allow-dirty":
			cfg.allowDirty = true
		case arg == "--allow-non-main":
			cfg.allowNonMain = true
		case arg == "--allow-unsynced":
			cfg.allowUnsynced = true
		case arg == "--skip-fetch-tags":
			cfg.skipFetchTags = true
		case arg == "--remote":
			if index+1 >= len(args) {
				return releaseConfig{}, "", errors.New("missing value for --remote")
			}
			index++
			cfg.remote = strings.TrimSpace(args[index])
		case strings.HasPrefix(arg, "--remote="):
			cfg.remote = strings.TrimSpace(strings.TrimPrefix(arg, "--remote="))
		case arg == "-h" || arg == "--help":
			fmt.Fprintln(stderr, releaseUsageText)
			return releaseConfig{}, "", flag.ErrHelp
		case strings.HasPrefix(arg, "-"):
			fmt.Fprintln(stderr, releaseUsageText)
			return releaseConfig{}, "", fmt.Errorf("unknown flag: %s", arg)
		default:
			versionArgs = append(versionArgs, arg)
		}
	}

	if cfg.remote == "" {
		return releaseConfig{}, "", errors.New("remote must not be empty")
	}
	if len(versionArgs) != 1 {
		fmt.Fprintln(stderr, releaseUsageText)
		return releaseConfig{}, "", errors.New("expected exactly one release version argument: patch, minor, major, or x.y.z")
	}

	return cfg, versionArgs[0], nil
}

func verifySyncedWithRemote(remote, branch string) error {
	headSHA, err := runGit("rev-parse", "HEAD")
	if err != nil {
		return err
	}
	remoteRef := fmt.Sprintf("refs/remotes/%s/%s", remote, branch)
	remoteSHA, err := runGit("rev-parse", remoteRef)
	if err != nil {
		return fmt.Errorf("could not resolve %s/%s (use --allow-unsynced to override): %w", remote, branch, err)
	}
	if headSHA != remoteSHA {
		return fmt.Errorf("HEAD (%s) does not match %s/%s (%s). Pull or push first, or use --allow-unsynced", shortSHA(headSHA), remote, branch, shortSHA(remoteSHA))
	}
	return nil
}

func shortSHA(sha string) string {
	if len(sha) > 7 {
		return sha[:7]
	}
	return sha
}

func printCommitPreview(stdout io.Writer, prevTag string) {
	revRange := "HEAD"
	header := "commits in this release:"
	if prevTag != "" {
		revRange = prevTag + "..HEAD"
		header = fmt.Sprintf("commits since %s:", prevTag)
	}

	logOutput, err := runGit("log", "--oneline", "--no-decorate", revRange)
	if err != nil {
		return
	}
	lines := formatCommitPreview(logOutput, maxPreviewCommits)
	if len(lines) == 0 {
		fmt.Fprintf(stdout, "\nrelease: warning: no new commits since %s\n", prevTag)
		return
	}

	fmt.Fprintf(stdout, "\nrelease: %s\n", header)
	for _, line := range lines {
		fmt.Fprintf(stdout, "  %s\n", line)
	}
}

func formatCommitPreview(logOutput string, limit int) []string {
	trimmed := strings.TrimSpace(logOutput)
	if trimmed == "" {
		return nil
	}
	raw := strings.Split(trimmed, "\n")
	if limit <= 0 || len(raw) <= limit {
		return raw
	}
	result := make([]string, 0, limit+1)
	result = append(result, raw[:limit]...)
	result = append(result, fmt.Sprintf("... and %d more commits", len(raw)-limit))
	return result
}

func runPreReleaseChecks(repoRoot string, stdout, stderr io.Writer) error {
	checkScript := filepath.Join(repoRoot, "scripts", "check.sh")
	command := exec.Command("bash", checkScript)
	command.Dir = repoRoot
	command.Stdout = stdout
	command.Stderr = stderr
	return command.Run()
}

func watchReleaseWorkflow(repoRoot, tag string, stdout, stderr io.Writer) error {
	if _, err := exec.LookPath("gh"); err != nil {
		fmt.Fprintln(stdout, "release: GitHub Actions will run CI and publish release assets (install `gh` to watch live).")
		return nil
	}

	fmt.Fprintf(stdout, "release: waiting for Release workflow for %s...\n", tag)
	runID, err := waitForReleaseRunID(repoRoot, tag)
	if err != nil {
		fmt.Fprintf(stderr, "release: warning: could not attach to GitHub Actions run (%v). Check with `gh run watch`.\n", err)
		return nil
	}

	fmt.Fprintf(stdout, "release: watching workflow run %s...\n", runID)
	watchCmd := exec.Command("gh", "run", "watch", runID, "--exit-status")
	watchCmd.Dir = repoRoot
	watchCmd.Stdout = stdout
	watchCmd.Stderr = stderr
	return watchCmd.Run()
}

func waitForReleaseRunID(repoRoot, tag string) (string, error) {
	deadline := time.Now().Add(20 * time.Second)
	for {
		cmd := exec.Command(
			"gh", "run", "list",
			"--workflow", "release.yml",
			"--branch", tag,
			"--limit", "1",
			"--json", "databaseId",
			"-q", ".[0].databaseId",
		)
		cmd.Dir = repoRoot
		output, err := cmd.Output()
		if err == nil {
			if runID := strings.TrimSpace(string(output)); runID != "" {
				return runID, nil
			}
		}

		if time.Now().After(deadline) {
			if err != nil {
				return "", err
			}
			return "", fmt.Errorf("timed out waiting for Release workflow on tag %s", tag)
		}
		time.Sleep(2 * time.Second)
	}
}

func confirmRelease(stdout io.Writer, tag string) (bool, error) {
	if !isInteractiveTerminal() {
		return false, errors.New("non-interactive terminal. Use --yes to confirm release creation")
	}

	fmt.Fprintf(stdout, "\nConfirm release %s? This will create and push the tag. [y/N]: ", tag)

	reader := bufio.NewReader(os.Stdin)
	response, err := reader.ReadString('\n')
	if err != nil {
		return false, err
	}

	switch strings.ToLower(strings.TrimSpace(response)) {
	case "y", "yes":
		return true, nil
	default:
		return false, nil
	}
}

func isInteractiveTerminal() bool {
	stdinInfo, err := os.Stdin.Stat()
	if err != nil {
		return false
	}
	stdoutInfo, err := os.Stdout.Stat()
	if err != nil {
		return false
	}

	return (stdinInfo.Mode()&os.ModeCharDevice) != 0 && (stdoutInfo.Mode()&os.ModeCharDevice) != 0
}

func gitTagExists(tag string) (bool, error) {
	output, err := runGit("tag", "-l", tag)
	if err != nil {
		return false, err
	}

	return strings.TrimSpace(output) == tag, nil
}

func listSemverTags() ([]string, error) {
	output, err := runGit("tag", "-l", "v*")
	if err != nil {
		return nil, err
	}

	all := strings.Split(strings.TrimSpace(output), "\n")
	valid := make([]string, 0, len(all))
	for _, tag := range all {
		tag = strings.TrimSpace(tag)
		if tag == "" {
			continue
		}
		if semverTagPattern.MatchString(tag) {
			valid = append(valid, tag)
		}
	}

	return valid, nil
}

func runGit(args ...string) (string, error) {
	command := exec.Command("git", args...)
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	command.Stdout = &stdout
	command.Stderr = &stderr

	if err := command.Run(); err != nil {
		errText := strings.TrimSpace(stderr.String())
		if errText != "" {
			return "", fmt.Errorf("git %s: %s", strings.Join(args, " "), errText)
		}
		return "", fmt.Errorf("git %s: %w", strings.Join(args, " "), err)
	}

	return strings.TrimSpace(stdout.String()), nil
}
