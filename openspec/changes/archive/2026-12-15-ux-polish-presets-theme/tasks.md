# Tasks

## 1. Space presets

- [x] T1.1 Add the typed built-in preset catalog (blank, todo, project-tracker, personal-planner, study) with metadata/preview items and seed definitions in `src/app/domain/presets.ts`.
  - depends: none
  - files: src/app/domain/presets.ts
  - verify: New unit tests in tests/unit/presets.test.ts assert all five preset ids, descriptions, preview items, board/column titles, doc titles, and Study timer values; `bun run test -- tests/unit/presets.test.ts` passes.

- [x] T1.2 Extend `Repositories.createSpace` to accept an optional `preset` (default `blank`) and atomically seed space, timer config, boards, columns, and docs in one Dexie transaction using standard schema records.
  - depends: T1.1
  - files: src/app/db/repositories.ts, tests/unit/repositories.test.ts, tests/unit/repo-transactions.test.ts
  - verify: New repository tests create each preset space, confirm exact seeded content/order/timer settings, confirm blank unchanged, confirm other spaces untouched, and confirm a forced seeding failure leaves zero partial records; `bun run test -- tests/unit/repositories.test.ts tests/unit/repo-transactions.test.ts` passes.

- [x] T1.3 Update workspace store `createSpace` to pass the selected preset, activate the new space with its first board selected, and keep change tracking/backup behavior.
  - depends: T1.2
  - files: src/app/stores/workspace.ts, tests/unit/store.test.ts
  - verify: Store unit tests assert creating with a preset exposes seeded boards/columns/docs and selects the first board, while blank creation still yields no boards; `bun run test -- tests/unit/store.test.ts` passes.

- [x] T1.4 Update the New space dialog with the "Start from" preset picker, selection cards with description and included-item previews, default Blank, and create/edit explanation copy describing how spaces relate to tools.
  - depends: T1.1
  - files: src/components/spaces/SpaceDialogs.tsx, src/app/stores/ui.ts
  - verify: Component/e2e checks show all five presets with Blank selected, previews visible, and creating a Todo/Study space seeds the expected content; `bun run typecheck` and `bun run test:e2e -- tests/e2e/shell.spec.ts` pass.

## 2. Neutral light/dark theme

- [x] T2.1 Replace the warm paper palette with clean neutral white light and near-black dark tokens, retune all six space accents for both themes, and update the theme-color meta plus palette docs.
  - depends: none
  - files: src/styles/tokens.css, src/styles/globals.css, src/layouts/App.astro, tests/unit/tokens.test.ts, docs/visual-pass.md, README.md
  - verify: Updated tokens test asserts light background/card are white, dark surfaces are near-black, every required token and accent exists in both themes; `bun run test -- tests/unit/tokens.test.ts` passes.

- [x] T2.2 Add theme preference helpers (read/write/resolve/apply/subscribe for system/light/dark with localStorage and matchMedia) and an inline pre-paint script in the Astro layout so stored/system dark applies before first paint.
  - depends: T2.1
  - files: src/app/theme.ts, src/layouts/App.astro, tests/unit/theme.test.ts
  - verify: Unit tests cover stored preferences, system resolution, matchMedia fallback to light, and safe handling of unavailable storage; `bun run test -- tests/unit/theme.test.ts` passes.

- [x] T2.3 Wire theme controls into the top bar icon toggle and app menu System/Light/Dark items, sync the preference through the UI store, and listen for OS theme changes while System is active.
  - depends: T2.2
  - files: src/app/stores/ui.ts, src/app/App.tsx, src/components/shell/TopBar.tsx, tests/e2e/shell.spec.ts
  - verify: Playwright test switches themes, confirms `.dark` class and meta theme-color update, reloads to confirm persistence before content renders, and verifies System mode follows emulated color scheme; `bun run typecheck` and `bun run test:e2e -- tests/e2e/shell.spec.ts` pass.

- [x] T2.4 Run accessibility checks in both light and dark themes to confirm contrast and labels for theme controls.
  - depends: T2.3
  - files: tests/e2e/accessibility.spec.ts
  - verify: Axe checks for main views and dialogs report no critical/serious violations in light and dark; `bun run test:e2e -- tests/e2e/accessibility.spec.ts` passes.

## 3. Space orientation and UX polish

- [x] T3.1 Clarify the sidebar and top bar: add Spaces helper copy, rename the tools heading to `Tools in <active space>`, show active space description in the sidebar and as contextual text, and make the active space context legible on narrow viewports.
  - depends: none
  - files: src/components/shell/Sidebar.tsx, src/components/shell/TopBar.tsx, tests/e2e/shell.spec.ts
  - verify: E2E assertions confirm helper copy, space-specific tools heading, and description display after editing a space; `bun run test:e2e -- tests/e2e/shell.spec.ts` passes.

- [x] T3.2 Add the dismissible non-modal first-run orientation hint with a "New space" action, persisted via workspace meta; hide it after dismissal, when another space exists, or when the workspace has content on hydrate.
  - depends: T3.1
  - files: src/components/shell/FirstRunHint.tsx, src/app/App.tsx, src/app/stores/workspace.ts, src/app/domain/schemas.ts, tests/e2e/shell.spec.ts, tests/unit/store.test.ts
  - verify: E2E test sees the hint on a fresh workspace, uses its action to open the New space dialog, dismisses it, and confirms it stays hidden after reload; store unit tests confirm content auto-dismissal persistence; relevant `bun run test` and `bun run test:e2e -- tests/e2e/shell.spec.ts` pass.

- [x] T3.3 Refresh Board, Pages, and Notes empty states with clearer purpose copy and primary actions while preserving existing test ids.
  - depends: none
  - files: src/components/board/BoardTab.tsx, src/components/pages/PagesTab.tsx, src/components/notes/NotesTab.tsx
  - verify: Existing board/pages/notes e2e flows still pass and assertions cover the refreshed empty-state copy; `bun run test:e2e -- tests/e2e/board.spec.ts tests/e2e/editor.spec.ts tests/e2e/e2e-flow.spec.ts` passes.

## 4. Integration verification

- [x] T4.1 Run the full verification suite and confirm the change's success criteria and specs are met.
  - depends: T1.4, T2.4, T3.2, T3.3
  - files: openspec/changes/ux-polish-presets-theme/**
  - verify: `bun run typecheck`, `bun run test`, `bun run build`, and `bun run test:e2e` all succeed.

## Workflow follow-up

- Verify with a separate verifier (tier M) before archiving.
- Archive the change after verification passes.
