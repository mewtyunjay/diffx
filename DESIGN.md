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
| `Button` | Any clickable action | Variants: `default`, `outline`, `secondary`, `ghost`, `quiet` (muted icon actions), `destructive`, `destructive-ghost`, `link`, `row` (sidebar list rows, active via `aria-current`), `chip` (copyable hash or branch), `picker` / `sidebar-picker` (branch picker triggers), `stage` (pressed via `aria-pressed`), `discard`. Sizes: `xs`, `sm`, `default`, `lg`, `icon*`, `icon-2xs`, `row`, `chip`. Pass `focusableWhenDisabled` when a disabled button sits over a clickable row. Color, spacing, shape and type come from props, never `className`. |
| `ButtonGroup` | Attached buttons (Push + menu) | Rounds only the outer corners. |
| `DropdownMenu` | Action menus | Base UI Menu; `surface-elevated` like popovers. |
| `Tabs` | Sidebar panel switcher | Base UI Tabs, underline style. |
| `StatusPill` | PR state, review and check status, counts, labels | `tone`: `neutral`, `success`, `warning`, `danger`, `merged`. `size`: `sm` (lists), `default`. `emphasis="meta"` for counts and labels. Long text ends in an ellipsis. |
| `Dialog` | Blocking settings or confirms | Backdrop is `bg-overlay`. `layout="sectioned"` gives a bordered header and an edge-to-edge scrolling body. |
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

`bun lint` runs [oxlint](https://oxc.rs) with [`@shadcn/lint`](https://github.com/shadcn-ui/lint), configured in `frontend/.oxlintrc.json`. `make check-frontend` and CI fail on:

| Rule | Catches |
| --- | --- |
| `shadcn/no-restyle` | Color, spacing, shape, type, effects or motion classes on a `components/ui/` component. Only layout (width, flex, position, margin) may be passed. |
| `shadcn/no-raw-colors` | `bg-amber-500`, `text-zinc-400`, hex and `oklch()` strings |
| `shadcn/no-arbitrary-values` | `p-[13px]`, `text-[11px]`, `rounded-[3px]`. Layout sizes (`w-[34rem]`, `max-h-[calc(...)]`) and `transition-[...]` lists are allowed. |
| `shadcn/no-unknown-classes` | Classes Tailwind cannot generate. `diff-*` classes from `diff-pane-theme.css` are allowed. |
| `shadcn/no-inline-styles` | `style={{ ... }}` other than CSS custom properties |
| `shadcn/require-static-classes` | Class strings the linter cannot read |
| `react/forbid-elements` | Plain `<button>`. The diff pane's own buttons (`DiffPaneRenderer`, `DiffSavedComment`, `MergeConflictPane`) are exempt. |

Primitives in `components/ui/` own their internals and may use arbitrary values.

When it fails, follow the fix the error prints: use a variant or size, or add one to the primitive if the design calls for it. Do not silence a rule inline.
