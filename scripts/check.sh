#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
TMP_LOG_DIR=""

cleanup() {
  if [[ -n "$TMP_LOG_DIR" && -d "$TMP_LOG_DIR" ]]; then
    rm -rf "$TMP_LOG_DIR"
  fi
}
trap cleanup EXIT

usage() {
  cat <<'TXT'
Run diffx repository checks in parallel.

Usage: bash scripts/check.sh [--frontend|--go|--test-only]
  --frontend   Run only frontend checks (bun fmt, lint, check, test)
  --go         Run only Go checks (gofmt, go vet, go test -race)
  --test-only  Run only unit test suites (bun test + go test -race)
TXT
}

ensure_embed_dist() {
  mkdir -p "$ROOT_DIR/frontend/dist"
  if [[ ! -f "$ROOT_DIR/frontend/dist/.keep" ]]; then
    touch "$ROOT_DIR/frontend/dist/.keep"
  fi
}

check_gofmt() {
  local unformatted
  unformatted="$(cd "$ROOT_DIR" && gofmt -l cmd internal scripts frontend/embed.go)"
  if [[ -n "$unformatted" ]]; then
    printf 'Go files need formatting (run make fmt):\n%s\n' "$unformatted"
    return 1
  fi
}

TASK_NAMES=()
TASK_PIDS=()
TASK_LOGS=()
TASK_STARTS=()

start_task() {
  local name="$1"
  shift
  local safe_name="${name//[^a-zA-Z0-9._-]/_}"
  local log_file="$TMP_LOG_DIR/${safe_name}.log"
  local start_ts
  start_ts="$(date +%s)"

  (
    set -euo pipefail
    "$@"
  ) >"$log_file" 2>&1 &

  TASK_NAMES+=("$name")
  TASK_PIDS+=("$!")
  TASK_LOGS+=("$log_file")
  TASK_STARTS+=("$start_ts")
}

wait_tasks() {
  local failed=0
  local i pid name log_file end_ts elapsed
  for ((i = 0; i < ${#TASK_PIDS[@]}; i++)); do
    pid="${TASK_PIDS[$i]}"
    name="${TASK_NAMES[$i]}"
    log_file="${TASK_LOGS[$i]}"
    if wait "$pid"; then
      end_ts="$(date +%s)"
      elapsed=$((end_ts - TASK_STARTS[i]))
      printf '  ✓ %-20s (%ss)\n' "$name" "$elapsed"
    else
      end_ts="$(date +%s)"
      elapsed=$((end_ts - TASK_STARTS[i]))
      printf '  ✗ %-20s (%ss)\n' "$name" "$elapsed"
      printf '    --- %s output ---\n' "$name"
      sed 's/^/    /' "$log_file"
      failed=1
    fi
  done

  TASK_NAMES=()
  TASK_PIDS=()
  TASK_LOGS=()
  TASK_STARTS=()
  return "$failed"
}

run_frontend_cmd() {
  (cd "$ROOT_DIR/frontend" && "$@")
}

run_go_cmd() {
  (cd "$ROOT_DIR" && "$@")
}

main() {
  local scope="all"
  local test_only=0

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --frontend) scope="frontend"; shift ;;
      --go) scope="go"; shift ;;
      --test-only) test_only=1; shift ;;
      -h|--help) usage; exit 0 ;;
      *) printf 'unknown option: %s\n' "$1" >&2; usage >&2; exit 2 ;;
    esac
  done

  TMP_LOG_DIR="$(mktemp -d "${TMPDIR:-/tmp}/diffx-check.XXXXXXXX")"
  local total_start
  total_start="$(date +%s)"

  if [[ "$scope" == "all" || "$scope" == "go" ]]; then
    ensure_embed_dist
  fi

  if [[ "$test_only" -eq 1 ]]; then
    printf 'Running tests (%s) in parallel...\n' "$scope"
    if [[ "$scope" == "all" || "$scope" == "frontend" ]]; then
      start_task "frontend:test" run_frontend_cmd bun test
    fi
    if [[ "$scope" == "all" || "$scope" == "go" ]]; then
      start_task "go:test" run_go_cmd go test -race -count=1 ./cmd/... ./internal/... ./scripts/...
    fi
  else
    printf 'Running checks (%s) in parallel...\n' "$scope"
    if [[ "$scope" == "all" || "$scope" == "frontend" ]]; then
      start_task "frontend:fmt" run_frontend_cmd bun fmt --check
      start_task "frontend:lint" run_frontend_cmd bun lint
      start_task "frontend:typecheck" run_frontend_cmd bun check -b
      start_task "frontend:test" run_frontend_cmd bun test
    fi
    if [[ "$scope" == "all" || "$scope" == "go" ]]; then
      start_task "go:fmt" check_gofmt
      start_task "go:vet" run_go_cmd go vet ./cmd/... ./internal/... ./scripts/...
      start_task "go:test" run_go_cmd go test -race -count=1 ./cmd/... ./internal/... ./scripts/...
    fi
  fi

  if wait_tasks; then
    local total_elapsed=$(($(date +%s) - total_start))
    printf 'All checks passed (%ss).\n' "$total_elapsed"
  else
    local total_elapsed=$(($(date +%s) - total_start))
    printf 'Checks failed (%ss).\n' "$total_elapsed" >&2
    exit 1
  fi
}

main "$@"
