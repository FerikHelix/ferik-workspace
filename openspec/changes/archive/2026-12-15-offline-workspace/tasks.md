# Tasks

## 1. Scaffold, build, and GitHub Pages deployment

- [x] 1.1 Scaffold the Astro static project named `ferik-workspace` (package name, page title, manifest name) with React, Tailwind CSS v4, and the shadcn/ui Astro setup; verify `npm run build` succeeds and the app shell renders in dev
- [x] 1.2 Configure a single `client:only="react"` app island on `src/pages/index.astro` with layout shell and stylesheet, verifying the island mounts in the browser without SSR reference errors
- [x] 1.3 Add `site` and `base` configuration driven by `SITE_URL` and `BASE_PATH` env vars with a shared base-path helper; verify a production preview served under `/repo-preview/` loads all assets without 404s
- [x] 1.4 Add the GitHub Actions workflow that builds and deploys the Pages artifact on push to main, emitting `.nojekyll`; verify the workflow file passes `actionlint` or a dry local build with the same env vars
- [x] 1.5 Add `.editorconfig`, `.gitignore`, and README quick-start/deploy instructions; verify the documented local commands run as written

## 2. Offline shell and PWA

- [x] 2.1 Configure `@vite-pwa/astro` with base-aware precache globs, navigation fallback to the cached shell, and manifest metadata; verify the production build emits the service worker and manifest with correct base-prefixed URLs
- [x] 2.2 Add app icons and manifest assets (SVG source plus generated PNG sizes); verify the manifest lists icons that exist in the build output
- [x] 2.3 Implement the service worker registration and update-prompt component using `registerType: 'prompt'` that reloads only on user acceptance; verify with Playwright that accepting an update activates the new worker and editing is never interrupted by auto-reload
- [x] 2.4 Implement persistent-storage request on first save and the backup-reminder state stored in `AppMeta` with a dismissible banner; verify unit tests cover reminder set/reset transitions after export
- [x] 2.5 Add a Playwright offline test that loads the app, goes offline, reloads, and still sees the shell and seeded data; verify it passes in CI against the built site served under a subpath

## 3. Data layer, schema, and repositories

- [x] 3.1 Define zod schemas and TypeScript types for all domain entities, the export envelope, and timer settings; verify schema unit tests accept valid fixtures and reject missing/typed-wrong fields
- [x] 3.2 Implement the Dexie database with all tables, indexes, and a schema-version migration registry; verify a fake-indexeddb test opens the DB and round-trips each entity
- [x] 3.3 Implement fractional ordering helpers (key between, first, last, rebalance fallback) with unit tests covering inserts at every position and repeated moves
- [x] 3.4 Implement repository functions for spaces, boards, columns, cards, docs, timer config/logs, and active run, including cascade deletes and single-transaction moves; verify unit tests with fake-indexeddb cover CRUD and cascades
- [x] 3.5 Implement the Zustand store hydration and action flow (UI -> repo -> Dexie -> store) with boot seeding of the "Personal" space; verify tests cover first-run seeding, reload restore, and no seeding when spaces exist
- [x] 3.6 Write the pure ID-remapping function used by "Add as new spaces"; verify unit tests remap space, board, column, card, doc, parent, timer, and log references consistently

## 4. Workspace portability (export and import)

- [x] 4.1 Implement the export serializer producing the versioned envelope for one space or the entire workspace, excluding the active timer run and device prefs; verify unit tests compare serialized fixtures and confirm exclusions
- [x] 4.2 Implement the download helper and backup-state updates; verify the export flow downloads a parseable JSON file in a Playwright test and clears the backup reminder
- [x] 4.3 Implement import parsing, envelope/schema validation, newer-version refusal, and in-memory migration of older versions; verify unit tests cover malformed JSON, wrong shape, newer version, and older-version migration fixtures
- [x] 4.4 Implement the import preview dialog with per-space item counts and the two mode choices plus cancel; verify a Playwright test shows counts from a fixture file and cancel leaves data unchanged
- [x] 4.5 Implement "Replace workspace" with automatic pre-import backup and single-transaction replacement that aborts if backup creation fails; verify tests cover success, rollback on write error, and the backup-failure abort path
- [x] 4.6 Implement "Add as new spaces" with fresh IDs and " (imported)" collision suffixing inside one transaction; verify round-trip unit and Playwright tests preserve boards, order, docs, hierarchy, notes, tags, pin state, settings, and logs
- [x] 4.7 Wire Import/Export entries into the app menu and command palette with user-facing success and error messages; verify the flows are reachable by keyboard and mouse

## 5. App shell, theme, routing, and command palette

- [x] 5.1 Implement the hash router with route parsing/serialization, invalid-route fallback, and last-used space/tool/board/page restoration; verify unit tests cover every route shape and fallback
- [x] 5.2 Define design tokens (warm paper light palette, dark token values, accents, typography, radii, borders, motion) in `tokens.css` and configure Tailwind/shadcn to consume them; verify components render with tokens in both token themes in a visual check page or test
- [x] 5.3 Build the shared layout: sidebar with spaces and tool tabs, top bar with timer-pill slot and palette trigger, content outlet, and collapsible narrow-viewport sidebar; verify Playwright checks navigation updates URL and view at desktop and narrow widths
- [x] 5.4 Build the action registry and command palette (Cmd/Ctrl+K) with fuzzy search over the active space's boards, pages, and notes plus create/switch/import/export actions; verify tests cover opening, filtering, navigation, creation, and Escape/close
- [x] 5.5 Implement keyboard shortcuts for tool switching and item creation with editable-target guards and a shortcuts help dialog; verify tests confirm shortcuts fire outside inputs and are ignored while typing in the editor

## 6. Spaces management

- [x] 6.1 Implement space creation and editing UI (name, description, accent picker) with blank-name validation; verify Playwright covers create, edit, and validation error
- [x] 6.2 Implement the space deletion dialog listing owned item counts with a working "Export this space first" action and last-space guard; verify tests cover confirmed cascade delete, export-from-dialog, cancel, and blocked last space
- [x] 6.3 Wire active-space accent to the space indicator, tab emphasis, and timer ring; verify switching spaces updates accent styling and scoped content

## 7. Markdown editor, pages, and notes

- [x] 7.1 Integrate TipTap with the configured extensions, `tiptap-markdown` parse/serialize, slash-command menu, and paste/drop image rejection notice; verify component tests cover slash block insertion, markdown round-trip fixtures, and ignored image paste
- [x] 7.2 Implement the raw markdown source toggle preserving unparseable content and warning before leaving source view when constructs may be lost; verify tests edit source, toggle back and forth, and confirm content is preserved
- [x] 7.3 Wire document autosave (debounced plus blur/close flush) through the docs repository; verify tests and a Playwright reload confirm edits persist and unchanged docs are not needlessly rewritten
- [x] 7.4 Build the Pages view with sidebar tree, create page/child page, rename, sibling reorder, breadcrumb, and descendant-aware delete confirmation; verify Playwright covers create child, reorder, rename, and delete with descendants
- [x] 7.5 Build the Notes view with immediate-edit new note, first-line preview fallback, pinning, tagging, tag filter, and text search scoped to the active space; verify Playwright covers capture, pin order, tag filter, search, and space scoping
- [x] 7.6 Implement "Move to Pages" and "Move to Notes" with title derivation, child-page promotion, preserved content/tags, and order handling; verify unit tests cover both moves including children and blank titles
- [x] 7.7 Lazy-load the editor chunk and confirm it is precached for offline use; verify offline Playwright opens a note and edits it after the shell has been cached

## 8. Kanban boards

- [x] 8.1 Build the Board tab with board switcher, create/rename/recolor/reorder/delete board actions, last-opened board restore, and empty state; verify Playwright covers board CRUD, empty state, and remembered selection
- [x] 8.2 Build columns with add, rename, reorder, and delete including the with-cards dialog requiring move destination or explicit card deletion; verify Playwright covers each delete path
- [x] 8.3 Build cards with create, edit dialog (title, markdown body, labels), delete, and display; verify Playwright covers card CRUD and reload persistence
- [x] 8.4 Implement pointer drag-and-drop for cards and columns and keyboard move controls using fractional ordering; verify Playwright drags between columns and with keyboard, then reloads and confirms order persists
- [x] 8.5 Add board/column/card UI tests for ordering edge cases (top, bottom, same-column, cross-column to empty column) and ensure repository updates use single transactions

## 9. Pomodoro timer

- [x] 9.1 Implement the wall-clock timer engine (start, pause, resume, stop, reset, completion reconcile, round progression) as pure/repository-backed logic; verify unit tests with fake timers and clock skew cover reload, closed-app deadline, pause/resume, and round-to-long-break transitions
- [x] 9.2 Build the Timer tab with timer ring, controls, phase suggestion, per-space settings form with validation, and session log; verify Playwright covers running a short session to completion, settings persistence per space, and log display
- [x] 9.3 Implement completion notifications (in-app, Notification API when granted, Web Audio cue on gesture unlock) and handle denied permission and missed-while-closed states; verify tests cover granted, denied, and away-completion paths
- [x] 9.4 Implement the top-bar timer pill and global single-run guard with confirmation before replacing a running timer, visible across spaces and tools; verify Playwright starts a timer in one space, switches spaces, sees the pill, and gets the confirmation prompt on new start

## 10. Integration verification and polish

- [x] 10.1 Write end-to-end Playwright flows covering first-run space creation, building a board with cards, writing a page and note, promoting a note, running a timer, exporting, and importing on a fresh browser context; verify all pass against the built site under a subpath
- [x] 10.2 Run accessibility checks (keyboard-only navigation, focus states, dialog labelling, contrast) and fix issues; verify axe checks on main views report no critical violations and manual keyboard pass succeeds
- [x] 10.3 Verify the full CI suite (lint/typecheck, Vitest, Playwright, production build) passes and document any known limitations (device-local data, no images, hash URLs) in the README; verify the commands listed in README succeed from a clean checkout
- [x] 10.4 Run a final visual pass against the workbench design tokens (spacing, type scale, accents, motion with reduced-motion support) and record the outcome; verify no off-token hard-coded colors remain in feature components

## Workflow follow-up

- Archive the change after review requirements are satisfied so the capability specs move into `openspec/specs/`.
- Sync/verify the archived specs and update the README with deployment settings actually used.
