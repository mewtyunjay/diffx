# Repository Guidelines

## Project Structure & Module Organization

- `cmd/diffx/`: the Go application entrypoint. It resolves the target workspace and serves the embedded UI plus API.
- `internal/server/`: HTTP routing, JSON handlers, and SPA/static asset serving.
- `internal/gitstatus/`: git-aware backend logic for branches, changed files, and file diffs.
- `frontend/`: React 19 + TypeScript UI, built and served entirely by Bun (Tailwind via `@tailwindcss/cli`). App entry is `frontend/src/main.tsx`, with page composition in `frontend/src/App.tsx`.
- `frontend/src/components/`: shared UI and layout components. Low-level primitives live in `frontend/src/components/ui/`.
- `frontend/src/app/`: app-specific data and feature folders.
- `frontend/src/lib/`: reusable helpers.

## diffx CLI

User-facing commands, documented in `README.md`. Keep the two in sync when flags change.

- `diffx [path]` serves the UI for the current directory (or `path`) on `127.0.0.1:8080` and opens the browser. The default port falls back to the next free port; an explicit `-p/--port` does not.
- Flags: `-a/--address`, `-p/--port`, `--no-browser`, `--font "<family>"`, `--debug`, `--dev`, `--version`.
- `diffx review [path] [--review-timeout 30m]` opens a review and prints submitted annotations to stdout for coding agents (`0` disables the timeout).
- `diffx setup [--yes] [--agents universal,claude,codex] [--copy] [--list-agents]` installs the Diffx review skill for coding agents.

## Local Development

Use the Go version in [go.mod](go.mod), Bun (v1.4.4+), and Git. Run commands from the repo root. `make help` lists every target.

- `make check` runs all frontend (`bun fmt --check`, `bun lint`, `bun check -b`, `bun test`) and Go (`gofmt`, `go vet`, `go test -race`) checks in parallel. Use `make check-frontend` or `make check-go` to run a single stack, or `make test` for unit tests only.
- `make fmt` formats both frontend (`bun fmt`) and Go (`gofmt`) sources.
- `make build` runs `go generate ./frontend` (which installs via `bun install --frozen-lockfile`, generates Tailwind CSS into `frontend/generated/`, and bundles with `bun build`) and builds `./diffx`.
- `make install` builds and atomically installs `diffx` to `~/.local/bin/diffx` (override with `INSTALL_DIR=...`).
- `make dev` (or `go run ./cmd/diffx --dev`) serves the API and the Bun frontend dev server (`frontend/dev.ts`) with hot reload.
- `go run ./cmd/diffx` serves the built frontend and API. Pass a path such as `./frontend` to scope Diffx to that folder.
- Releases are maintainer-only via `make release-patch` / `make release-minor` / `make release-major` (or `make release-dry-run`), which verify a clean, synced `main`, preview commits since the last tag, run `scripts/check.sh`, and push a `vX.Y.Z` tag.

## Worktrees

- When `frontend/package.json` and `frontend/bun.lock` match an existing checkout, symlink that checkout's installed `frontend/node_modules` into the worktree. Use a worktree-local install when either file differs.
- Use `--dev` for UI previews to skip the production bundle. For a production bundle with dependencies already available, run `cd frontend && bun run build` and keep `frontend/dist` local to each worktree.
- Use a worktree-local dependency directory before running `bun install` or `go generate ./frontend`, so installs do not mutate a shared symlinked `node_modules`.
- Diffx reuses a reachable frontend dev server on port `5173` (it probes `/__diffx_dev`). Before checking a UI change or capturing screenshots, verify that port `5173` is serving the intended worktree. Changing the Go port leaves the dev server port at `5173`.

## Design System

Read [DESIGN.md](DESIGN.md) before any UI change. Use its role tokens and `components/ui/` primitives; never add raw colors, Tailwind palette classes, arbitrary values, or one-off font sizes. If a value is missing, add a role token in `frontend/src/index.css` and document it in DESIGN.md. `bun lint` (Bun's built-in linter with the `@shadcn/lint` plugin) enforces this; after UI changes, run it and fix every error.

## Coding Style & Naming Conventions
Frontend code uses TypeScript, JSX, Bun's native formatter configured in `frontend/bunfig.toml` (2-space indentation, no semicolons, 100-char print width), and Bun's built-in linter configured in `frontend/.oxlintrc.json` (Bun reads the oxlint config format; no oxlint dependency). Use PascalCase for React components (`SiteHeader.tsx`) and camelCase for helpers. Keep feature code near its UI entrypoint and prefer `@/` imports inside the frontend.

Go code should stay `gofmt`-formatted, use standard mixedCaps names, and keep handlers small and explicit.

## Maintainability Rules
- Prefer cohesive files over large files. Use size limits as refactoring triggers, not absolute laws.
- Soft file size targets:
  - React component files (`*.tsx`): aim for under 250 lines.
  - TypeScript logic/helper files (`*.ts`): aim for under 300 lines.
  - Go files: aim for under 300 lines; review anything over 400 lines for splitting.
- If a file exceeds the target, split by responsibility, not arbitrarily. Do not create generic dump files like `utils.ts`, `helpers.ts`, `misc.ts`, or `misc.go`.

### TypeScript / React Practices
- Keep rendering, data fetching, and heavy data shaping separate. If a component does all three, extract a hook or a feature-local helper.
- Prefer feature-local code in `frontend/src/app/<feature>`; only move code into shared folders after a second real reuse.
- Keep non-UI helpers outside React components.
- Do not add `useMemo` or `useCallback` unless there is a clear performance or referential-stability reason.
- Prefer explicit state shapes and discriminated unions over many loosely-related booleans or optional fields.
- Break up a component when it has multiple async effects, several unrelated UI states, or large inline render branches.
- Prefer small presentational subcomponents over deeply nested JSX.

### Go Practices
- Keep HTTP handlers thin: parse input, validate, call a service, map errors, write the response.
- Split Go code by responsibility: entrypoint, HTTP routing, git command execution, and diff/file reading should stay in separate packages or files.
- Pass `context.Context` first for request-scoped work.
- Prefer concrete types; introduce interfaces only at real boundaries or when multiple implementations are needed.
- Wrap errors with context and translate them to HTTP responses only at the handler boundary.
- Avoid package-wide grab bags like `util.go`.

### Testing Expectations
- Add regression tests for bug fixes when feasible.
- Use table-driven tests for Go parsing, mapping, and status logic.
- Add frontend tests (`*.test.ts` / `*.test.tsx` run with `bun test`) for non-trivial pure logic and custom hooks.
- Start with checks for the code you changed: `make check-frontend` for UI changes, `make check-go` for Go changes, or `make check` for the full parallel suite. [CI](.github/workflows/ci.yml) runs path-filtered parallel frontend, Go (`-race`), and release/installer checks.

## Commit & Pull Request Guidelines
Keep commits focused and use short, imperative subjects. Keep the PR diff easy to review by leaving unrelated changes and formatting out.

- In plain English, explain what changed, why, and how you verified it. Link the related issue when available.
- For every user-visible UI change, attach screenshots from the actual build. Use before-and-after screenshots when useful or a short recording for interactions.
- When raising a PR, attach screenshots with the `gh` CLI (`gh pr create` / `gh pr edit --body`), not by driving a browser with computer use.

## Configuration Notes
When `--dev` is passed, the Go server proxies frontend traffic to the Bun dev server and still serves `/api` itself on port `8080`. Keep local config changes out of commits unless they are required for all contributors.
