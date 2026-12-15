# Design

## Context

See `proposal.md` for motivation. The app uses design tokens in `src/styles/tokens.css` consumed by Tailwind in `src/styles/globals.css`; dark values already exist under `.dark` but nothing toggles them. Spaces are created through `SpaceFormDialog` and persisted via `Repositories.createSpace`, which currently writes only the space and timer config in a transaction. Workspace state is a Zustand store backed by Dexie, with entity loading centralized in `loadSpace`. Astro serves a static shell (`src/layouts/App.astro`) with a React island (`src/app/App.tsx`).

## Goals / Non-Goals

**Goals:**
- Seed new spaces from a fixed, typed preset catalog atomically and without touching existing data.
- Provide a real, persistent System/Light/Dark theme applied before first paint.
- Make the space/tool relationship legible in the sidebar, dialogs, and first-run state.
- Keep all existing routing, storage schema, export envelope, and blank-space behavior intact.

**Non-Goals:**
- Custom user presets, preset editing after creation, or preset import/export.
- Database schema/version changes or new dependencies.
- A multi-step onboarding tour or blocking modal.

## Decisions

| Decision | Rejected alternative | Reason |
| --- | --- | --- |
| Presets live in `src/app/domain/presets.ts` as typed data (boards, columns, pages, notes, timer overrides) and are applied inside a new/extended `Repositories.createSpace` Dexie transaction across `spaces`, `timerCfg`, `boards`, `columns`, `docs`. | Store calling `createSpace` then multiple `createBoard`/`createDoc` actions. | One transaction guarantees atomicity (no partial space on error), produces deterministic seeded order in one pass, and keeps persistence logic in the repository layer. |
| `createSpace(input)` accepts `preset?: SpacePresetId` defaulting to `'blank'`; `'blank'` keeps today's exact behavior. | New separate `createSpaceFromPreset` method or making presets mandatory. | Existing callers and e2e tests creating blank spaces remain unchanged; one code path handles timer config and seeding. |
| Preset metadata (id, name, description, preview items) is exported from the domain module and rendered as selectable cards in `SpaceFormDialog` only in create mode; `data-testid="preset-<id>"`. | Hard-coding preset UI copy in the component. | Single source of truth between catalog, validation, and UI tests. |
| Theme preference (`system` \| `light` \| `dark`) is stored in `localStorage` under a dedicated key and applied by toggling `.dark` on `<html>`. A tiny inline script in `App.astro` reads storage and `matchMedia('(prefers-color-scheme: dark)')` before paint; `src/app/theme.ts` holds resolve/apply/subscribe helpers used by the React UI; Zustand `ui` store tracks the preference and a `matchMedia` listener handles System changes. | Store preference in IndexedDB `appMeta`. | Reading IndexedDB is async and cannot prevent a light flash on reload; a local UI preference does not need workspace export/import. |
| Theme controls: an icon toggle button in `TopBar` (cycles or sets light/dark, with clear `aria-label`) plus System/Light/Dark items in the app menu; both update the same store action. | Only a top-bar toggle or only a menu entry. | Discoverable single click plus explicit System choice. |
| Neutral palettes rewrite existing token variables in place: light `--background`/`--card` `#ffffff`, neutral near-black text/borders with neutral grays only for secondary/muted/hover; dark uses near-black surfaces and neutral off-white text. Keep token names and retune space accent values/soft backgrounds for contrast in both themes. | Add new token names or per-component overrides. | Every component already consumes tokens; no component churn and token test remains meaningful. |
| First-run hint is a dismissible inline banner rendered in the app shell, backed by a new `appMeta` key (e.g. `orientationHintDismissed`) with store state/action. It renders only while the workspace has a single space with no boards, pages, notes, notes, or timer logs and is not dismissed; when content or another space exists on hydrate, mark it dismissed so it never returns. | localStorage-only flag or modal tour. | Persists with workspace metadata, does not block interaction, and hides permanently after first real use or dismissal. |
| Sidebar clarity is copy/structure only: helper line under `Spaces`, heading `Tools in <active space name>`, active space description block, and slightly richer empty-state copy in Board/Pages/Notes. | New navigation model or merging spaces/tools. | Minimal diff, preserves all existing test ids and routes while answering "what is a space and what are these tools". |
| E2E/unit coverage: unit tests for preset catalog and repository seeding/atomicity; unit tests for theme resolution/persistence; Playwright tests for preset creation, blank default, theme persistence, sidebar copy/hint, and axe checks in both themes. | Snapshot-only visual checks. | Keeps behavior verifiable in CI, including accessibility in both palettes. |

## Risks / Trade-offs

- [Neutral palette reduces visual differentiation between cards/sidebar] → Keep hairline borders, raised/sunken neutral surfaces with subtle contrast, and verify axe contrast and visual hierarchy in both themes.
- [Theme flash on static hosting] → Inline pre-paint script in `<head>`; keep it dependency-free and wrapped in try/catch for blocked storage.
- [Preset content compatibility with import/export] → Seed using standard schema entities through the repository so export/import works with unchanged schema version 1.
- [New e2e tests selecting presets could break old blank-space expectations] → Default preset is `blank` and existing test ids (`space-dialog`, `space-name-input`, `space-save`) remain unchanged.
- [First-run hint could annoy returning users] → Auto-dismiss persisted on first content/space creation and explicit dismiss button; never shown when workspace has data.

## Migration Plan

No data migration is required. Existing spaces and stored content remain untouched. New repository API parameter is optional and defaults to `blank`; new tokens keep existing CSS variable names; new local storage/meta keys are additive. Rollback is a code revert with no stored-data conversion needed (extra meta key and preset content are valid existing schema records).
