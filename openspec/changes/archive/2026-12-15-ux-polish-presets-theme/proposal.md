# Proposal

## Why

The workspace is functionally complete but the first-run experience is thin: a new space opens to an empty Board with no guidance on what a space is or how it differs from the tools below it, the sidebar does not explain the space/tool relationship, the palette is a warm grey paper tone instead of clean white, and the dark theme tokens exist only in CSS with no way for a user to switch to them. New users also start from an empty canvas even for common workflows such as a todo list or project tracker.

## Risk tier

**M — medium.** Multi-file UI, theme, and data-seeding change with spec-level behavior changes. Uses the full workflow with a separate verifier.

## What Changes

- **Premade space presets:** the "New space" dialog offers a "Start from" preset picker with a preview of what each preset creates:
  - **Blank** (default) — no seeded content, current behavior preserved.
  - **Todo** — a "Todo" board with `Todo`, `In progress`, `Done` columns.
  - **Project tracker** — a "Roadmap" board (`Backlog`, `Next`, `In progress`, `Done`) plus a "Project brief" page with a markdown outline and a "Meeting notes" note.
  - **Personal planner** — a "This week" board (`To do`, `Doing`, `Done`), a "Weekly review" page template, and an "Inbox" note.
  - **Study** — a "Study plan" board (`To study`, `Studying`, `Reviewed`), a "Lecture notes" page skeleton, and focus timer settings of 50/10/20 minutes over 3 rounds.
  - Presets are applied atomically at space creation; the dialog shows a short summary and included items before creating.
- **Clearer space and sidebar UX:**
  - Sidebar section headings become self-explanatory: `Spaces` with one-line helper copy ("Separate projects — each keeps its own board, pages, notes, and timer.") and `Tools in <active space>` instead of an unlabeled/ambiguous `Tools` section.
  - The active space shows its description (when set) in the sidebar and top bar tooltip/subtitle; the create/edit dialog explains the space/tool relationship and shows the preset picker only on create.
  - Add a dismissible first-run orientation hint for a brand-new workspace that points out what a space is and suggests creating a preset-backed space; no modal tour.
  - Improve empty states on Board/Pages/Notes with a one-line explanation of what the tool is for and a clear primary action.
- **Clean light and dark themes with a real toggle:**
  - Replace the warm paper grey palette with a clean neutral white light theme (white page/card surfaces, near-black text, neutral borders) and a true neutral dark theme (near-black surfaces, off-white text). Space accents are retuned to remain legible on both neutral palettes.
  - Add a user-facing theme control in the top bar and app menu: **System**, **Light**, **Dark**. The choice persists across reloads and applies before first paint to avoid a flash; System follows `prefers-color-scheme`. Default is System, falling back to light when no preference is exposed.
  - Update `theme-color` meta and the token test/docs to reflect the neutral palettes.

### Out of scope

- Cloud sync, accounts, or changing the storage model.
- User-authored/custom presets or a preset marketplace; presets are a fixed built-in set.
- Changing the four tools' core behavior, routing, or import/export envelope schema version.
- Visual redesign of the Kanban drag-and-drop or editor mechanics beyond empty-state copy and token colors.

### Success criteria

- Creating a space with each preset produces exactly the described board/columns/page/note/timer settings in the new space and only in that space, with Blank producing an empty space as before.
- Existing e2e flows that create a blank space continue to pass unchanged.
- A user can switch Light/Dark/System from the UI; the choice survives reload and the opposite theme has no unstyled or hard-coded grey surfaces in the audited views (axe checks pass in both themes).
- A first-time user can tell from the sidebar and New space dialog what a space contains and how it relates to the tools.
- `bun run typecheck`, `bun run test`, `bun run build`, and `bun run test:e2e` pass.

### Assumptions

- Presets seed structure and starter text only (no fake sample cards); users can edit or delete any seeded item like normal content.
- The preset picker applies only when creating a space, not when editing one.
- The first-run orientation hint is dismissible and does not block the workspace.
- Theme preference is stored locally (browser storage) so it can be applied pre-paint without opening IndexedDB; it is not part of workspace export/import.
- Matching/case for preset ids and labels is implementation-defined but ids are stable lowercase slugs.
