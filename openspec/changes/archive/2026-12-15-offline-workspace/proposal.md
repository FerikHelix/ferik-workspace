# Proposal

## Why

Personal planning tools today either require an account and connectivity or split kanban, notes, and focus timers across separate apps. This project builds a single offline-first workspace that runs as a static site on GitHub Pages, keeps all data on the user's device, and moves between laptops through a plain JSON export/import file.

## What Changes

- Create **ferik-workspace**, a new static web application (Astro + React islands + shadcn/ui + Dexie/IndexedDB) deployable to GitHub Pages under a repository subpath or custom domain.
- Add **spaces**: user-created, editable, deletable project containers. Each space owns its boards, page tree, notes list, and timer settings/log.
- Add **kanban boards**: multiple user-managed boards per space, each with ordered, user-defined columns and drag-and-drop ordered cards.
- Add **pages and notes** sharing one markdown-backed document model: a nested Notion-like page tree with a block editor plus a flat quick-capture notes list with tags and pinning, and promotion/demotion between the two.
- Add a **Pomodoro timer**: per-space focus/break durations and session log, wall-clock based so it survives reloads and tab throttling, one running timer globally, visible from every space.
- Add **workspace portability**: versioned JSON export of one space or the whole workspace, and validated transactional import that either replaces the workspace (after an automatic safety backup) or adds imported spaces as new spaces.
- Add an **offline app shell**: PWA service worker precaching the shell and assets, hash-based routing, an update-available prompt, persistent storage request, and a backup nudge.
- Establish the **visual and interaction direction**: warm paper workbench theme with one accent per space, light theme at launch with dark tokens in place, keyboard-first navigation and a command palette.

## Capabilities

### New Capabilities

- `spaces`: creating, editing, switching, and deleting spaces; per-space isolation and remembered last-used board/tool; first-run default space.
- `kanban-boards`: boards, columns, and cards with fractional ordering, drag-and-drop, and deletion safeguards.
- `pages-and-notes`: unified markdown document model, page tree, notes capture list with tags/pinning/search, block editor with markdown source toggle, and moving documents between collections.
- `pomodoro-timer`: wall-clock timer engine, per-space settings, single global running timer, session log, completion notification.
- `workspace-portability`: versioned export envelope, schema validation and migration, preview, replace-with-backup and add-as-new-spaces import modes, all-or-nothing writes.
- `offline-shell`: static GitHub Pages build with configurable base path, service worker precache, offline load, update prompt, persistent storage request.
- `app-shell`: hash routing, top-level layout, command palette, keyboard shortcuts, theme tokens and per-space accents.

### Modified Capabilities

- None (greenfield project; no existing specs).

## Impact

- New application codebase: Astro project with React island app, Tailwind/shadcn UI components, Dexie repositories and migrations, PWA configuration, GitHub Actions Pages workflow.
- New dependencies: astro, react, tailwindcss, shadcn/ui primitives, dexie, zustand, zod, tiptap + tiptap-markdown, dnd-kit, fractional-indexing, @vite-pwa/astro, vitest, playwright.
- No backend, authentication, analytics, or network APIs beyond serving static assets.
- User data resides in browser IndexedDB on each device; portability depends entirely on exported JSON files.
