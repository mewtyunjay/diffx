# Repository Guidelines

## Project Structure & Module Organization

- `cmd/diffx/`: the Go application entrypoint. It resolves the target workspace and serves the embedded UI plus API.
- `internal/server/`: HTTP routing, JSON handlers, and SPA/static asset serving.
- `internal/gitstatus/`: git-aware backend logic for branches, changed files, and file diffs.
- `frontend/`: Vite + React 19 + TypeScript UI. App entry is `frontend/src/main.tsx`, with page composition in `frontend/src/App.tsx`.
- `frontend/src/components/`: shared UI and layout components. Low-level primitives live in `frontend/src/components/ui/`.
- `frontend/src/app/`: app-specific data and feature folders.
- `frontend/src/lib/`: reusable helpers.

## Local Development

Use the Go version in [go.mod](go.mod), Node.js 24 LTS with npm, and Git. Run commands from the repo root.

- For a clean build, run `go generate ./frontend` to install dependencies and bundle the frontend, then `go build ./cmd/diffx`. Use a local dependency directory for generation.
- `go run ./cmd/diffx --dev` serves the API and Vite with hot reload.
- `go run ./cmd/diffx` serves the built frontend and API. Pass a path such as `./frontend` to scope Diffx to that folder.

## Worktrees

- When `frontend/package.json` and `frontend/package-lock.json` match an existing checkout, symlink that checkout's installed `frontend/node_modules` into the worktree. Use a worktree-local install when either file differs.
- Use `--dev` for UI previews to skip the production bundle. For a production bundle with dependencies already available, run `npm --prefix frontend run build` and keep `frontend/dist` local to each worktree.
- Use a worktree-local dependency directory before running `npm ci` or `go generate ./frontend`. Generation runs `npm ci`, which removes existing dependency contents and can affect the shared install through a symlink.
- Diffx reuses a reachable Vite server on port `5173`. Before checking a UI change or capturing screenshots, verify that Vite is serving the intended worktree. Changing the Go port leaves the Vite port at `5173`.

## Coding Style & Naming Conventions
Frontend code uses TypeScript, JSX, and the flat ESLint config in `frontend/eslint.config.js`. Follow the existing style: 2-space indentation, no semicolons, PascalCase for React components (`SiteHeader.tsx`), and camelCase for helpers. Keep feature code near its UI entrypoint and prefer `@/` imports inside the frontend.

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
- Add frontend tests for non-trivial pure logic and custom hooks.
- Start with checks for the code you changed. Use `npm --prefix frontend run lint` and the frontend build for UI changes, and `go test` on affected packages for Go changes. [CI](.github/workflows/ci.yml) runs the clean build, lint, and the full Go and installer test suite.

## Commit & Pull Request Guidelines
Keep commits focused and use short, imperative subjects. Keep the PR diff easy to review by leaving unrelated changes and formatting out.

- In plain English, explain what changed, why, and how you verified it. Link the related issue when available.
- For every user-visible UI change, attach screenshots from the actual build. Use before-and-after screenshots when useful or a short recording for interactions.

## Configuration Notes
When `--dev` is passed, the Go server proxies frontend traffic to Vite and still serves `/api` itself on port `8080`. Keep local config changes out of commits unless they are required for all contributors.
