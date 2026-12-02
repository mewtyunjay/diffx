# Frontend

This directory contains the React UI for `diffx`, built and served with Bun.

## Commands

```sh
bun install
bun run dev     # Tailwind watcher + Bun dev server (dev.ts) on :5173
bun run build   # Tailwind CLI -> generated/tailwind.css, then bun build -> dist/
bun run lint
```

`bun run build` writes the production bundle to `frontend/dist/`. The Go server embeds that directory at build time.
