package main

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var semverTagPattern = regexp.MustCompile(`^v([0-9]+)\.([0-9]+)\.([0-9]+)$`)

func parseReleaseTag(versionArg string) (string, error) {
	normalized := strings.TrimSpace(versionArg)
	normalized = strings.TrimPrefix(normalized, "v")

	var parts []string
	switch {
	case strings.Count(normalized, "/") == 2:
		parts = strings.Split(normalized, "/")
	case strings.Count(normalized, ".") == 2:
		parts = strings.Split(normalized, ".")
	default:
		return "", fmt.Errorf("invalid version %q. Expected patch, minor, major, or x.y.z", versionArg)
	}

	if len(parts) != 3 {
		return "", fmt.Errorf("invalid version %q. Expected patch, minor, major, or x.y.z", versionArg)
	}

	values := make([]int, 3)
	for index, part := range parts {
		value, err := strconv.Atoi(part)
		if err != nil || value < 0 {
			return "", fmt.Errorf("invalid version component %q in %q", part, versionArg)
		}
		values[index] = value
	}

	return fmt.Sprintf("v%d.%d.%d", values[0], values[1], values[2]), nil
}

func resolveReleaseTag(versionArg string, tags []string) (string, error) {
	normalized := strings.TrimSpace(strings.ToLower(versionArg))
	switch normalized {
	case "major", "minor", "patch":
		return nextTagForBump(tags, normalized)
	default:
		return parseReleaseTag(versionArg)
	}
}

func nextTagForBump(tags []string, bump string) (string, error) {
	major, minor, patch, _, err := latestVersion(tags)
	if err != nil {
		return "", err
	}

	switch bump {
	case "major":
		major++
		minor = 0
		patch = 0
	case "minor":
		minor++
		patch = 0
	case "patch":
		patch++
	default:
		return "", fmt.Errorf("invalid bump type %q", bump)
	}

	return fmt.Sprintf("v%d.%d.%d", major, minor, patch), nil
}

func latestTag(tags []string) (string, error) {
	major, minor, patch, found, err := latestVersion(tags)
	if err != nil || !found {
		return "", err
	}
	return fmt.Sprintf("v%d.%d.%d", major, minor, patch), nil
}

func latestVersion(tags []string) (int, int, int, bool, error) {
	if len(tags) == 0 {
		return 0, 0, 0, false, nil
	}

	bestMajor := -1
	bestMinor := -1
	bestPatch := -1

	for _, tag := range tags {
		match := semverTagPattern.FindStringSubmatch(tag)
		if len(match) != 4 {
			continue
		}

		major, err := strconv.Atoi(match[1])
		if err != nil {
			return 0, 0, 0, false, err
		}
		minor, err := strconv.Atoi(match[2])
		if err != nil {
			return 0, 0, 0, false, err
		}
		patch, err := strconv.Atoi(match[3])
		if err != nil {
			return 0, 0, 0, false, err
		}

		if major > bestMajor ||
			(major == bestMajor && minor > bestMinor) ||
			(major == bestMajor && minor == bestMinor && patch > bestPatch) {
			bestMajor = major
			bestMinor = minor
			bestPatch = patch
		}
	}

	if bestMajor < 0 {
		return 0, 0, 0, false, nil
	}

	return bestMajor, bestMinor, bestPatch, true, nil
}
