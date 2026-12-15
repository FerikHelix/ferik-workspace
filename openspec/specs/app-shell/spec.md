# app-shell Specification

## Purpose

The app shell defines the shared layout, navigation routes, command palette, keyboard shortcuts, and visual theme that frame every space and tool.

## Requirements

### Requirement: Route structure
The app SHALL expose hash routes of the form `#/s/<spaceId>/<tool>` for tools board, pages, notes, and timer, with optional entity identifiers for boards and pages, and SHALL redirect unknown or invalid routes to the last-used valid location or the active space's default tool.

#### Scenario: Valid route opens view
- **WHEN** the user opens `#/s/<spaceId>/board/<boardId>`
- **THEN** the app activates that space and shows that board

#### Scenario: Unknown route falls back
- **WHEN** the URL contains a route for a space, board, or page that does not exist
- **THEN** the app redirects to the active space's default tool and does not show an error page

### Requirement: Shared layout
Every space view SHALL be framed by a sidebar listing spaces and the space's tools (Board, Pages, Notes, Timer), a top bar containing the global timer indicator and command palette trigger, and a content area for the active tool.

#### Scenario: Sidebar navigation
- **WHEN** the user selects another tool or space from the sidebar
- **THEN** the content area switches to that selection and the URL updates accordingly

#### Scenario: Narrow viewport usability
- **WHEN** the viewport is narrow
- **THEN** the sidebar collapses into an accessible toggle and kanban columns scroll horizontally without breaking the layout

### Requirement: Command palette
The app SHALL provide a command palette opened with Cmd+K on macOS or Ctrl+K elsewhere that searches spaces, boards, pages, and notes in the active space and offers actions to create a space, board, page, or note and switch tools.

#### Scenario: Open and navigate with palette
- **WHEN** the user presses Cmd+K or Ctrl+K, types part of a page title, and selects the result
- **THEN** the palette closes and that page opens in the editor

#### Scenario: Create from palette
- **WHEN** the user chooses "New note" from the palette
- **THEN** a new note is created in the active space and opened for editing

### Requirement: Keyboard shortcuts
The app SHALL provide documented keyboard shortcuts for switching tools and creating items, and MUST ignore tool-switching shortcuts while focus is inside a text input or editable region.

#### Scenario: Shortcut switches tools outside inputs
- **WHEN** focus is not in an editable field and the user presses the shortcut for Notes
- **THEN** the Notes tool opens for the active space

#### Scenario: Shortcuts ignored while typing
- **WHEN** focus is inside the editor or another text field and the user types characters that form a shortcut
- **THEN** the characters are entered as text and no navigation occurs

### Requirement: Visual theme tokens
The interface SHALL use a clean neutral white light theme with white surfaces and near-black text and a true neutral dark theme with near-black surfaces and off-white text, both implemented through shared design tokens with small corner radii, hairline borders, Lucide line icons, plain sentence-case labels, and restrained 120-160ms motion.

#### Scenario: Per-space accent applied
- **WHEN** a space has an accent color
- **THEN** the sidebar indicator, active tab emphasis, and timer ring use that accent while the rest of the interface keeps neutral tokens

#### Scenario: Dark tokens available
- **WHEN** the theme is switched to dark
- **THEN** surfaces, text, borders, and accents use the dark token values without component-specific overrides

#### Scenario: Light theme is neutral white
- **WHEN** the theme is light
- **THEN** page and card surfaces resolve to white with neutral borders and no warm grey cast

### Requirement: Theme selection
The app SHALL let users choose a theme preference of System, Light, or Dark from the top bar and app menu, SHALL persist the preference locally across reloads, and SHALL apply the resolved theme before first paint. System follows `prefers-color-scheme` and falls back to light when no preference is exposed.

#### Scenario: Switch to dark persists
- **WHEN** the user selects Dark
- **THEN** the dark theme applies immediately and a reload restores the dark theme before content paints

#### Scenario: System follows OS preference
- **WHEN** the theme preference is System and the operating system prefers dark or light
- **THEN** the app resolves to the matching dark or light theme and updates when the OS preference changes

#### Scenario: Default preference
- **WHEN** no theme preference has been stored
- **THEN** the app uses System, resolving to light when no OS preference is exposed

### Requirement: Sidebar space and tool orientation
The sidebar SHALL label the Spaces section with helper copy explaining that a space is a separate project with its own boards, pages, notes, and timer, and SHALL label the tools section with the active space's name. When the active space has a description, the sidebar SHALL show it.

#### Scenario: Sidebar explains spaces and tools
- **WHEN** the app shell renders with an active space
- **THEN** the sidebar shows the Spaces helper copy and a tools heading naming the active space

#### Scenario: Space description shown
- **WHEN** the active space has a description
- **THEN** the sidebar displays that description under the spaces list or active space context

### Requirement: First-run orientation hint
When the workspace has only the empty default space, the app SHALL show a dismissible, non-modal orientation hint explaining what a space is and offering an action to create a preset-backed space. Dismissing the hint SHALL persist and hide it on later launches, and the hint SHALL stop appearing once the user adds content or another space.

#### Scenario: Fresh workspace shows hint
- **WHEN** the user opens the app for the first time with only the empty Personal space
- **THEN** the orientation hint is visible and includes an action to create a new space

#### Scenario: Dismissal persists
- **WHEN** the user dismisses the orientation hint and reloads
- **THEN** the hint is not shown again
