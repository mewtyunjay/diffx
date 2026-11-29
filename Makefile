.PHONY: help check check-frontend check-go test fmt build install dev release release-patch release-minor release-major release-dry-run

INSTALL_DIR ?= $(HOME)/.local/bin

help:
	@echo "diffx developer targets:"
	@echo "  make check            Run all frontend + Go checks and unit tests in parallel"
	@echo "  make check-frontend   Run only frontend checks (bun fmt, lint, check, test)"
	@echo "  make check-go         Run only Go checks (gofmt, go vet, go test -race)"
	@echo "  make test             Run frontend + Go (-race) unit tests in parallel"
	@echo "  make fmt              Format frontend (bun fmt) and Go (gofmt)"
	@echo "  make build            Build embedded frontend and native ./diffx binary"
	@echo "  make install          Build and atomically install diffx to $(INSTALL_DIR)/diffx"
	@echo "  make dev              Run diffx with Vite hot reload (--dev)"
	@echo "  make release-patch    Tag and push next patch release (runs checks first)"
	@echo "  make release-minor    Tag and push next minor release (runs checks first)"
	@echo "  make release-major    Tag and push next major release (runs checks first)"
	@echo "  make release-dry-run  Preview next patch release without tagging"
	@echo "  make release V=0.3.0  Tag and push an explicit version (or V=patch|minor|major)"

check:
	@bash scripts/check.sh

check-frontend:
	@bash scripts/check.sh --frontend

check-go:
	@bash scripts/check.sh --go

test:
	@bash scripts/check.sh --test-only

fmt:
	@cd frontend && bun fmt
	@gofmt -w cmd internal scripts frontend/embed.go

build:
	@go generate ./frontend
	@CGO_ENABLED=0 go build -trimpath -o diffx ./cmd/diffx
	@echo "Built ./diffx"

install: build
	@mkdir -p "$(INSTALL_DIR)"
	@staged="$$(mktemp "$(INSTALL_DIR)/.diffx.XXXXXXXX")" && \
		cp diffx "$$staged" && \
		chmod 755 "$$staged" && \
		mv -f "$$staged" "$(INSTALL_DIR)/diffx"
	@echo "Installed $(INSTALL_DIR)/diffx"

dev:
	@go run ./cmd/diffx --dev

release:
	@if [ -z "$(V)" ]; then echo "Usage: make release V=<patch|minor|major|x.y.z>" >&2; exit 2; fi
	@go run ./scripts/release $(V)

release-patch:
	@go run ./scripts/release patch

release-minor:
	@go run ./scripts/release minor

release-major:
	@go run ./scripts/release major

release-dry-run:
	@go run ./scripts/release $(if $(V),$(V),patch) --dry-run
