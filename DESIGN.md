# Diffx Design System

Read this before any UI change. Extracted from the shipped app: it describes what exists, not a redesign.

Diffx is a dense, dark, keyboard-first code review tool. Warm near-black neutrals, one blue accent, gruvbox diff colors. Quiet chrome, the diff is the hero.

## Rules

1. Use role tokens, never raw values. No hex, `oklch()`, `rgb()` or Tailwind palette classes (`bg-amber-500`, `text-zinc-400`) in components.
2. No arbitrary values (`p-[13px]`, `text-[11px]`, `bg-[var(--x)]`). If a value is missing, add a role to `frontend/src/index.css` and register it in `@theme inline`.
3. Use the primitives in `frontend/src/components/ui/` before raw HTML. No plain `<button>` where `Button` fits.
4. Use the `type-*` classes for text styles. Do not invent font sizes.
5. Dark only. `main.tsx` forces `.dark`; do not add `dark:` modifiers for new code, the tokens already are dark.

## Tokens

All tokens live in `frontend/src/index.css`.

**Primitives** are Tailwind's palette (`--color-taupe-*`, `--color-sky-*`, ...). Only role tokens in `:root` may reference them.

**Roles** are what components use. Each is a Tailwind color utility (`bg-<role>`, `text-<role>`, `border-<role>`).

### Neutrals and accent

| Role | Value | Use for |
| --- | --- | --- |
| `background` | taupe-950 `oklch(0.147 0.004 49.3)` | App and diff pane background |
| `foreground` | taupe-50 `oklch(0.986 0.002 67.8)` | Primary text |
| `card`, `popover`, `sidebar` | taupe-900 `oklch(0.214 0.009 43.1)` | Raised panels, menus, sidebar |
| `muted`, `accent`, `sidebar-accent` | taupe-800 `oklch(0.268 0.011 36.5)` | Quiet fills, hover backgrounds |
| `muted-foreground` | taupe-400 `oklch(0.714 0.014 41.2)` | Secondary text, metadata |
| `primary` | sky-800 `oklch(0.443 0.11 240.79)` | Primary actions, links, focus accents |
| `sidebar-primary` | sky-500 `oklch(0.685 0.169 237.323)` | Accent icons and labels in the sidebar |
| `primary-soft` | primary at 12% | Selected rows, accent chip and hover fills |
| `destructive` | red-400 `oklch(0.704 0.191 22.216)` | Destructive actions (buttons, confirms) |
| `border` | white at 10% | Default borders |
| `input` | white at 15% | Field borders |
| `ring` | taupe-500 `oklch(0.547 0.021 43.1)` | Focus rings |
| `surface-sidebar-hover` | sidebar-accent at 36% | Hover on sidebar rows |
| `surface-sidebar-accent` | sidebar-accent at 60% | Emphasized sidebar tiles |
| `overlay` | black at 55% | Modal backdrop |
| `image-backdrop` | white | Behind rendered image previews (transparent images) |

CSS-only surfaces (used through the `.surface-*` classes): `surface-elevated`, `surface-field`, `surface-field-quiet`, `surface-hover`, `surface-panel-strong`, `border-subtle`, `border-strong`, `shadow-elevated` (menus, popovers), `shadow-floating` (diff overlays).

### Status

Each status has three roles: text (`text-success`), fill (`bg-success-soft`, 10%) and border (`border-success-border`, 25%). Use all three together for pills and banners.

| Status | Text | Meaning |
| --- | --- | --- |
| `success` | emerald-300 | Approved, checks passed, ready, open PR |
| `warning` | amber-300 | Pending, review required, unavailable, local notices |
| `danger` | rose-300 | Changes requested, failed checks, closed PR |
| `merged` | violet-300 | Merged PR |

`danger` is for status. `destructive` is for actions.

### Git file status dots

`file-modified` (amber-400), `file-added` (emerald-400), `file-deleted` (rose-400), `file-renamed` (sky-400), `file-conflicted` (violet-400). Only for file-tree indicators.

### Diff

`diff-add` `#b8bb26` and `diff-delete` `#fb4934` match the gruvbox-dark-hard syntax theme. `diff-add-soft` (14%), `diff-add-soft-hover` (20%) and `diff-add-border` (35%) style the staged toggle. Diff pane internals live in `frontend/src/components/diff/diff-pane-theme.css`.

## Typography

Fonts: Instrument Sans (UI), JetBrains Mono (code, overridable with `--font`).

| Class | Size / line height | Use for |
| --- | --- | --- |
| `type-title` | 18px / 1.25, 600 | Pane and dialog titles |
| `type-body` | 16px / 1.5 | Long-form text |
| `type-meta` | 14px / 1.35 | Default UI text: rows, labels, banners |
| `type-section-label` | 12px / 1.15, 500, tracked | Section headings in panels |
| `type-overline` | 12px uppercase, tracked | Eyebrow labels |
| `type-mono-meta` | 12px mono | Hashes, branch names, paths |
| `text-2xs` | 11px | Keyboard hints, tiny badges |
| `type-data` | tabular numbers | Counts, line numbers, stats |

Markdown content uses `.markdown-body`.

## Spacing, radius, motion

- Spacing: Tailwind's 4px scale only (`gap-1`, `px-2`, `py-1.5`).
- Radius: `rounded-sm` for chips and pills, `rounded-md` for buttons and rows, `rounded-lg`/`rounded-xl` for tiles. Fields use `--radius-control` (10px), menus and popovers use `--radius-elevated` (21.6px) through `.surface-field` and `.surface-elevated`.
- Motion: `--motion-fast` (150ms) with `ease` for hover and focus transitions.

## Components

| Component | Use when | Notes |
| --- | --- | --- |
| `Button` | Any clickable action | Variants: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`, plus `row` (sidebar list rows, active via `aria-current`), `tab` (active via `aria-selected`), `menu-item`, `chip` (copyable hash or branch). Sizes: `xs`, `sm`, `default`, `lg`, `icon*`, `icon-2xs`, and `row`/`tab`/`menu-item`/`chip` to pair with their variant. Size and shape come from props, not `className`. |
| `StatusPill` | PR state, review and check status, counts, labels | `tone`: `neutral`, `success`, `warning`, `danger`, `merged`. `size`: `sm` (lists), `default`. `emphasis="meta"` for counts and labels. |
| `Dialog` | Blocking settings or confirms | Backdrop is `bg-overlay`. |
| `Popover` | Pickers anchored to a trigger | |
| `BranchCombobox` | Searchable branch pickers | Shared by the header and sidebar. |
| `Tooltip` | Labels for icon-only buttons | |
| `Kbd` | Shortcut hints | |
| `Separator` | Dividers inside panels | |
| `toast` from `ui/sonner` | Feedback after an action | `success`, `warning`, `error`. |
| `.surface-field` | Inputs and segmented controls | |
| `.surface-elevated` | Floating panels | |
| `.surface-chip` | Round metadata chips | |

## Enforcement

`frontend/src/design-system.test.ts` runs with `bun test`, so `make check-frontend` and CI fail on:

| Rule | Catches | Scope |
| --- | --- | --- |
| `raw-color` | Hex, `oklch()`, `rgb()`, `hsl()` in `.ts`/`.tsx` | All of `src/` |
| `palette-class` | `bg-amber-500`, `text-zinc-400`, `bg-white`, ... | All of `src/` |
| `arbitrary-value` | `p-[13px]`, `text-[11px]`, `rounded-[3px]`, `bg-[var(--x)]` | Outside `components/ui/` |
| `raw-button` | Plain `<button>` | Outside `components/ui/`. Buttons with a `diff-*` class are styled by `diff-pane-theme.css` and allowed. |

Layout values (`max-h-[calc(...)]`, `w-[34rem]`) and variant selectors (`data-[state=open]:`) are allowed. Primitives in `components/ui/` own their internals.

When it fails, fix the code with the hint it prints. Do not add `knownDrift` entries. When you migrate drift, lower its count; the test fails until you do.

## Known drift

None. `knownDrift` in `frontend/src/design-system.test.ts` is empty; keep it that way.
