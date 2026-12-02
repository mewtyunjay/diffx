# diffx

A local Git diff review app with a browser UI. Review changes, switch comparison branches, stage and unstage files, and create commits.

## Install

Prebuilt binaries are published for each release:

| Platform | x86-64 (Intel/AMD) | ARM64 |
| --- | --- | --- |
| macOS | ✅ | ✅ Apple silicon |
| Linux | ✅ | ✅ |
| Windows | Not yet | Not yet |

**Install script** (macOS and Linux): detects your OS and CPU and picks the right binary.

```sh
curl -fsSL https://github.com/mewtyunjay/diffx/releases/latest/download/install.sh | bash
```

**Homebrew** (macOS):

```sh
brew install mewtyunjay/tap/diffx
```

The install script downloads the archive for your platform, verifies its SHA-256 checksum, and installs it to `~/.local/bin/diffx`. If that directory is missing from your `PATH`, it prints the command to add it. It never edits shell configuration or sets up coding agents.

You need Git and a browser.

<details>
<summary>Manual download for your platform</summary>

Each release publishes one archive per platform, plus `SHA256SUMS.txt`. Run `uname -sm` to see which one you need:

| `uname -sm` | Platform | Archive |
| --- | --- | --- |
| `Darwin arm64` | macOS, Apple silicon | [`diffx_darwin_arm64.tar.gz`](https://github.com/mewtyunjay/diffx/releases/latest/download/diffx_darwin_arm64.tar.gz) |
| `Darwin x86_64` | macOS, Intel | [`diffx_darwin_x86_64.tar.gz`](https://github.com/mewtyunjay/diffx/releases/latest/download/diffx_darwin_x86_64.tar.gz) |
| `Linux aarch64` | Linux, ARM64 | [`diffx_linux_arm64.tar.gz`](https://github.com/mewtyunjay/diffx/releases/latest/download/diffx_linux_arm64.tar.gz) |
| `Linux x86_64` | Linux, x86-64 | [`diffx_linux_x86_64.tar.gz`](https://github.com/mewtyunjay/diffx/releases/latest/download/diffx_linux_x86_64.tar.gz) |

To download, verify, and install the archive for the current machine:

```sh
os=$(uname -s | tr '[:upper:]' '[:lower:]')
arch=$(uname -m); [ "$arch" = aarch64 ] && arch=arm64
asset="diffx_${os}_${arch}.tar.gz"
base=https://github.com/mewtyunjay/diffx/releases/latest/download

curl -fsSL -O "$base/$asset" -O "$base/SHA256SUMS.txt"
grep " $asset\$" SHA256SUMS.txt | shasum -a 256 -c -   # on Linux without shasum: sha256sum -c -
tar -xzf "$asset" diffx
mkdir -p ~/.local/bin && mv diffx ~/.local/bin/
```

</details>

## Use

```sh
cd /path/to/your/repository
diffx
```

Diffx starts a local server on `127.0.0.1:8080` and opens your browser. If that port is busy, it picks the next free port. It uses your terminal's current directory, including when you start inside a repository subfolder. Press **Ctrl+C** to stop it.

```sh
diffx /path/to/repository     # choose a different directory
diffx --no-browser            # print the URL without opening it
diffx -p 9000                 # use exactly this port
diffx --font "Berkeley Mono"  # try this code font before the default
diffx --debug                 # also print diagnostics to the terminal
diffx --version               # show the installed version
```

Settings are stored in `~/.diffx/config.json` and survive upgrades.

### Review with a coding agent

```sh
diffx review                       # open a review and wait for your feedback
diffx review --review-timeout 1h   # wait up to an hour (default 30m, 0 waits forever)
diffx setup                        # install the Diffx review skill for your coding agents
diffx setup --list-agents          # show supported agents (Claude Code, Codex, Cursor, OpenCode, ...)
```

`diffx review` opens the same UI. When you submit your annotations, it prints them to stdout, so an agent that started it can act on your feedback. `diffx setup` installs a skill that lets coding agents start this review flow.

## Troubleshooting

Diffx writes private daily JSON logs to `~/.diffx/logs/`. They include startup and shutdown, API requests and timings, Git and GitHub CLI failures, file watcher errors, and AI provider diagnostics. To follow today's log or also print diagnostics to your terminal:

```sh
tail -f "$HOME/.diffx/logs/diffx-$(date -u +%F).jsonl"
diffx --debug
```

Diffx deletes log files older than 30 days at startup and once an hour while running. Logs can contain repository paths, branch names, and error details. Inspect them before sharing.

## Upgrade or choose a version

Rerun the install command, or run `brew upgrade diffx` if you installed with Homebrew.

To pin a release (replace the example tag with a [published version](https://github.com/mewtyunjay/diffx/releases)):

```sh
curl -fsSL https://github.com/mewtyunjay/diffx/releases/download/v0.2.13/install.sh | bash -s -- --version v0.2.13
```

To choose a writable install directory:

```sh
curl -fsSL https://github.com/mewtyunjay/diffx/releases/latest/download/install.sh | env INSTALL_DIR="$HOME/bin" bash
```

To uninstall, remove the executable from the install directory, or run `brew uninstall diffx`. Remove `~/.diffx` separately only if you also want to delete your settings and logs.

## Development

<details>
<summary>Developer commands: build from source and run checks</summary>

You need the Go version in [`go.mod`](go.mod), Bun 1.4.4 or later, and Git. Run commands from the repository root. `make help` lists every target.

| Command | What it does |
| --- | --- |
| `make dev` | Serve the API and the Bun frontend dev server with hot reload (`go run ./cmd/diffx --dev`) |
| `go run ./cmd/diffx [path]` | Serve the built frontend and API, optionally scoped to a folder |
| `make check` | Run all frontend (`bun fmt --check`, `bun lint`, `bun check -b`, `bun test`) and Go (`gofmt`, `go vet`, `go test -race`) checks in parallel |
| `make check-frontend` / `make check-go` | Run the checks for one stack |
| `make test` | Run only the frontend and Go (`-race`) unit tests |
| `make fmt` | Format frontend and Go sources |
| `make build` | Build the embedded frontend and a native `./diffx` binary |
| `make install` | Build and install to `~/.local/bin/diffx` (override with `INSTALL_DIR=...`) |

See [AGENTS.md](AGENTS.md) for repository conventions.

</details>
