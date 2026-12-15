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
The interface SHALL implement the warm paper workbench visual direction through shared design tokens: light theme at launch with dark-theme tokens defined, small corner radii, hairline borders, Lucide line icons, plain sentence-case labels, and restrained 120-160ms motion.

#### Scenario: Per-space accent applied
- **WHEN** a space has an accent color
- **THEN** the sidebar indicator, active tab emphasis, and timer ring use that accent while the rest of the interface keeps neutral tokens

#### Scenario: Dark tokens available
- **WHEN** the theme is switched to dark at the token level
- **THEN** surfaces, text, borders, and accents use the dark token values without component-specific overrides
