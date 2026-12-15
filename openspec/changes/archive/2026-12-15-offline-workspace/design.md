# Design

## Context

Greenfield project: the workspace currently contains only OpenSpec configuration. See `proposal.md` for motivation and `specs/` for behavior contracts. The constraints that shape everything below:

- Static hosting on GitHub Pages (possibly under `/<repo>/`), so no server runtime, no rewrites, no auth backend.
- Fully offline after first load; all user data in the browser; portability through one JSON file.
- Single user, single browser profile at a time. No sync, no conflict resolution, no collaboration.
- Four tools plus spaces sharing one shell and one storage layer.

## Goals / Non-Goals

**Goals:**

- One predictable data layer: typed repository functions over IndexedDB, with in-memory state that mirrors it.
- A local-only document model in which markdown text is the source of truth and TipTap is a view over it.
- Deterministic offline behavior: seeded data survives reloads, service worker precaches everything needed, updates never interrupt editing.
- A lossless, versioned export/import boundary that is easy to test and migrate.
- A visual system that is tasteful by default and cheap to keep consistent.

**Non-Goals:**

- Multi-device sync, accounts, sharing, or collaboration.
- File attachments / image uploads in the editor.
- Full-text search across spaces, or history/trash/undo beyond the editor's own undo stack.
- Server-side rendering of user content, SEO, or SSR hydration of the app island.
- Dark-mode toggle UI at launch (tokens only).

## Decisions

### 1. Astro static shell with a single React island

`output: 'static'`, one page (`src/pages/index.astro`) mounting `<App client:only="react" />`. Astro handles the build, base-path rewriting of assets, and the PWA integration; the app is a stateful SPA inside one island. `client:only` avoids any server evaluation of browser-only APIs (IndexedDB, `window`).

**Alternative:** per-tool Astro pages with separate islands. Rejected because sharing live state (running timer pill, sidebar, command palette, stores) across page navigations means re-hydrating and re-reading IndexedDB on every transition, with no real benefit on static hosting.

### 2. Hash routing

Routes: `#/s/<spaceId>/<tool>[/<entityId>]` with tools `board`, `pages`, `notes`, `timer`. A tiny hand-rolled router (or a hash-history router) reads/writes `location.hash`.

**Why:** GitHub Pages has no SPA fallback. Hash routes reload offline with zero server configuration and keep the PWA navigation fallback trivial. Path-based routes would need a `404.html` copy of the shell and base-path juggling.

### 3. Storage: IndexedDB via Dexie, state via Zustand + repository layer

Dexie tables mirror the domain entities. Zustand holds the hydrated workspace snapshot and UI state. Every mutation goes through a repository function:

```
UI action -> repo.fn(args) -> validate/normalize (zod) -> Dexie transaction -> update Zustand store -> re-render
```

Reads on boot load the active space's data (and lightweight space list/timer state). Stores are never persisted directly; Dexie is the only durable copy.

**Why not persist Zustand middleware:** it hides writes, fights partial updates, makes atomic imports/exports awkward, and couples shape to UI state.

**Why not `dexie-react-hooks` live queries everywhere:** workable, but timer ticks and editor autosave would churn queries. One explicit store keeps behavior predictable and testable.

### 4. Domain schema

```
Space          { id, name, description, accent, createdAt, updatedAt }
Board          { id, spaceId, name, color, order, createdAt, updatedAt }
Column         { id, boardId, title, order, createdAt, updatedAt }
Card           { id, boardId, columnId, title, bodyMd, labels[], order, createdAt, updatedAt }
Doc            { id, spaceId, collection: 'page' | 'note', parentId, title, bodyMd,
                 tags[], pinned, order, createdAt, updatedAt }
SpaceTimerCfg  { spaceId, focusMin, shortBreakMin, longBreakMin, roundsBeforeLong }
TimerRun       { id: 'active', spaceId, kind, endsAt, remainingMs, round, startedAt }  // max one row
TimerLog       { id, spaceId, kind, startedAt, endedAt, completed }
AppMeta        { key, value }   // schemaVersion, lastSpaceId, lastToolBySpace, backup state
```

- IDs are UUIDs from `crypto.randomUUID()`.
- A space's single notes list is implicit: `Doc` rows with `collection: 'note'` and `spaceId`. Pages have `parentId` (null = top level) and `order` among siblings; notes ignore tree fields.
- `Doc.title` may be empty for notes; derived preview comes from first non-empty line.
- Indexes: `Board.spaceId`, `Column.boardId`, `Card.boardId`, `Card.columnId`, `Doc.spaceId`, `Doc.parentId`, `TimerLog.spaceId`, `TimerLog.startedAt`.
- Deleting a space deletes owned rows inside one Dexie transaction (cascade done in code, not by DB constraints).

### 5. Ordering with fractional indexes

Columns, cards, and sibling pages store `order` as fractional-indexing keys (`a0`, `a1`, `Zz`, ...). Inserting or moving an item writes one row with a key between its neighbors; occasional rebalancing is not needed for realistic sizes. Moving a card across columns updates `columnId`, `order`, and `updatedAt` in one transaction.

**Alternative:** integer positions with renumbering. Simpler to read, but every drag rewrites many rows and concurrent tabs amplify anomalies. Fractional keys cost one dependency.

### 6. Markdown as source of truth; TipTap as view

Editor: TipTap (React) with StarterKit, task lists, tables, code blocks, links, placeholder, plus `tiptap-markdown` for parse/serialize. `Doc.bodyMd` is canonical. On open, markdown is parsed to the editor doc. On update (debounced ~400ms and on blur/close), the editor serializes back to markdown and the repo writes it.

- Raw markdown toggle swaps in a monospace textarea editing the same `bodyMd`; toggling back parses it. Text that TipTap cannot parse is still held in memory and saved if the user does not edit over it; if rich editing would drop unknown constructs, the source toggle stays the escape hatch and a notice warns before leaving source view.
- Slash commands are a TipTap suggestion extension rendering a command menu that inserts/converts blocks.
- Images: paste/drop handler rejects files and shows the "not supported yet" note.

**Alternative considered:** CodeMirror 6 split source/preview. Simpler and more faithful to markdown, but fails the "Notion-like blocks" feel. **BlockNote:** heavier, stores its own block JSON, weaker markdown round-trip. TipTap strikes the right balance; because markdown is canonical, swapping the editor later touches only one component.

### 7. Pomodoro: wall-clock state machine

`TimerRun` stores either `endsAt` (running) or `remainingMs` (paused). The UI derives remaining time from `Date.now()`; a 250ms interval only triggers re-renders. Start/pause/resume/stop are repo transitions guarded by the single-row invariant (`id: 'active'`).

- Completion detection runs on interval tick, on app boot, and on `visibilitychange`, so a deadline that passed while the tab was closed is reconciled once (logged with `endedAt = endsAt`).
- Completion writes a `TimerLog` row, advances the round counter for the space, clears `TimerRun`, emits an in-app event, uses Notification API if permission is granted, and plays a short Web Audio tone (unlocked on first user gesture).
- Next phase is suggested from `roundsBeforeLong` but never auto-started, matching the spec.
- One global indicator component subscribes to timer state and reads the owning space name.

### 8. Export / import format and pipeline

```json
{
  "app": "ferik-workspace",
  "schemaVersion": 1,
  "exportedAt": "2026-12-15T10:00:00.000Z",
  "spaces": [
    {
      "space": { "id": "...", "name": "...", "description": "", "accent": "ink" },
      "boards": [{ "board": {...}, "columns": [...], "cards": [...] }],
      "docs": [...],
      "timer": { "settings": {...}, "logs": [...] }
    }
  ]
}
```

- `app` is a constant slug; `schemaVersion` is an integer owned by a migration registry `{ 1: identity, 2: (data) => ... }`.
- zod schemas validate the envelope and nested records; unknown extra keys are stripped. IDs are optional on import (regenerated).
- Export builds the payload from Dexie in a readonly transaction, creates a `Blob`, downloads via object URL, then updates backup state (clears reminder, records timestamp). Excludes `TimerRun`, `AppMeta` device prefs, and backup metadata.
- Import pipeline: read file -> JSON parse -> envelope check -> version gate (newer = refuse; older = migrate in memory) -> zod parse -> preview counts -> user picks mode:
  - **Replace:** generate + download current-workspace backup through the same export serializer; only if the download is triggered without error, run one `rw` transaction that clears all domain tables and bulk-puts imported rows (new IDs or preserved IDs both safe after wipe; preserve imported IDs for traceability).
  - **Add as new spaces:** one `rw` transaction mapping every old ID to a new UUID, fixing all references (`spaceId`, `boardId`, `columnId`, `parentId`), suffixing colliding names with " (imported)".
- Anything thrown inside the transaction rolls back automatically in IndexedDB; UI reports failure.

### 9. Offline shell and updates

`@vite-pwa/astro` (Workbox) with `registerType: 'prompt'`. Precaches `index.html`, built JS/CSS/fonts, manifest, and icons using base-aware glob patterns. Navigation fallback to cached `index.html`. `astro.config` defines `site` and `base` from env (`BASE_PATH`, `SITE_URL`) so the Pages workflow can pass `/<repo>` while custom domains pass `/`.

- A small `UpdateToast` listens for the waiting service worker and calls `messageSkipWaiting` only on user accept, then reloads.
- `navigator.storage.persist()` is requested after the first successful save (not on boot); backup reminder state lives in `AppMeta` and resets on export.
- Installability: manifest with name, theme colors, and generated SVG/PNG icons.

### 10. GitHub Pages deployment

GitHub Actions workflow on push to `main`: install with lockfile, `astro build` with `SITE_URL` and `BASE_PATH` derived from Pages config, upload artifact, deploy with `actions/deploy-pages`. Build emits `.nojekyll`. Repo can later switch to a custom domain with only env changes.

### 11. UI system and visual direction

- Tailwind CSS v4 with CSS custom properties for tokens; shadcn/ui components copied into `src/components/ui` and themed. Radix primitives provide accessible dialogs, menus, popovers, and tooltips.
- Tokens: warm paper surfaces, ink text, hairline borders, 4-6px radii, one accent scale per space. Accents are stored as token names (e.g., `clay`, `moss`, `indigo`, `ochre`, `plum`, `slate`) mapped to CSS variables rather than free-form hex, keeping contrast controlled.
- Type: display/serif stack for titles, system/UI sans for chrome, monospace for timer, dates, counts. Bundled local fonts (self-hosted, precached) or a carefully chosen variable font to avoid layout shift offline.
- Motion: 120-160ms ease transitions for hover/active states, card lift during drag, timer ring progress; respect `prefers-reduced-motion`.
- Command palette: custom component backed by a small action registry (navigation, creation, import/export, UI toggles) plus entity search over the active space loaded into memory.
- Keyboard shortcuts: single-key tool switching outside editable targets, plus modifier shortcuts; central handler checks `event.target` editability and `event.metaKey/ctrlKey`.
- Layout: persistent sidebar (collapsible on narrow screens), top bar with timer pill and palette trigger, content area. Kanban scrolls horizontally; doc editor uses a centered measure.

### 12. Testing strategy

- **Vitest + fake-indexeddb:** repositories, ordering helpers, import/export round-trip, migrations, timer state transitions (with fake timers and skewed clocks).
- **Playwright:** first-run flow, offline reload (context offline after first load), deep-link reload with hash route under a base path, timer completion after reload, export/import replace and add flows.
- **Component tests** only where logic is non-trivial (slash menu, palette filtering, timer formatting).

### 13. Proposed source layout

```
src/
  pages/index.astro
  layouts/App.astro          // PWA meta, base-aware head
  components/
    ui/                      // shadcn primitives
    shell/                   // Sidebar, TopBar, CommandPalette, UpdateToast, BackupReminder
    board/  pages/  notes/  timer/  spaces/  import-export/
  app/
    App.tsx, router.ts
    db/        // dexie schema, migrations, repositories
    domain/    // zod schemas, types, fractional indexing, selectors
    stores/    // zustand stores, actions
    timer/     // engine, notifications, audio
    io/        // export serializer, import pipeline, migrations
    shortcuts/ // registry + handler
  styles/      // tokens.css, globals.css
  pwa/         // icons, manifest assets
tests/         // unit + e2e
```

## Risks / Trade-offs

- **Markdown <-> TipTap round-trip can normalize formatting** (e.g., table alignment, unusual syntax) → keep markdown canonical, avoid auto-serializing unchanged docs, offer source toggle, test representative markdown fixtures.
- **TipTap bundle size** (~200-300KB gzipped with extensions) → acceptable for an offline app; lazy-load the editor chunk when first opening Pages/Notes, and precache it for offline use.
- **Browser storage eviction / user clears site data** → request persistent storage, show backup reminder, make export one click, document plainly that data is device-local.
- **Service worker stale cache across base-path changes** → derive precache manifest at build with the same base as assets; update prompt handles rollouts; test in a subpath in CI preview.
- **ID remapping bugs on "Add as new spaces"** → single pure function that remaps IDs and is covered by round-trip unit tests; run inside one transaction.
- **Timer completion while app closed** → reconcile on boot with deadline timestamp rather than counting ticks; notifications missed while closed are acknowledged with an in-app "completed while away" state.
- **Fractional key exhaustion under adversarial repeated moves** → negligible for personal use; include a simple rebalance fallback routine.
- **Hash routes are less pretty and not server-indexable** → accepted trade-off for zero-config static hosting; route helpers isolate the format.
- **shadcn/Tailwind v4 on Astro setup friction** → pin known-compatible versions in the scaffold task and verify the build early before feature work.

## Migration Plan

This is the first release; no existing data or specs to migrate. Rollout: land scaffold + deploy workflow first (verify Pages + offline), then build features in the order listed in `tasks.md`. Schema migrations begin at `schemaVersion: 1`; every later change adds an entry to the migration registry and a fixture test. Rollback for deployments: re-run the previous workflow build; local IndexedDB data remains compatible because versions only move forward, and the auto-backup on replace plus manual export is the user-facing recovery path.

## Open Questions

- Whether a custom domain will be used at launch, or the default `*.github.io/<repo>/` URL (deployment supports both).
- Bundled display font choice (final pick during the design-pass task, from self-hosted candidates).
