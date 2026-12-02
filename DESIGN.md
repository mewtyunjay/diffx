# Diffx Design System

Read this before any UI change. Extracted from the shipped app: it describes what exists, not a redesign.

Diffx is a dense, dark, keyboard-first code review tool. Warm near-black neutrals, one blue accent, gruvbox diff colors. Quiet chrome, the diff is the hero.

## Rules

1. Use role tokens, never raw values. No hex, `oklch()`, `rgb()` or Tailwind palette classes (`bg-amber-500`, `text-zinc-400`) in components.
2. No arbitrary values (`p-[13px]`, `text-[11px]`, `bg-[var(--x)]`). If a value is missing, add a role to `frontend/src/index.css` and register it in `@theme inline`.
3. Use the primitives in `frontend/src/components/ui/` before raw HTML. No plain `<button>` where `Button` fits.
4. Use exactly one `type-*` class for text. No font sizes, weights, leading or tracking utilities.
5. Dark only. `main.tsx` forces `.dark`; do not add `dark:` modifiers for new code, the tokens already are dark.

## Tokens

All tokens live in `frontend/src/index.css`.

**Primitives** are Tailwind's palette (`--color-taupe-*`, `--color-sky-*`, ...). Only role tokens in `:root` may reference them.

**Roles** are what components use. Each is a Tailwind color utility (`bg-<role>`, `text-<role>`, `border-<role>`).

### Neutrals and accent

| Role | Value | Use for |
| --- | --- | --- |
| `background` | taupe-950 `oklch(0.147 0.004 49.3)` | App and diff pane background |
| `card`, `popover`, `sidebar` | taupe-900 `oklch(0.214 0.009 43.1)` | Raised panels, menus, sidebar |
| `muted`, `accent`, `sidebar-accent` | taupe-800 `oklch(0.268 0.011 36.5)` | Quiet fills, hover backgrounds |
| `primary` | sky-800 `oklch(0.443 0.11 240.79)` | Primary actions, links, focus accents |
| `sidebar-primary` | sky-500 `oklch(0.685 0.169 237.323)` | Accent icons and labels in the sidebar |
| `sidebar-primary-muted` | sky-600 `oklch(0.588 0.158 241.966)` | Quieter accents: PR and commit icons, hash prefixes |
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

### Text

Four steps, darkest last. Pick by importance, never by opacity: `text-foreground/45` is a lint error.

| Role | Value | Use for |
| --- | --- | --- |
| `foreground` | taupe-50 | Primary text: titles, selected rows, values |
| `foreground-secondary` | taupe-300 | Body text and row titles that sit next to primary text |
| `muted-foreground` | taupe-400 | Labels, metadata, inactive tabs, icons |
| `foreground-faint` | taupe-500 | Timestamps, counts, placeholders, hints |

`sidebar-foreground` equals `foreground`; use the same four roles inside the sidebar.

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

Four steps plus one mono style. Weight is part of the class: never add `font-medium`, `text-xs`, `leading-*` or `tracking-*` in app code.

| Class | Size / line height / weight | Use for |
| --- | --- | --- |
| `type-title` | 18px / 1.25 / 600 | Pane and dialog titles |
| `type-label` | 14px / 1.35 / 500 | Buttons, row titles, field labels, values that need emphasis |
| `type-body` | 14px / 1.35 / 400 | Default text: descriptions, metadata, banners, rows without emphasis |
| `type-caption` | 12px / 1.2 / 500, tracked | Section headings, tabs, pills, keyboard hints. Add `uppercase` for eyebrow labels. |
| `type-code` | 12px / 1.2 / 400, mono | Hashes, branch names, paths, dates in lists |

`type-data` adds tabular numbers to any of them (counts, line numbers, stats).

Markdown content uses `.markdown-body`.

## Spacing, radius, motion

- Spacing: Tailwind's 4px scale only (`gap-1`, `px-2`, `py-1.5`, `min-w-23`).
- Sizes: Tailwind's container scale (`max-w-md`, `w-lg`) or a size token. No arbitrary values in app code; add a token to the `@theme` block in `index.css` instead.

| Token | Utility | Value | Use for |
| --- | --- | --- | --- |
| `--container-popover` | `w-popover` | `min(22rem, 100vw - 2rem)` | Picker and combobox popups |
| `--max-height-popover` | `max-h-popover` | `min(30rem, 100vh - 8rem)` | Picker and combobox popups |
| `--max-height-dialog` | `max-h-dialog` | `80vh` | Sectioned dialogs (set by `Dialog`) |
| `--max-height-preview` | `max-h-preview` | `100vh - 10rem` | Rendered image previews |
| `--grid-template-columns-tiles` | `grid-cols-tiles` | `repeat(auto-fit, minmax(9rem, 1fr))` | Fact tiles (author, date, files) |
| `--grid-template-columns-content-auto` | `grid-cols-content-auto` | `minmax(0, 1fr) auto` | A truncating row with a trailing value |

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
| `Input`, `Textarea` | Text entry | `surface="sidebar"` inside the sidebar. |
| `InputGroup` | A field with icons or buttons inside it (search, commit message) | Children: `InputGroupAddon` (`align="inline-start"` or `"inline-end"`), `InputGroupInput`, `InputGroupTextarea`. |
| `NativeSelect` | Short option lists | Wraps `<select>`; children are `NativeSelectOption`. |
| `Checkbox` | Boolean toggles such as "Viewed" | Base UI; wrap in a `<label>` with its text. |
| `.surface-field` | Segmented controls (wrap the buttons in a `div`) | |
| `.surface-elevated` | Floating panels | |
| `.surface-chip` | Round metadata chips | |

## Enforcement

`bun lint` (Bun's built-in linter) runs with the [`@shadcn/lint`](https://github.com/shadcn-ui/lint) plugin, configured in `frontend/.oxlintrc.json` (Bun reads this oxlint-format file natively). `make check-frontend` and CI fail on:

| Rule | Catches |
| --- | --- |
| `shadcn/no-restyle` | Color, spacing, shape, type, effects or motion classes on a `components/ui/` component. Only layout (width, flex, position, margin) may be passed. |
| `shadcn/no-raw-colors` | `bg-amber-500`, `text-zinc-400`, hex and `oklch()` strings |
| `shadcn/no-arbitrary-values` | Any `-[...]` value: `p-[13px]`, `text-[11px]`, `w-[34rem]`, `max-h-[calc(...)]`. Use the scale or a size token. |
| `diffx-design/no-type-override` | `font-medium`, `text-xs`, `leading-5`, `tracking-*`, `font-mono` in app code. Use a `type-*` class. |
| `diffx-design/no-text-shade` | `text-foreground/45` and other opacity text shades. Use a text role. Defined in `frontend/lint/design.js`. |
| `shadcn/no-unknown-classes` | Classes Tailwind cannot generate. `diff-*` classes from `diff-pane-theme.css` are allowed. |
| `shadcn/no-inline-styles` | `style={{ ... }}` other than CSS custom properties |
| `shadcn/require-static-classes` | Class strings the linter cannot read |
| `react/forbid-elements` | Plain `<button>`, `<input>`, `<textarea>`, `<select>`. The diff pane's own controls (`DiffCommentDraft`, `DiffPaneRenderer`, `DiffSavedComment`, `MergeConflictPane`) are exempt; `diff-pane-theme.css` styles them. |

Primitives in `components/ui/` own their internals and may use arbitrary values.

When it fails, follow the fix the error prints: use a variant or size, or add one to the primitive if the design calls for it. Do not silence a rule inline.
