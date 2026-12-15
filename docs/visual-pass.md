# Visual pass record

Date: 2026-12-15

## Outcome

The workbench visual system was audited against the design tokens in `src/styles/tokens.css` and the
completed feature views (Board, Pages, Notes, Timer, Spaces, command palette, dialogs).

- **Palette:** clean neutral white light surfaces (`#ffffff` page/cards, `#fafafa` sunken sidebar),
  near-black ink text, neutral hairline borders, and a neutral destructive red are defined once in
  `tokens.css`. Dark token values under `.dark` use near-black surfaces (`#0a0a0a` / `#171717`) and
  neutral off-white text for every surface, text, border, accent, and focus token; no
  component-specific dark overrides exist. Users can switch System, Light, and Dark from the top bar
  icon toggle and the app menu.
- **Accents:** the six curated accents (`clay`, `moss`, `indigo`, `ochre`, `plum`, `slate`) are
  token variables in both themes. The active space accent is applied via `data-accent` on the app
  root, sidebar indicator, active tab emphasis, and timer ring (`var(--space-accent)`).
- **Type scale:** display serif stack for titles/headings, system UI sans for chrome, monospace for
  timer numerals, counts, timestamps, and shortcut hints.
- **Spacing and radii:** compact 4–6px radii, small consistent spacing steps, centered document
  measure, horizontally scrolling kanban columns on narrow viewports.
- **Motion:** shared `--motion-fast: 120ms` and `--motion-base: 160ms` tokens with restrained
  hover/active transitions; timer ring uses the base motion token. A global
  `prefers-reduced-motion: reduce` rule collapses animations and transitions.
- **Token audit:** `rg -nE "#[0-9a-fA-F]{3,8}\\b|bg-(black|white)|text-(black|white)|border-(black|white)"
  src/components src/app src/layouts` reports no hard-coded colors in feature components; the only
  remaining literal is the `theme-color` meta in `src/layouts/App.astro` (updated by the theme
  helper to match light/dark backgrounds). Modal overlays use `bg-foreground/35` and
  `bg-foreground/30` tokens rather than fixed black.
- **Accessibility spot check:** axe checks over the four main views and a dialog report no critical
  violations; keyboard navigation and focus-visible rings pass a keyboard-only pass.

No off-token hard-coded colors remain in feature components.
