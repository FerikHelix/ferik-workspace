# spaces Specification

## Purpose

Spaces are user-managed project containers that own all workspace content and settings for a project, keeping boards, pages, notes, and timer data isolated from one another.

## Requirements

### Requirement: Default space on first run
The system SHALL ensure at least one space exists by creating a space named "Personal" when the workspace has no spaces at first launch, and SHALL open it.

#### Scenario: First launch creates Personal space
- **WHEN** the app opens and stored data contains no spaces
- **THEN** the system creates a space named "Personal" with the default accent and makes it the active space

#### Scenario: Existing spaces are left untouched
- **WHEN** the app opens and one or more spaces already exist
- **THEN** the system does not create a default space and opens the last-used space

### Requirement: Space concept explanation
The new-space and edit-space dialogs SHALL explain in plain language that a space is a separate project container that keeps its own board, pages, notes, and timer, so users understand how spaces relate to the tools listed below them.

#### Scenario: Dialog explains spaces
- **WHEN** the user opens the New space or Edit space dialog
- **THEN** the dialog includes clear copy describing what a space owns and how it relates to the tools

### Requirement: Create and edit spaces
The system SHALL let users create a space with a name, optional description, an accent color drawn from a curated set, and an optional built-in preset, and SHALL let users rename, redescribe, and recolor an existing space at any time.

#### Scenario: Creating a space
- **WHEN** the user submits the new-space form with a name
- **THEN** the system creates the space, adds it to the sidebar, and switches to it

#### Scenario: Creating with a preset
- **WHEN** the user submits the new-space form with a name and a selected preset
- **THEN** the system creates the space with that preset's seeded content and opens it

#### Scenario: Editing a space
- **WHEN** the user changes a space's name, description, or accent color and saves
- **THEN** the updated values are persisted and reflected in the sidebar and space header

#### Scenario: Empty name rejected
- **WHEN** the user attempts to create or rename a space with a blank name
- **THEN** the system rejects the change and explains that a name is required

### Requirement: Space isolation
All boards, pages, notes, timer settings, and timer logs SHALL belong to exactly one space and MUST be shown and searchable only while that space is active.

#### Scenario: Content does not leak across spaces
- **WHEN** the user switches from space A to space B
- **THEN** the Board, Pages, Notes, and Timer views show only space B's items

### Requirement: Remember last-used location
The system SHALL remember the last active space and, for each space, the last opened tool and last opened board and page, and restore them on the next visit.

#### Scenario: Reload restores location
- **WHEN** the user is viewing a board in space A and reloads or reopens the app
- **THEN** the app opens space A on that same board

### Requirement: Delete a space safely
The system SHALL allow deleting a space only after showing a confirmation that lists what will be removed (boards, pages, notes, and timer history), offering a one-click export of that space first, and SHALL keep the last remaining space from being deleted.

#### Scenario: Confirmed deletion removes all owned data
- **WHEN** the user confirms deletion of a non-last space
- **THEN** the space and every board, column, card, page, note, timer setting, and timer log it owns are removed together

#### Scenario: Export before delete
- **WHEN** the user chooses to export the space from the deletion dialog
- **THEN** the space's JSON file downloads and the dialog remains open so the user can then confirm or cancel

#### Scenario: Last space cannot be deleted
- **WHEN** the workspace contains only one space and the user attempts to delete it
- **THEN** the system blocks the deletion and explains that at least one space must exist
